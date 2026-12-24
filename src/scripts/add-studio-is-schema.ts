/**
 * Production-safe SQL migration for the Studio Is tab:
 * - collection moments
 * - now-lines moments / onlyDays / light / howOften
 * - drop unused now-lines timeOfDay and season when the table is empty
 * - global is-sentences
 * - artworks.ach.location.placeName
 *
 * All schema changes run on one client inside a single transaction.
 * Do NOT use interactive Drizzle push on Netcup.
 * Do not run this on production until the live go.
 *
 * Usage:
 *   npx tsx src/scripts/add-studio-is-schema.ts
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

import { getPayload } from 'payload'
import config from '@/payload.config'
import { HOLIDAY_KEYS } from '@/lib/is/holidays'
import { DEFAULT_IS_SENTENCES } from '@/lib/is/sentences'

type PgClient = {
  query: (
    text: string,
    values?: unknown[],
  ) => Promise<{ rows: Array<Record<string, unknown>>; rowCount?: number }>
  release: () => void
}

type PgPool = {
  connect: () => Promise<PgClient>
}

function getPgPool(payload: Awaited<ReturnType<typeof getPayload>>): PgPool {
  const pool = (payload.db as { pool?: PgPool } | undefined)?.pool
  if (!pool) throw new Error('Postgres pool not available on payload.db')
  return pool
}

async function tableExists(client: PgClient, tableName: string): Promise<boolean> {
  const { rows } = await client.query(
    `SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = $1`,
    [tableName],
  )
  return rows.length > 0
}

async function columnExists(client: PgClient, tableName: string, columnName: string): Promise<boolean> {
  const { rows } = await client.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
    [tableName, columnName],
  )
  return rows.length > 0
}

async function enumExists(client: PgClient, enumName: string): Promise<boolean> {
  const { rows } = await client.query(`SELECT 1 FROM pg_type WHERE typname = $1`, [enumName])
  return rows.length > 0
}

async function constraintExists(client: PgClient, constraintName: string): Promise<boolean> {
  const { rows } = await client.query(
    `SELECT 1 FROM information_schema.table_constraints
     WHERE constraint_schema = 'public' AND constraint_name = $1`,
    [constraintName],
  )
  return rows.length > 0
}

async function createEnumIfMissing(
  client: PgClient,
  enumName: string,
  values: readonly string[],
): Promise<void> {
  if (await enumExists(client, enumName)) {
    console.log(`ok  enum ${enumName}`)
    return
  }
  const labels = values.map((value) => `'${value}'`).join(', ')
  await client.query(`CREATE TYPE "public"."${enumName}" AS ENUM(${labels})`)
  console.log(`+   enum ${enumName}`)
}

async function ensureColumn(
  client: PgClient,
  table: string,
  column: string,
  ddl: string,
): Promise<void> {
  if (await columnExists(client, table, column)) {
    console.log(`ok  ${table}.${column}`)
    return
  }
  await client.query(`ALTER TABLE "public"."${table}" ADD COLUMN ${ddl}`)
  console.log(`+   ${table}.${column}`)
}

async function addFkIfMissing(
  client: PgClient,
  tableName: string,
  columnName: string,
  refTable: string,
  constraintName: string,
  onDelete: 'SET NULL' | 'CASCADE' = 'SET NULL',
): Promise<void> {
  if (await constraintExists(client, constraintName)) {
    console.log(`ok  FK ${constraintName}`)
    return
  }
  await client.query(`
    ALTER TABLE "public"."${tableName}"
    ADD CONSTRAINT "${constraintName}"
    FOREIGN KEY ("${columnName}")
    REFERENCES "public"."${refTable}"("id")
    ON DELETE ${onDelete}
    ON UPDATE NO ACTION
  `)
  console.log(`+   FK ${constraintName}`)
}

async function createIndexIfMissing(
  client: PgClient,
  indexName: string,
  tableName: string,
  columnName: string,
  unique = false,
): Promise<void> {
  await client.query(
    `CREATE ${unique ? 'UNIQUE ' : ''}INDEX IF NOT EXISTS "${indexName}"
     ON "public"."${tableName}" USING btree ("${columnName}")`,
  )
}

async function ensureLockedDocsRelColumn(
  client: PgClient,
  column: string,
  refTable: string,
): Promise<void> {
  const locked = 'payload_locked_documents_rels'
  if (!(await tableExists(client, locked))) return
  await ensureColumn(client, locked, column, `"${column}" integer`)
  await addFkIfMissing(client, locked, column, refTable, `${locked}_${column}_fk`, 'CASCADE')
  await createIndexIfMissing(client, `${locked}_${column}_idx`, locked, column)
}

async function createLocalesTable(
  client: PgClient,
  tableName: string,
  parentTable: string,
  columnsSql: string,
): Promise<void> {
  if (await tableExists(client, tableName)) {
    console.log(`ok  ${tableName}`)
    return
  }
  await client.query(`
    CREATE TABLE "public"."${tableName}" (
      ${columnsSql},
      "id" serial PRIMARY KEY NOT NULL,
      "_locale" "_locales" NOT NULL,
      "_parent_id" integer NOT NULL
    )
  `)
  await addFkIfMissing(
    client,
    tableName,
    '_parent_id',
    parentTable,
    `${tableName}_parent_id_fk`,
    'CASCADE',
  )
  await client.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS "${tableName}_locale_parent_id_unique"
     ON "public"."${tableName}" USING btree ("_locale", "_parent_id")`,
  )
  console.log(`+   ${tableName}`)
}

async function createArrayTable(
  client: PgClient,
  tableName: string,
  parentTable: string,
  columnsSql: string,
): Promise<void> {
  if (await tableExists(client, tableName)) {
    console.log(`ok  ${tableName}`)
    return
  }
  await client.query(`
    CREATE TABLE "public"."${tableName}" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      ${columnsSql}
    )
  `)
  await addFkIfMissing(client, tableName, '_parent_id', parentTable, `${tableName}_parent_id_fk`, 'CASCADE')
  await createIndexIfMissing(client, `${tableName}_order_idx`, tableName, '_order')
  await createIndexIfMissing(client, `${tableName}_parent_id_idx`, tableName, '_parent_id')
  console.log(`+   ${tableName}`)
}

async function createHasManySelectTable(
  client: PgClient,
  tableName: string,
  parentTable: string,
  enumName: string,
): Promise<void> {
  if (await tableExists(client, tableName)) {
    console.log(`ok  ${tableName}`)
    return
  }
  await client.query(`
    CREATE TABLE "public"."${tableName}" (
      "order" integer NOT NULL,
      "parent_id" integer NOT NULL,
      "value" "public"."${enumName}",
      "id" serial PRIMARY KEY NOT NULL
    )
  `)
  await addFkIfMissing(client, tableName, 'parent_id', parentTable, `${tableName}_parent_fk`, 'CASCADE')
  await createIndexIfMissing(client, `${tableName}_order_idx`, tableName, 'order')
  await createIndexIfMissing(client, `${tableName}_parent_idx`, tableName, 'parent_id')
  console.log(`+   ${tableName}`)
}

async function ensureRelsTable(
  client: PgClient,
  tableName: string,
  parentTable: string,
  extraColumns: Array<{ column: string; refTable: string }>,
): Promise<void> {
  if (!(await tableExists(client, tableName))) {
    await client.query(`
      CREATE TABLE "public"."${tableName}" (
        "id" serial PRIMARY KEY NOT NULL,
        "order" integer,
        "parent_id" integer NOT NULL,
        "path" varchar NOT NULL
      )
    `)
    await addFkIfMissing(client, tableName, 'parent_id', parentTable, `${tableName}_parent_fk`, 'CASCADE')
    await createIndexIfMissing(client, `${tableName}_order_idx`, tableName, 'order')
    await createIndexIfMissing(client, `${tableName}_parent_idx`, tableName, 'parent_id')
    await createIndexIfMissing(client, `${tableName}_path_idx`, tableName, 'path')
    console.log(`+   ${tableName}`)
  } else {
    console.log(`ok  ${tableName}`)
  }
  for (const extra of extraColumns) {
    await ensureColumn(client, tableName, extra.column, `"${extra.column}" integer`)
    await addFkIfMissing(
      client,
      tableName,
      extra.column,
      extra.refTable,
      `${tableName}_${extra.column}_fk`,
      'CASCADE',
    )
    await createIndexIfMissing(client, `${tableName}_${extra.column}_idx`, tableName, extra.column)
  }
}

async function dropTableIfExists(client: PgClient, tableName: string): Promise<void> {
  if (!(await tableExists(client, tableName))) {
    console.log(`ok  dropped ${tableName} (already gone)`)
    return
  }
  await client.query(`DROP TABLE "public"."${tableName}"`)
  console.log(`-   ${tableName}`)
}

async function dropEnumIfExists(client: PgClient, enumName: string): Promise<void> {
  if (!(await enumExists(client, enumName))) {
    console.log(`ok  dropped enum ${enumName} (already gone)`)
    return
  }
  await client.query(`DROP TYPE "public"."${enumName}"`)
  console.log(`-   enum ${enumName}`)
}

async function applySchema(client: PgClient): Promise<void> {
  const { rows: countRows } = await client.query(`SELECT count(*)::int AS n FROM now_lines`)
  const nowLineCount = Number(countRows[0]?.n ?? 0)
  console.log(`now-lines rows ${nowLineCount}`)
  if (nowLineCount !== 0) {
    throw new Error(
      `now-lines has ${nowLineCount} rows. timeOfDay and season were not dropped. Stop and decide.`,
    )
  }

  await createEnumIfMissing(client, 'enum_moments_days', ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'])
  await createEnumIfMissing(client, 'enum_moments_holidays', HOLIDAY_KEYS)
  await createEnumIfMissing(client, 'enum_moments_light', ['any', 'light', 'dark'])
  await createEnumIfMissing(client, 'enum_now_lines_only_days', [
    'mon',
    'tue',
    'wed',
    'thu',
    'fri',
    'sat',
    'sun',
  ])
  await createEnumIfMissing(client, 'enum_now_lines_light', ['any', 'light', 'dark'])
  await createEnumIfMissing(client, 'enum_now_lines_how_often', ['often', 'normal', 'rare'])

  if (!(await tableExists(client, 'moments'))) {
    await client.query(`
      CREATE TABLE "public"."moments" (
        "id" serial PRIMARY KEY NOT NULL,
        "slug" varchar NOT NULL,
        "note" varchar,
        "light" "public"."enum_moments_light" DEFAULT 'any',
        "special_day" boolean DEFAULT false,
        "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
      )
    `)
    console.log('+   moments')
  } else {
    console.log('ok  moments')
  }
  await createIndexIfMissing(client, 'moments_slug_idx', 'moments', 'slug', true)
  await createIndexIfMissing(client, 'moments_updated_at_idx', 'moments', 'updated_at')
  await createIndexIfMissing(client, 'moments_created_at_idx', 'moments', 'created_at')
  await createLocalesTable(client, 'moments_locales', 'moments', `"name" varchar`)
  await createHasManySelectTable(client, 'moments_days', 'moments', 'enum_moments_days')
  await createHasManySelectTable(client, 'moments_holidays', 'moments', 'enum_moments_holidays')
  await createArrayTable(
    client,
    'moments_time_ranges',
    'moments',
    `"from" varchar,
      "to" varchar`,
  )
  await createArrayTable(
    client,
    'moments_date_ranges',
    'moments',
    `"from_month" numeric,
      "from_day" numeric,
      "to_month" numeric,
      "to_day" numeric`,
  )
  await createArrayTable(client, 'moments_dates', 'moments', `"date" timestamp(3) with time zone`)
  await ensureRelsTable(client, 'moments_rels', 'moments', [
    { column: 'neighbourhoods_id', refTable: 'neighbourhoods' },
  ])
  await ensureLockedDocsRelColumn(client, 'moments_id', 'moments')

  await ensureColumn(
    client,
    'now_lines',
    'light',
    `"light" "public"."enum_now_lines_light" DEFAULT 'any'`,
  )
  await ensureColumn(
    client,
    'now_lines',
    'how_often',
    `"how_often" "public"."enum_now_lines_how_often" DEFAULT 'normal'`,
  )
  await createHasManySelectTable(client, 'now_lines_only_days', 'now_lines', 'enum_now_lines_only_days')
  await ensureRelsTable(client, 'now_lines_rels', 'now_lines', [
    { column: 'neighbourhoods_id', refTable: 'neighbourhoods' },
    { column: 'artworks_id', refTable: 'artworks' },
    { column: 'moments_id', refTable: 'moments' },
  ])

  await dropTableIfExists(client, 'now_lines_time_of_day')
  await dropTableIfExists(client, 'now_lines_season')
  await dropEnumIfExists(client, 'enum_now_lines_time_of_day')
  await dropEnumIfExists(client, 'enum_now_lines_season')

  if (!(await tableExists(client, 'is_sentences'))) {
    await client.query(`
      CREATE TABLE "public"."is_sentences" (
        "id" serial PRIMARY KEY NOT NULL,
        "updated_at" timestamp(3) with time zone,
        "created_at" timestamp(3) with time zone
      )
    `)
    console.log('+   is_sentences')
  } else {
    console.log('ok  is_sentences')
  }
  await createLocalesTable(
    client,
    'is_sentences_locales',
    'is_sentences',
    `"opening_light" varchar,
      "opening_dark" varchar,
      "years_since" varchar,
      "years_since_exact" varchar,
      "status_available" varchar,
      "status_sold" varchar,
      "status_sold_again" varchar`,
  )
  {
    const { rows } = await client.query(`SELECT id FROM "public"."is_sentences" LIMIT 1`)
    if (rows.length === 0) {
      await client.query(`
        INSERT INTO "public"."is_sentences" ("updated_at", "created_at")
        VALUES (now(), now())
      `)
      console.log('+   is_sentences seed row')
    } else {
      console.log('ok  is_sentences seed row')
    }
    const parent = await client.query(`SELECT id FROM "public"."is_sentences" LIMIT 1`)
    const parentId = parent.rows[0]?.id
    if (parentId != null) {
      for (const locale of ['en', 'de'] as const) {
        const existing = await client.query(
          `SELECT opening_light FROM "public"."is_sentences_locales"
           WHERE "_parent_id" = $1 AND "_locale" = $2`,
          [parentId, locale],
        )
        const current = existing.rows[0]?.opening_light
        if (existing.rows.length === 0) {
          await client.query(
            `INSERT INTO "public"."is_sentences_locales" (
              "opening_light", "opening_dark", "years_since", "years_since_exact",
              "status_available", "status_sold", "status_sold_again",
              "_locale", "_parent_id"
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [
              DEFAULT_IS_SENTENCES.openingLight[locale],
              DEFAULT_IS_SENTENCES.openingDark[locale],
              DEFAULT_IS_SENTENCES.yearsSince[locale],
              DEFAULT_IS_SENTENCES.yearsSinceExact[locale],
              DEFAULT_IS_SENTENCES.statusAvailable[locale],
              DEFAULT_IS_SENTENCES.statusSold[locale],
              DEFAULT_IS_SENTENCES.statusSoldAgain[locale],
              locale,
              parentId,
            ],
          )
          console.log(`+   is_sentences ${locale} defaults`)
        } else if (typeof current !== 'string' || !current.trim()) {
          await client.query(
            `UPDATE "public"."is_sentences_locales" SET
              "opening_light" = $1,
              "opening_dark" = $2,
              "years_since" = $3,
              "years_since_exact" = $4,
              "status_available" = $5,
              "status_sold" = $6,
              "status_sold_again" = $7
             WHERE "_parent_id" = $8 AND "_locale" = $9
               AND ("opening_light" IS NULL OR btrim("opening_light") = '')`,
            [
              DEFAULT_IS_SENTENCES.openingLight[locale],
              DEFAULT_IS_SENTENCES.openingDark[locale],
              DEFAULT_IS_SENTENCES.yearsSince[locale],
              DEFAULT_IS_SENTENCES.yearsSinceExact[locale],
              DEFAULT_IS_SENTENCES.statusAvailable[locale],
              DEFAULT_IS_SENTENCES.statusSold[locale],
              DEFAULT_IS_SENTENCES.statusSoldAgain[locale],
              parentId,
              locale,
            ],
          )
          console.log(`+   is_sentences ${locale} defaults`)
        } else {
          console.log(`ok  is_sentences ${locale} defaults`)
        }
      }
    }
  }

  if (await tableExists(client, 'artworks_locales')) {
    await ensureColumn(
      client,
      'artworks_locales',
      'ach_location_place_name',
      `"ach_location_place_name" varchar`,
    )
  }
}

async function main() {
  console.log('Adding Studio Is schema (SQL, non-interactive)...')

  const payload = await getPayload({ config })
  const pool = getPgPool(payload)
  const client = await pool.connect()
  let committed = false

  try {
    const db = await client.query(`SELECT current_database() AS name`)
    console.log(`database ${String(db.rows[0]?.name ?? '')}`)

    await client.query('BEGIN')
    await client.query(`SET LOCAL lock_timeout = '5s'`)
    await applySchema(client)
    if (process.env.STUDIO_IS_FAIL_NEAR_END === '1') {
      throw new Error('Forced error near the end of the Studio Is schema script.')
    }
    await client.query('COMMIT')
    committed = true
    console.log('COMMITTED')
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch (rollbackError) {
      console.error(rollbackError)
    }
    console.error(error)
    console.log('ROLLED BACK')
    process.exitCode = 1
  } finally {
    client.release()
    const destroy = (payload.db as { destroy?: () => Promise<void> } | undefined)?.destroy
    if (destroy) await destroy.call(payload.db)
  }

  if (!committed) {
    process.exit(1)
  }
  console.log('Studio Is schema migration complete.')
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  console.log('ROLLED BACK')
  process.exit(1)
})
