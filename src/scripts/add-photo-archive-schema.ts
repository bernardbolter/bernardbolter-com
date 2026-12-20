/**
 * Production-safe SQL migration for the photo archive (Phase 1):
 * - upload collection source-photo-originals (local disk; no R2)
 * - collection source-photos (+ locales)
 * - collection neighbourhoods (+ locales)
 * - Artworks.ach.sourcePhotos hasMany via artworks_rels.source_photos_id
 * - drop empty ach-neighborhood-sources and ach.neighborhoodCommission.neighborhoodSource
 *
 * Do NOT use interactive Drizzle push on Netcup (enum create-vs-rename prompts).
 *
 * Usage (local via SSH tunnel :5433, or on Netcup after pull):
 *   npx tsx src/scripts/add-photo-archive-schema.ts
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

async function dropConstraintIfExists(
  pool: PgPool,
  tableName: string,
  constraintName: string,
): Promise<void> {
  if (!(await constraintExists(pool, constraintName))) {
    console.log(`ok  dropped FK ${constraintName}`)
    return
  }
  await pool.query(`ALTER TABLE "public"."${tableName}" DROP CONSTRAINT "${constraintName}"`)
  console.log(`-   FK ${constraintName}`)
}

async function dropColumnIfExists(pool: PgPool, table: string, column: string): Promise<void> {
  if (!(await tableExists(pool, table)) || !(await columnExists(pool, table, column))) {
    console.log(`ok  absent ${table}.${column}`)
    return
  }
  await pool.query(`ALTER TABLE "public"."${table}" DROP COLUMN "${column}"`)
  console.log(`-   ${table}.${column}`)
}

async function dropTableIfExists(pool: PgPool, table: string): Promise<void> {
  if (!(await tableExists(pool, table))) {
    console.log(`ok  absent ${table}`)
    return
  }
  await pool.query(`DROP TABLE "public"."${table}" CASCADE`)
  console.log(`-   ${table}`)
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
  await addFkIfMissing(
    pool,
    tableName,
    '_parent_id',
    parentTable,
    `${tableName}_parent_id_fk`,
    'CASCADE',
  )
  await pool.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS "${tableName}_locale_parent_id_unique"
     ON "public"."${tableName}" USING btree ("_locale", "_parent_id")`,
  )
  console.log(`+   ${tableName}`)
}

async function main() {
  console.log('Adding photo archive schema (SQL, non-interactive)...')

  const payload = await getPayload({ config })
  const pool = getPgPool(payload)

  const cityValues = [
    'berlin',
    'san-francisco',
    'hamburg',
    'rotterdam',
    'new-york',
    'munich',
    'vienna',
    'other',
  ] as const
  const licenceValues = [
    'public-domain',
    'cc0',
    'cc-by',
    'cc-by-sa',
    'cc-by-nc-nd',
    'other',
  ] as const
  const useValues = ['paintable', 'b-roll', 'not-usable'] as const
  const statusValues = [
    'available',
    'held',
    'commissioned',
    'painted',
    'open-for-repainting',
  ] as const

  await createEnumIfMissing(pool, 'enum_source_photos_city', cityValues)
  await createEnumIfMissing(pool, 'enum_source_photos_licence', licenceValues)
  await createEnumIfMissing(pool, 'enum_source_photos_use', useValues)
  await createEnumIfMissing(pool, 'enum_source_photos_status', statusValues)
  await createEnumIfMissing(pool, 'enum_neighbourhoods_city', cityValues)

  if (!(await tableExists(pool, 'source_photo_originals'))) {
    await pool.query(`
      CREATE TABLE "public"."source_photo_originals" (
        "id" serial PRIMARY KEY NOT NULL,
        "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "url" varchar,
        "thumbnail_u_r_l" varchar,
        "filename" varchar,
        "mime_type" varchar,
        "filesize" numeric,
        "width" numeric,
        "height" numeric,
        "focal_x" numeric,
        "focal_y" numeric
      )
    `)
    console.log('+   source_photo_originals')
  } else {
    console.log('ok  source_photo_originals')
  }
  await createIndexIfMissing(pool, 'source_photo_originals_updated_at_idx', 'source_photo_originals', 'updated_at')
  await createIndexIfMissing(pool, 'source_photo_originals_created_at_idx', 'source_photo_originals', 'created_at')
  await pool.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS "source_photo_originals_filename_idx"
     ON "public"."source_photo_originals" USING btree ("filename")`,
  )
  await ensureLockedDocsRelColumn(pool, 'source_photo_originals_id', 'source_photo_originals')

  if (!(await tableExists(pool, 'neighbourhoods'))) {
    await pool.query(`
      CREATE TABLE "public"."neighbourhoods" (
        "id" serial PRIMARY KEY NOT NULL,
        "published" boolean DEFAULT false,
        "slug" varchar NOT NULL,
        "city" "public"."enum_neighbourhoods_city" NOT NULL,
        "boundary" jsonb,
        "video_id" integer,
        "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
      )
    `)
    console.log('+   neighbourhoods')
  } else {
    console.log('ok  neighbourhoods')
  }
  await pool.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS "neighbourhoods_slug_idx"
     ON "public"."neighbourhoods" USING btree ("slug")`,
  )
  await createIndexIfMissing(pool, 'neighbourhoods_city_idx', 'neighbourhoods', 'city')
  await createIndexIfMissing(pool, 'neighbourhoods_updated_at_idx', 'neighbourhoods', 'updated_at')
  await createIndexIfMissing(pool, 'neighbourhoods_created_at_idx', 'neighbourhoods', 'created_at')
  await addFkIfMissing(
    pool,
    'neighbourhoods',
    'video_id',
    'media',
    'neighbourhoods_video_id_media_id_fk',
    'SET NULL',
  )
  await createLocalesTable(
    pool,
    'neighbourhoods_locales',
    'neighbourhoods',
    `"name" varchar NOT NULL,
      "intro" varchar`,
  )
  await ensureLockedDocsRelColumn(pool, 'neighbourhoods_id', 'neighbourhoods')

  if (!(await tableExists(pool, 'source_photos'))) {
    await pool.query(`
      CREATE TABLE "public"."source_photos" (
        "id" serial PRIMARY KEY NOT NULL,
        "published" boolean DEFAULT false,
        "original_id" integer,
        "web_image_id" integer,
        "pixel_width" numeric,
        "pixel_height" numeric,
        "fits_a4" boolean,
        "fits_a3" boolean,
        "sharp_enough" boolean DEFAULT false,
        "use" "public"."enum_source_photos_use",
        "status" "public"."enum_source_photos_status" DEFAULT 'available',
        "creator" varchar,
        "creator_wikidata_uri" varchar,
        "approximate_date" varchar,
        "approximate_date_year" numeric,
        "image_capture_type_id" integer,
        "wikidata_uri" varchar,
        "source_url" varchar,
        "institution" varchar,
        "institution_wikidata_uri" varchar,
        "institution_url" varchar,
        "licence" "public"."enum_source_photos_licence",
        "licence_url" varchar,
        "credit" varchar,
        "city" "public"."enum_source_photos_city",
        "neighbourhood_id" integer,
        "object_lat" numeric,
        "object_lng" numeric,
        "viewpoint_lat" numeric,
        "viewpoint_lng" numeric,
        "bearing" numeric,
        "bearing_locked" boolean DEFAULT false,
        "street_view_pano_id" varchar,
        "street_view_heading" numeric,
        "street_view_pitch" numeric,
        "street_view_fov" numeric,
        "notes" varchar,
        "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
      )
    `)
    console.log('+   source_photos')
  } else {
    console.log('ok  source_photos')
  }
  await createIndexIfMissing(pool, 'source_photos_city_idx', 'source_photos', 'city')
  await createIndexIfMissing(pool, 'source_photos_updated_at_idx', 'source_photos', 'updated_at')
  await createIndexIfMissing(pool, 'source_photos_created_at_idx', 'source_photos', 'created_at')
  await addFkIfMissing(
    pool,
    'source_photos',
    'original_id',
    'source_photo_originals',
    'source_photos_original_id_source_photo_originals_id_fk',
    'SET NULL',
  )
  await addFkIfMissing(
    pool,
    'source_photos',
    'web_image_id',
    'media',
    'source_photos_web_image_id_media_id_fk',
    'SET NULL',
  )
  await addFkIfMissing(
    pool,
    'source_photos',
    'image_capture_type_id',
    'image_capture_technologies',
    'source_photos_image_capture_type_id_image_capture_technologies_id_fk',
    'SET NULL',
  )
  await addFkIfMissing(
    pool,
    'source_photos',
    'neighbourhood_id',
    'neighbourhoods',
    'source_photos_neighbourhood_id_neighbourhoods_id_fk',
    'SET NULL',
  )
  await createLocalesTable(
    pool,
    'source_photos_locales',
    'source_photos',
    `"title" varchar,
      "alt_text" varchar,
      "story_notes" jsonb`,
  )
  await ensureLockedDocsRelColumn(pool, 'source_photos_id', 'source_photos')

  if (await tableExists(pool, 'artworks_rels')) {
    await ensureColumn(pool, 'artworks_rels', 'source_photos_id', `"source_photos_id" integer`)
    await addFkIfMissing(
      pool,
      'artworks_rels',
      'source_photos_id',
      'source_photos',
      'artworks_rels_source_photos_id_fk',
      'CASCADE',
    )
    await createIndexIfMissing(pool, 'artworks_rels_source_photos_id_idx', 'artworks_rels', 'source_photos_id')
  } else {
    console.log('warn artworks_rels missing — create it before linking ach.sourcePhotos')
  }

  const sourceCount = await tableExists(pool, 'ach_neighborhood_sources')
    ? Number(
        (
          await pool.query(`SELECT COUNT(*)::int AS n FROM "public"."ach_neighborhood_sources"`)
        ).rows[0]?.n ?? 0,
      )
    : 0
  if (sourceCount > 0) {
    throw new Error(
      `Refusing to drop ach_neighborhood_sources: ${sourceCount} record(s) present. Re-run Step 0.`,
    )
  }

  await dropConstraintIfExists(
    pool,
    'artworks',
    'artworks_ach_neighborhood_commission_neighborhood_source_id_ach_neighborhood_sources_id_fk',
  )
  await dropColumnIfExists(pool, 'artworks', 'ach_neighborhood_commission_neighborhood_source_id')
  await dropTableIfExists(pool, 'ach_neighborhood_sources_locales')
  await dropTableIfExists(pool, 'ach_neighborhood_sources')
  await dropConstraintIfExists(
    pool,
    'payload_locked_documents_rels',
    'payload_locked_documents_rels_ach_neighborhood_sources_id_fk',
  )
  await dropColumnIfExists(pool, 'payload_locked_documents_rels', 'ach_neighborhood_sources_id')

  const destroy = (payload.db as { destroy?: () => Promise<void> } | undefined)?.destroy
  if (destroy) await destroy.call(payload.db)

  console.log('Photo archive schema migration complete.')
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
