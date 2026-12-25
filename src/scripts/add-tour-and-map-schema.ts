/**
 * Production-safe SQL migration for the Gates tour, map, and neighbourhood pages:
 * - source_photos_locales.capture_note
 * - collection tours, stops, locales
 * - neighbourhoods.outline, streets, streets_credit
 *
 * All schema changes run on one client inside a single transaction.
 * Additive only. Do NOT use interactive Drizzle push on Netcup.
 * Do not run this on production until the live go.
 *
 * Usage:
 *   npx tsx src/scripts/add-tour-and-map-schema.ts
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

import { getPayload } from 'payload'
import config from '@/payload.config'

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

async function constraintExists(client: PgClient, constraintName: string): Promise<boolean> {
  const { rows } = await client.query(
    `SELECT 1 FROM information_schema.table_constraints
     WHERE constraint_schema = 'public' AND constraint_name = $1`,
    [constraintName],
  )
  return rows.length > 0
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

async function applySchema(client: PgClient): Promise<void> {
  await ensureColumn(client, 'source_photos_locales', 'capture_note', '"capture_note" varchar')
  await ensureColumn(client, 'neighbourhoods', 'outline', '"outline" jsonb')
  await ensureColumn(client, 'neighbourhoods', 'streets', '"streets" jsonb')
  await ensureColumn(client, 'neighbourhoods', 'streets_credit', '"streets_credit" varchar')

  if (!(await tableExists(client, 'tours'))) {
    await client.query(`
      CREATE TABLE "public"."tours" (
        "id" serial PRIMARY KEY NOT NULL,
        "slug" varchar NOT NULL,
        "published" boolean DEFAULT false,
        "line" jsonb,
        "line_credit" varchar,
        "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
      )
    `)
    console.log('+   tours')
  } else {
    console.log('ok  tours')
  }
  await createIndexIfMissing(client, 'tours_slug_idx', 'tours', 'slug', true)
  await createIndexIfMissing(client, 'tours_updated_at_idx', 'tours', 'updated_at')
  await createIndexIfMissing(client, 'tours_created_at_idx', 'tours', 'created_at')
  await ensureLockedDocsRelColumn(client, 'tours_id', 'tours')

  await createLocalesTable(
    client,
    'tours_locales',
    'tours',
    `"title" varchar,
      "idea" varchar,
      "introduction" varchar,
      "closing" varchar,
      "line_label" varchar`,
  )

  if (!(await tableExists(client, 'tours_stops'))) {
    await client.query(`
      CREATE TABLE "public"."tours_stops" (
        "_order" integer NOT NULL,
        "_parent_id" integer NOT NULL,
        "id" varchar PRIMARY KEY NOT NULL,
        "artwork_id" integer,
        "image_id" integer,
        "credit" varchar
      )
    `)
    console.log('+   tours_stops')
  } else {
    console.log('ok  tours_stops')
  }
  await addFkIfMissing(client, 'tours_stops', '_parent_id', 'tours', 'tours_stops_parent_id_fk', 'CASCADE')
  await addFkIfMissing(client, 'tours_stops', 'artwork_id', 'artworks', 'tours_stops_artwork_id_artworks_id_fk', 'SET NULL')
  await addFkIfMissing(client, 'tours_stops', 'image_id', 'media', 'tours_stops_image_id_media_id_fk', 'SET NULL')
  await createIndexIfMissing(client, 'tours_stops_order_idx', 'tours_stops', '_order')
  await createIndexIfMissing(client, 'tours_stops_parent_id_idx', 'tours_stops', '_parent_id')
  await createIndexIfMissing(client, 'tours_stops_artwork_idx', 'tours_stops', 'artwork_id')
  await createIndexIfMissing(client, 'tours_stops_image_idx', 'tours_stops', 'image_id')

  if (!(await tableExists(client, 'tours_stops_locales'))) {
    await client.query(`
      CREATE TABLE "public"."tours_stops_locales" (
        "caption" varchar,
        "id" serial PRIMARY KEY NOT NULL,
        "_locale" "_locales" NOT NULL,
        "_parent_id" varchar NOT NULL
      )
    `)
    await addFkIfMissing(
      client,
      'tours_stops_locales',
      '_parent_id',
      'tours_stops',
      'tours_stops_locales_parent_id_fk',
      'CASCADE',
    )
    await client.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "tours_stops_locales_locale_parent_id_unique"
       ON "public"."tours_stops_locales" USING btree ("_locale", "_parent_id")`,
    )
    console.log('+   tours_stops_locales')
  } else {
    console.log('ok  tours_stops_locales')
  }
}

async function main() {
  console.log('Adding tour and map schema (SQL, non-interactive)...')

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
    if (process.env.TOUR_AND_MAP_FAIL_NEAR_END === '1') {
      throw new Error('Forced error near the end of the tour and map schema script.')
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
  console.log('Tour and map schema migration complete.')
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  console.log('ROLLED BACK')
  process.exit(1)
})
