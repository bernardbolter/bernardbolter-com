/**
 * Production-safe SQL migration for History / Is / Neighborhoods content fields:
 * - ach.location colorfulFact sources and keyHistoricalDates extras
 * - ach.revealSlider.photoRect
 * - artworks.interview (private)
 * - neighbourhoods.timeZone, videoPoster, videoCaptions
 * - collections now-lines and stories
 *
 * Additive only. Does not set city time zones, migrate timeline rows, or drop anything.
 * All schema changes run on one client inside a single transaction.
 * Do NOT use interactive Drizzle push on Netcup.
 * Do not run this on production until the live go.
 *
 * Usage (local via SSH tunnel, or on Netcup after pull):
 *   npx tsx src/scripts/add-content-fields-schema.ts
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

async function applySchema(client: PgClient): Promise<void> {
  await createEnumIfMissing(client, 'enum_artworks_ach_location_key_historical_dates_kind', [
    'event',
    'photograph',
    'painting',
  ])
  await createEnumIfMissing(client, 'enum_artworks_ach_location_key_historical_dates_source_type', [
    'monument-record',
    'archive-photograph',
    'source-photograph',
    'article',
    'book',
    'artist-archive',
    'other',
  ])
  await createEnumIfMissing(client, 'enum_now_lines_time_of_day', [
    'dawn',
    'morning',
    'afternoon',
    'evening',
    'night',
  ])
  await createEnumIfMissing(client, 'enum_now_lines_season', [
    'spring',
    'summer',
    'autumn',
    'winter',
  ])
  await createEnumIfMissing(client, 'enum_stories_status', ['idea', 'chosen', 'ready', 'filmed'])
  await createEnumIfMissing(client, 'enum_stories_claims_status', [
    'confirmed',
    'single-source',
    'legend',
    'unchecked',
  ])

  await ensureColumn(
    client,
    'artworks',
    'ach_location_colorful_fact_source_url',
    `"ach_location_colorful_fact_source_url" varchar`,
  )
  await ensureColumn(
    client,
    'artworks',
    'ach_location_colorful_fact_source_name',
    `"ach_location_colorful_fact_source_name" varchar`,
  )
  await ensureColumn(
    client,
    'artworks',
    'ach_reveal_slider_photo_rect_x',
    `"ach_reveal_slider_photo_rect_x" numeric`,
  )
  await ensureColumn(
    client,
    'artworks',
    'ach_reveal_slider_photo_rect_y',
    `"ach_reveal_slider_photo_rect_y" numeric`,
  )
  await ensureColumn(
    client,
    'artworks',
    'ach_reveal_slider_photo_rect_width',
    `"ach_reveal_slider_photo_rect_width" numeric`,
  )
  await ensureColumn(
    client,
    'artworks',
    'ach_reveal_slider_photo_rect_height',
    `"ach_reveal_slider_photo_rect_height" numeric`,
  )
  await ensureColumn(
    client,
    'artworks',
    'ach_reveal_slider_photo_rect_rotation',
    `"ach_reveal_slider_photo_rect_rotation" numeric`,
  )

  if (await tableExists(client, 'artworks_ach_location_key_historical_dates')) {
    await ensureColumn(
      client,
      'artworks_ach_location_key_historical_dates',
      'kind',
      `"kind" "public"."enum_artworks_ach_location_key_historical_dates_kind" DEFAULT 'event'`,
    )
    await ensureColumn(
      client,
      'artworks_ach_location_key_historical_dates',
      'source_url',
      `"source_url" varchar`,
    )
    await ensureColumn(
      client,
      'artworks_ach_location_key_historical_dates',
      'source_name',
      `"source_name" varchar`,
    )
    await ensureColumn(
      client,
      'artworks_ach_location_key_historical_dates',
      'source_type',
      `"source_type" "public"."enum_artworks_ach_location_key_historical_dates_source_type"`,
    )
    await ensureColumn(
      client,
      'artworks_ach_location_key_historical_dates',
      'single_source',
      `"single_source" boolean DEFAULT false`,
    )
  } else {
    console.log('warn artworks_ach_location_key_historical_dates missing')
  }

  await createArrayTable(
    client,
    'artworks_interview',
    'artworks',
    `"question" varchar,
      "answer" varchar,
      "date" timestamp(3) with time zone`,
  )

  await ensureColumn(client, 'neighbourhoods', 'time_zone', `"time_zone" varchar`)
  await ensureColumn(client, 'neighbourhoods', 'video_poster_id', `"video_poster_id" integer`)
  await ensureColumn(client, 'neighbourhoods', 'video_captions_id', `"video_captions_id" integer`)
  await addFkIfMissing(
    client,
    'neighbourhoods',
    'video_poster_id',
    'media',
    'neighbourhoods_video_poster_id_media_id_fk',
    'SET NULL',
  )
  await addFkIfMissing(
    client,
    'neighbourhoods',
    'video_captions_id',
    'media',
    'neighbourhoods_video_captions_id_media_id_fk',
    'SET NULL',
  )
  await createIndexIfMissing(client, 'neighbourhoods_video_poster_idx', 'neighbourhoods', 'video_poster_id')
  await createIndexIfMissing(
    client,
    'neighbourhoods_video_captions_idx',
    'neighbourhoods',
    'video_captions_id',
  )

  if (!(await tableExists(client, 'now_lines'))) {
    await client.query(`
      CREATE TABLE "public"."now_lines" (
        "id" serial PRIMARY KEY NOT NULL,
        "active" boolean DEFAULT true,
        "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
      )
    `)
    console.log('+   now_lines')
  } else {
    console.log('ok  now_lines')
  }
  await createIndexIfMissing(client, 'now_lines_updated_at_idx', 'now_lines', 'updated_at')
  await createIndexIfMissing(client, 'now_lines_created_at_idx', 'now_lines', 'created_at')
  await createLocalesTable(client, 'now_lines_locales', 'now_lines', `"text" varchar`)
  await createHasManySelectTable(
    client,
    'now_lines_time_of_day',
    'now_lines',
    'enum_now_lines_time_of_day',
  )
  await createHasManySelectTable(client, 'now_lines_season', 'now_lines', 'enum_now_lines_season')
  await ensureRelsTable(client, 'now_lines_rels', 'now_lines', [
    { column: 'neighbourhoods_id', refTable: 'neighbourhoods' },
    { column: 'artworks_id', refTable: 'artworks' },
  ])
  await ensureLockedDocsRelColumn(client, 'now_lines_id', 'now_lines')

  if (!(await tableExists(client, 'stories'))) {
    await client.query(`
      CREATE TABLE "public"."stories" (
        "id" serial PRIMARY KEY NOT NULL,
        "title" varchar NOT NULL,
        "status" "public"."enum_stories_status" DEFAULT 'idea',
        "artwork_id" integer,
        "neighbourhood_id" integer,
        "one_line" varchar,
        "story" varchar,
        "missing" varchar,
        "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
      )
    `)
    console.log('+   stories')
  } else {
    console.log('ok  stories')
  }
  await createIndexIfMissing(client, 'stories_updated_at_idx', 'stories', 'updated_at')
  await createIndexIfMissing(client, 'stories_created_at_idx', 'stories', 'created_at')
  await addFkIfMissing(client, 'stories', 'artwork_id', 'artworks', 'stories_artwork_id_artworks_id_fk')
  await addFkIfMissing(
    client,
    'stories',
    'neighbourhood_id',
    'neighbourhoods',
    'stories_neighbourhood_id_neighbourhoods_id_fk',
  )
  await createIndexIfMissing(client, 'stories_artwork_idx', 'stories', 'artwork_id')
  await createIndexIfMissing(client, 'stories_neighbourhood_idx', 'stories', 'neighbourhood_id')
  await createLocalesTable(client, 'stories_locales', 'stories', `"teaser" varchar`)
  await createArrayTable(client, 'stories_personal_touches', 'stories', `"quote" varchar`)
  await createArrayTable(
    client,
    'stories_claims',
    'stories',
    `"claim" varchar,
      "source_name" varchar,
      "source_url" varchar,
      "page" varchar,
      "status" "public"."enum_stories_claims_status" DEFAULT 'unchecked'`,
  )
  await createArrayTable(
    client,
    'stories_visuals',
    'stories',
    `"photo_id" integer,
      "note" varchar`,
  )
  if (await tableExists(client, 'stories_visuals')) {
    await addFkIfMissing(
      client,
      'stories_visuals',
      'photo_id',
      'source_photos',
      'stories_visuals_photo_id_source_photos_id_fk',
    )
    await createIndexIfMissing(client, 'stories_visuals_photo_idx', 'stories_visuals', 'photo_id')
  }
  await ensureLockedDocsRelColumn(client, 'stories_id', 'stories')
}

async function main() {
  console.log('Adding content fields schema (SQL, non-interactive)...')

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
  console.log('Content fields schema migration complete.')
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  console.log('ROLLED BACK')
  process.exit(1)
})
