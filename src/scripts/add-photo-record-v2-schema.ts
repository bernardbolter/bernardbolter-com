/**
 * Production-safe SQL migration for photo record v2 (Phase 2b):
 * - source-photos: source/rights, dates, quality, hold, usedIn, copies, crops, depicts
 * - subjects, photo-collections
 * - neighbourhoods: level, parent, neighbours, centroids
 * - artworks.ach.sourcePhotoLinks array (replaces ach.sourcePhotos)
 *
 * Do NOT use interactive Drizzle push on Netcup.
 * Do not run this on production until the live go.
 *
 * Usage:
 *   npx tsx src/scripts/add-photo-record-v2-schema.ts
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

import { getPayload } from 'payload'
import config from '@/payload.config'

type PgPool = {
  query: (
    text: string,
    values?: unknown[],
  ) => Promise<{ rows: Array<Record<string, unknown>>; rowCount?: number }>
}

function getPgPool(payload: Awaited<ReturnType<typeof getPayload>>): PgPool {
  const pool = (payload.db as { pool?: PgPool } | undefined)?.pool
  if (!pool) throw new Error('Postgres pool not available on payload.db')
  return pool
}

async function tableExists(pool: PgPool, tableName: string): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = $1`,
    [tableName],
  )
  return rows.length > 0
}

async function columnExists(pool: PgPool, tableName: string, columnName: string): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
    [tableName, columnName],
  )
  return rows.length > 0
}

async function enumExists(pool: PgPool, enumName: string): Promise<boolean> {
  const { rows } = await pool.query(`SELECT 1 FROM pg_type WHERE typname = $1`, [enumName])
  return rows.length > 0
}

async function constraintExists(pool: PgPool, constraintName: string): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM information_schema.table_constraints
     WHERE constraint_schema = 'public' AND constraint_name = $1`,
    [constraintName],
  )
  return rows.length > 0
}

async function createEnumIfMissing(
  pool: PgPool,
  enumName: string,
  values: readonly string[],
): Promise<void> {
  if (await enumExists(pool, enumName)) {
    console.log(`ok  enum ${enumName}`)
    return
  }
  const labels = values.map((value) => `'${value}'`).join(', ')
  await pool.query(`CREATE TYPE "public"."${enumName}" AS ENUM(${labels})`)
  console.log(`+   enum ${enumName}`)
}

async function ensureColumn(
  pool: PgPool,
  table: string,
  column: string,
  ddl: string,
): Promise<void> {
  if (await columnExists(pool, table, column)) {
    console.log(`ok  ${table}.${column}`)
    return
  }
  await pool.query(`ALTER TABLE "public"."${table}" ADD COLUMN ${ddl}`)
  console.log(`+   ${table}.${column}`)
}

async function addFkIfMissing(
  pool: PgPool,
  tableName: string,
  columnName: string,
  refTable: string,
  constraintName: string,
  onDelete: 'SET NULL' | 'CASCADE' = 'SET NULL',
): Promise<void> {
  if (await constraintExists(pool, constraintName)) {
    console.log(`ok  FK ${constraintName}`)
    return
  }
  await pool.query(`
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
  pool: PgPool,
  indexName: string,
  tableName: string,
  columnName: string,
  unique = false,
): Promise<void> {
  await pool.query(
    `CREATE ${unique ? 'UNIQUE ' : ''}INDEX IF NOT EXISTS "${indexName}"
     ON "public"."${tableName}" USING btree ("${columnName}")`,
  )
}

async function ensureLockedDocsRelColumn(
  pool: PgPool,
  column: string,
  refTable: string,
): Promise<void> {
  const locked = 'payload_locked_documents_rels'
  if (!(await tableExists(pool, locked))) return
  await ensureColumn(pool, locked, column, `"${column}" integer`)
  await addFkIfMissing(pool, locked, column, refTable, `${locked}_${column}_fk`, 'CASCADE')
  await createIndexIfMissing(pool, `${locked}_${column}_idx`, locked, column)
}

async function createLocalesTable(
  pool: PgPool,
  tableName: string,
  parentTable: string,
  columnsSql: string,
): Promise<void> {
  if (await tableExists(pool, tableName)) {
    console.log(`ok  ${tableName}`)
    return
  }
  await pool.query(`
    CREATE TABLE "public"."${tableName}" (
      ${columnsSql},
      "id" serial PRIMARY KEY NOT NULL,
      "_locale" "_locales" NOT NULL,
      "_parent_id" integer NOT NULL
    )
  `)
  await addFkIfMissing(pool, tableName, '_parent_id', parentTable, `${tableName}_parent_id_fk`, 'CASCADE')
  await pool.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS "${tableName}_locale_parent_id_unique"
     ON "public"."${tableName}" USING btree ("_locale", "_parent_id")`,
  )
  console.log(`+   ${tableName}`)
}

async function createArrayTable(
  pool: PgPool,
  tableName: string,
  parentTable: string,
  columnsSql: string,
): Promise<void> {
  if (await tableExists(pool, tableName)) {
    console.log(`ok  ${tableName}`)
    return
  }
  await pool.query(`
    CREATE TABLE "public"."${tableName}" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      ${columnsSql}
    )
  `)
  await addFkIfMissing(pool, tableName, '_parent_id', parentTable, `${tableName}_parent_id_fk`, 'CASCADE')
  await createIndexIfMissing(pool, `${tableName}_order_idx`, tableName, '_order')
  await createIndexIfMissing(pool, `${tableName}_parent_id_idx`, tableName, '_parent_id')
  console.log(`+   ${tableName}`)
}

async function ensureRelsTable(
  pool: PgPool,
  tableName: string,
  parentTable: string,
  extraColumns: Array<{ column: string; refTable: string }>,
): Promise<void> {
  if (!(await tableExists(pool, tableName))) {
    await pool.query(`
      CREATE TABLE "public"."${tableName}" (
        "id" serial PRIMARY KEY NOT NULL,
        "order" integer,
        "parent_id" integer NOT NULL,
        "path" varchar NOT NULL
      )
    `)
    await addFkIfMissing(pool, tableName, 'parent_id', parentTable, `${tableName}_parent_fk`, 'CASCADE')
    await createIndexIfMissing(pool, `${tableName}_order_idx`, tableName, 'order')
    await createIndexIfMissing(pool, `${tableName}_parent_idx`, tableName, 'parent_id')
    await createIndexIfMissing(pool, `${tableName}_path_idx`, tableName, 'path')
    console.log(`+   ${tableName}`)
  } else {
    console.log(`ok  ${tableName}`)
  }
  for (const extra of extraColumns) {
    await ensureColumn(pool, tableName, extra.column, `"${extra.column}" integer`)
    await addFkIfMissing(
      pool,
      tableName,
      extra.column,
      extra.refTable,
      `${tableName}_${extra.column}_fk`,
      'CASCADE',
    )
    await createIndexIfMissing(pool, `${tableName}_${extra.column}_idx`, tableName, extra.column)
  }
}

async function main() {
  console.log('Adding photo record v2 schema (SQL, non-interactive)...')

  const payload = await getPayload({ config })
  const pool = getPgPool(payload)

  await createEnumIfMissing(pool, 'enum_source_photos_source_type', [
    'commons',
    'archive',
    'own',
    'client',
  ])
  await createEnumIfMissing(pool, 'enum_source_photos_date_precision', [
    'exact-year',
    'circa',
    'range',
    'decade',
  ])
  await createEnumIfMissing(pool, 'enum_source_photos_sky_room', ['plenty', 'some', 'none'])
  await createEnumIfMissing(pool, 'enum_source_photos_hold_state', ['none', 'held', 'commissioned'])
  await createEnumIfMissing(pool, 'enum_source_photos_crops_aspect', ['1:1', '1:2', '2:1', 'other'])
  await createEnumIfMissing(pool, 'enum_source_photos_used_in_kind', [
    'history-video',
    'neighbourhood-video',
    'instagram',
    'tour',
    'other',
  ])
  await createEnumIfMissing(pool, 'enum_subjects_type', [
    'building',
    'street',
    'square',
    'bridge',
    'monument',
    'event',
    'other',
  ])
  await createEnumIfMissing(pool, 'enum_neighbourhoods_level', ['neighbourhood', 'district', 'city'])
  await createEnumIfMissing(pool, 'enum_artworks_ach_source_photo_links_role', [
    'main',
    'secondary',
    'reference',
  ])

  await ensureColumn(
    pool,
    'source_photos',
    'source_type',
    `"source_type" "public"."enum_source_photos_source_type"`,
  )
  await ensureColumn(pool, 'source_photos', 'client_permission', `"client_permission" boolean DEFAULT false`)
  await ensureColumn(pool, 'source_photos', 'client_permission_note', `"client_permission_note" varchar`)
  await ensureColumn(pool, 'source_photos', 'phash', `"phash" varchar`)
  await ensureColumn(pool, 'source_photos', 'date_from', `"date_from" numeric`)
  await ensureColumn(pool, 'source_photos', 'date_to', `"date_to" numeric`)
  await ensureColumn(
    pool,
    'source_photos',
    'date_precision',
    `"date_precision" "public"."enum_source_photos_date_precision"`,
  )
  await ensureColumn(
    pool,
    'source_photos',
    'sky_room',
    `"sky_room" "public"."enum_source_photos_sky_room"`,
  )
  await ensureColumn(pool, 'source_photos', 'condition_notes', `"condition_notes" varchar`)
  await ensureColumn(
    pool,
    'source_photos',
    'hold_state',
    `"hold_state" "public"."enum_source_photos_hold_state" DEFAULT 'none'`,
  )
  await ensureColumn(pool, 'source_photos', 'hold_inquiry_ref', `"hold_inquiry_ref" varchar`)
  await ensureColumn(
    pool,
    'source_photos',
    'hold_until',
    `"hold_until" timestamp(3) with time zone`,
  )
  await createIndexIfMissing(pool, 'source_photos_source_type_idx', 'source_photos', 'source_type')

  await createArrayTable(
    pool,
    'source_photos_copies',
    'source_photos',
    `"source_url" varchar,
      "institution" varchar,
      "licence" varchar,
      "pixel_width" numeric,
      "pixel_height" numeric,
      "note" varchar,
      "is_original" boolean DEFAULT false`,
  )
  await createArrayTable(
    pool,
    'source_photos_crops',
    'source_photos',
    `"aspect" "public"."enum_source_photos_crops_aspect" NOT NULL,
      "x" numeric NOT NULL,
      "y" numeric NOT NULL,
      "w" numeric NOT NULL,
      "h" numeric NOT NULL`,
  )
  await createArrayTable(
    pool,
    'source_photos_used_in',
    'source_photos',
    `"kind" "public"."enum_source_photos_used_in_kind" NOT NULL,
      "url" varchar,
      "date" timestamp(3) with time zone,
      "note" varchar`,
  )

  if (!(await tableExists(pool, 'subjects'))) {
    await pool.query(`
      CREATE TABLE "public"."subjects" (
        "id" serial PRIMARY KEY NOT NULL,
        "wikidata_id" varchar NOT NULL,
        "type" "public"."enum_subjects_type" DEFAULT 'other',
        "lat" numeric,
        "lng" numeric,
        "notes" varchar,
        "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
      )
    `)
    console.log('+   subjects')
  } else {
    console.log('ok  subjects')
  }
  await pool.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS "subjects_wikidata_id_idx"
     ON "public"."subjects" USING btree ("wikidata_id")`,
  )
  await createIndexIfMissing(pool, 'subjects_updated_at_idx', 'subjects', 'updated_at')
  await createIndexIfMissing(pool, 'subjects_created_at_idx', 'subjects', 'created_at')
  await createLocalesTable(pool, 'subjects_locales', 'subjects', `"label" varchar NOT NULL`)
  await ensureLockedDocsRelColumn(pool, 'subjects_id', 'subjects')

  if (!(await tableExists(pool, 'photo_collections'))) {
    await pool.query(`
      CREATE TABLE "public"."photo_collections" (
        "id" serial PRIMARY KEY NOT NULL,
        "published" boolean DEFAULT false,
        "slug" varchar NOT NULL,
        "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
      )
    `)
    console.log('+   photo_collections')
  } else {
    console.log('ok  photo_collections')
  }
  await pool.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS "photo_collections_slug_idx"
     ON "public"."photo_collections" USING btree ("slug")`,
  )
  await createIndexIfMissing(pool, 'photo_collections_updated_at_idx', 'photo_collections', 'updated_at')
  await createIndexIfMissing(pool, 'photo_collections_created_at_idx', 'photo_collections', 'created_at')
  await createLocalesTable(
    pool,
    'photo_collections_locales',
    'photo_collections',
    `"title" varchar NOT NULL,
      "description" varchar`,
  )
  await ensureLockedDocsRelColumn(pool, 'photo_collections_id', 'photo_collections')

  await ensureColumn(
    pool,
    'neighbourhoods',
    'level',
    `"level" "public"."enum_neighbourhoods_level" DEFAULT 'neighbourhood'`,
  )
  await ensureColumn(pool, 'neighbourhoods', 'parent_id', `"parent_id" integer`)
  await addFkIfMissing(
    pool,
    'neighbourhoods',
    'parent_id',
    'neighbourhoods',
    'neighbourhoods_parent_id_neighbourhoods_id_fk',
    'SET NULL',
  )
  await createIndexIfMissing(pool, 'neighbourhoods_level_idx', 'neighbourhoods', 'level')
  await createIndexIfMissing(pool, 'neighbourhoods_parent_idx', 'neighbourhoods', 'parent_id')
  await ensureColumn(pool, 'neighbourhoods', 'centroid_lat', `"centroid_lat" numeric`)
  await ensureColumn(pool, 'neighbourhoods', 'centroid_lng', `"centroid_lng" numeric`)

  await ensureRelsTable(pool, 'source_photos_rels', 'source_photos', [
    { column: 'subjects_id', refTable: 'subjects' },
  ])
  await ensureRelsTable(pool, 'neighbourhoods_rels', 'neighbourhoods', [
    { column: 'neighbourhoods_id', refTable: 'neighbourhoods' },
  ])
  await ensureRelsTable(pool, 'photo_collections_rels', 'photo_collections', [
    { column: 'source_photos_id', refTable: 'source_photos' },
  ])

  await createArrayTable(
    pool,
    'artworks_ach_source_photo_links',
    'artworks',
    `"photo_id" integer,
      "role" "public"."enum_artworks_ach_source_photo_links_role" DEFAULT 'main'`,
  )
  await addFkIfMissing(
    pool,
    'artworks_ach_source_photo_links',
    'photo_id',
    'source_photos',
    'artworks_ach_source_photo_links_photo_id_source_photos_id_fk',
    'SET NULL',
  )
  await createIndexIfMissing(
    pool,
    'artworks_ach_source_photo_links_photo_idx',
    'artworks_ach_source_photo_links',
    'photo_id',
  )

  const destroy = (payload.db as { destroy?: () => Promise<void> } | undefined)?.destroy
  if (destroy) await destroy.call(payload.db)

  console.log('Photo record v2 schema migration complete.')
  console.log('This script does not change photo rows. Fill photo 3 after the schema is live.')
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
