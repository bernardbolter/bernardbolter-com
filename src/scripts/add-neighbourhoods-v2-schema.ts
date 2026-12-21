/**
 * Production-safe SQL migration for neighbourhoods v2 (Phase 2c):
 * - city select → relationship to neighbourhoods with level = city
 * - per-city slug uniqueness
 * - city fields, source fields, aliases, releaseState, hidden
 * - source-photos.neighbourhoodOverride
 *
 * Non-destructive: adds city_id and copies data. Old city enum columns stay.
 * neighbourhoods.city DROP NOT NULL so new city records can be inserted while
 * the old enum remains. Unique global slug index is replaced with a non-unique
 * slug index because live unique:true only covers Berlin writes until deploy,
 * and import needs the same slug in more than one city.
 *
 * Do NOT use interactive Drizzle push on Netcup.
 * Do not run this on production until the live go.
 *
 * Usage:
 *   npx tsx src/scripts/add-neighbourhoods-v2-schema.ts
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

const CITY_DEFAULTS: Record<
  string,
  { name: string; primaryLevel: 'district' | 'neighbourhood'; lat: number; lng: number; zoom: number; attribution: string }
> = {
  berlin: {
    name: 'Berlin',
    primaryLevel: 'neighbourhood',
    lat: 52.517,
    lng: 13.3888,
    zoom: 11,
    attribution: 'ALKIS, Berlin Open Data, dl-de/zero-2.0',
  },
  'san-francisco': {
    name: 'San Francisco',
    primaryLevel: 'neighbourhood',
    lat: 37.7749,
    lng: -122.4194,
    zoom: 12,
    attribution: 'DataSF, City and County of San Francisco',
  },
  amsterdam: {
    name: 'Amsterdam',
    primaryLevel: 'neighbourhood',
    lat: 52.3676,
    lng: 4.9041,
    zoom: 12,
    attribution: 'CBS, Kadaster',
  },
  rotterdam: {
    name: 'Rotterdam',
    primaryLevel: 'neighbourhood',
    lat: 51.9225,
    lng: 4.4792,
    zoom: 12,
    attribution: 'CBS, Kadaster',
  },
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

async function indexExists(pool: PgPool, indexName: string): Promise<boolean> {
  const { rows } = await pool.query(`SELECT 1 FROM pg_indexes WHERE indexname = $1`, [indexName])
  return rows.length > 0
}

async function createEnumIfMissing(pool: PgPool, enumName: string, values: readonly string[]) {
  if (await enumExists(pool, enumName)) {
    console.log(`ok  enum ${enumName}`)
    return
  }
  const labels = values.map((value) => `'${value}'`).join(', ')
  await pool.query(`CREATE TYPE "public"."${enumName}" AS ENUM(${labels})`)
  console.log(`+   enum ${enumName}`)
}

async function ensureColumn(pool: PgPool, table: string, column: string, ddl: string) {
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
  constraintName: string,
) {
  if (await constraintExists(pool, constraintName)) {
    console.log(`ok  FK ${constraintName}`)
    return
  }
  await pool.query(`
    ALTER TABLE "public"."${tableName}"
    ADD CONSTRAINT "${constraintName}"
    FOREIGN KEY ("${columnName}")
    REFERENCES "public"."neighbourhoods"("id")
    ON DELETE SET NULL
    ON UPDATE NO ACTION
  `)
  console.log(`+   FK ${constraintName}`)
}

async function createIndexIfMissing(pool: PgPool, indexName: string, sql: string) {
  if (await indexExists(pool, indexName)) {
    console.log(`ok  index ${indexName}`)
    return
  }
  await pool.query(sql)
  console.log(`+   index ${indexName}`)
}

async function ensureCityRecord(pool: PgPool, slug: string): Promise<number> {
  const existing = await pool.query(
    `SELECT id FROM neighbourhoods WHERE slug = $1 AND level = 'city' LIMIT 1`,
    [slug],
  )
  if (existing.rows[0]?.id) return Number(existing.rows[0].id)

  const defaults = CITY_DEFAULTS[slug] ?? {
    name: slug,
    primaryLevel: 'neighbourhood' as const,
    lat: 0,
    lng: 0,
    zoom: 12,
    attribution: '',
  }
  const inserted = await pool.query(
    `INSERT INTO neighbourhoods (published, slug, level, release_state, primary_level, centre_lat, centre_lng, default_zoom, attribution, created_at, updated_at)
     VALUES (false, $1, 'city', 'researching', $2, $3, $4, $5, $6, NOW(), NOW())
     RETURNING id`,
    [slug, defaults.primaryLevel, defaults.lat, defaults.lng, defaults.zoom, defaults.attribution],
  )
  const id = Number(inserted.rows[0]?.id)
  await pool.query(
    `INSERT INTO neighbourhoods_locales (name, _locale, _parent_id)
     SELECT $1, 'en', $2
     WHERE NOT EXISTS (
       SELECT 1 FROM neighbourhoods_locales WHERE _parent_id = $2 AND _locale = 'en'
     )`,
    [defaults.name, id],
  )
  console.log(`+   city record ${slug} id=${id}`)
  return id
}

async function main() {
  console.log('Adding neighbourhoods v2 schema (SQL, non-interactive)...')
  const payload = await getPayload({ config })
  const pool = getPgPool(payload)

  await createEnumIfMissing(pool, 'enum_neighbourhoods_primary_level', ['district', 'neighbourhood'])
  await createEnumIfMissing(pool, 'enum_neighbourhoods_release_state', [
    'researching',
    'ready',
    'released',
  ])

  await ensureColumn(pool, 'neighbourhoods', 'release_state', `"release_state" "enum_neighbourhoods_release_state" DEFAULT 'researching'`)
  await ensureColumn(pool, 'neighbourhoods', 'primary_level', `"primary_level" "enum_neighbourhoods_primary_level"`)
  await ensureColumn(pool, 'neighbourhoods', 'centre_lat', `"centre_lat" numeric`)
  await ensureColumn(pool, 'neighbourhoods', 'centre_lng', `"centre_lng" numeric`)
  await ensureColumn(pool, 'neighbourhoods', 'default_zoom', `"default_zoom" numeric`)
  await ensureColumn(pool, 'neighbourhoods', 'external_id', `"external_id" varchar`)
  await ensureColumn(pool, 'neighbourhoods', 'source_name', `"source_name" varchar`)
  await ensureColumn(pool, 'neighbourhoods', 'source_url', `"source_url" varchar`)
  await ensureColumn(pool, 'neighbourhoods', 'licence', `"licence" varchar`)
  await ensureColumn(pool, 'neighbourhoods', 'attribution', `"attribution" varchar`)
  await ensureColumn(pool, 'neighbourhoods', 'imported_at', `"imported_at" timestamp(3) with time zone`)
  await ensureColumn(pool, 'source_photos', 'neighbourhood_override', `"neighbourhood_override" boolean DEFAULT false`)
  await ensureColumn(pool, 'neighbourhoods', 'hidden', `"hidden" boolean DEFAULT false`)

  if (!(await tableExists(pool, 'neighbourhoods_aliases'))) {
    await pool.query(`
      CREATE TABLE "public"."neighbourhoods_aliases" (
        "_order" integer NOT NULL,
        "_parent_id" integer NOT NULL,
        "id" varchar PRIMARY KEY NOT NULL,
        "alias" varchar
      )
    `)
    await pool.query(`
      ALTER TABLE "public"."neighbourhoods_aliases"
      ADD CONSTRAINT "neighbourhoods_aliases_parent_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "public"."neighbourhoods"("id")
      ON DELETE CASCADE
    `)
    await pool.query(
      `CREATE INDEX "neighbourhoods_aliases_order_idx" ON "public"."neighbourhoods_aliases" USING btree ("_order")`,
    )
    await pool.query(
      `CREATE INDEX "neighbourhoods_aliases_parent_id_idx" ON "public"."neighbourhoods_aliases" USING btree ("_parent_id")`,
    )
    console.log('+   table neighbourhoods_aliases')
  } else {
    console.log('ok  table neighbourhoods_aliases')
  }

  const citySlugs = new Set<string>(['berlin'])
  if (await columnExists(pool, 'neighbourhoods', 'city')) {
    const { rows } = await pool.query(
      `SELECT DISTINCT city::text AS city FROM neighbourhoods WHERE city IS NOT NULL`,
    )
    for (const row of rows) if (row.city) citySlugs.add(String(row.city))
  }
  if (await columnExists(pool, 'source_photos', 'city')) {
    const { rows } = await pool.query(
      `SELECT DISTINCT city::text AS city FROM source_photos WHERE city IS NOT NULL`,
    )
    for (const row of rows) if (row.city) citySlugs.add(String(row.city))
  }

  const cityIds = new Map<string, number>()
  for (const slug of citySlugs) {
    cityIds.set(slug, await ensureCityRecord(pool, slug))
  }

  await ensureColumn(pool, 'neighbourhoods', 'city_id', `"city_id" integer`)
  await ensureColumn(pool, 'source_photos', 'city_id', `"city_id" integer`)
  await addFkIfMissing(pool, 'neighbourhoods', 'city_id', 'neighbourhoods_city_id_neighbourhoods_id_fk')
  await addFkIfMissing(pool, 'source_photos', 'city_id', 'source_photos_city_id_neighbourhoods_id_fk')

  if (await columnExists(pool, 'neighbourhoods', 'city')) {
    for (const [slug, id] of cityIds) {
      await pool.query(`UPDATE neighbourhoods SET city_id = $1 WHERE city::text = $2 AND city_id IS NULL`, [
        id,
        slug,
      ])
    }
    console.log('+   migrated neighbourhoods.city → city_id')
  }
  if (await columnExists(pool, 'source_photos', 'city')) {
    for (const [slug, id] of cityIds) {
      await pool.query(`UPDATE source_photos SET city_id = $1 WHERE city::text = $2 AND city_id IS NULL`, [
        id,
        slug,
      ])
    }
    console.log('+   migrated source_photos.city → city_id')
  }

  for (const id of cityIds.values()) {
    await pool.query(`UPDATE neighbourhoods SET city_id = $1 WHERE id = $1 AND (city_id IS NULL OR city_id <> $1)`, [
      id,
    ])
    const defaults = [...cityIds.entries()].find(([, cityId]) => cityId === id)?.[0]
    const meta = defaults ? CITY_DEFAULTS[defaults] : null
    if (meta) {
      await pool.query(
        `UPDATE neighbourhoods
         SET primary_level = COALESCE(primary_level, $2),
             centre_lat = COALESCE(centre_lat, $3),
             centre_lng = COALESCE(centre_lng, $4),
             default_zoom = COALESCE(default_zoom, $5),
             attribution = COALESCE(attribution, $6)
         WHERE id = $1`,
        [id, meta.primaryLevel, meta.lat, meta.lng, meta.zoom, meta.attribution],
      )
    }
  }

  await pool.query(`UPDATE neighbourhoods SET release_state = 'researching' WHERE release_state IS NULL`)
  await pool.query(
    `UPDATE source_photos SET neighbourhood_override = false WHERE neighbourhood_override IS NULL`,
  )
  await pool.query(`UPDATE neighbourhoods SET hidden = false WHERE hidden IS NULL`)

  if (await columnExists(pool, 'neighbourhoods', 'city')) {
    await pool.query(`ALTER TABLE "public"."neighbourhoods" ALTER COLUMN "city" DROP NOT NULL`)
    console.log('+   neighbourhoods.city DROP NOT NULL (column kept)')
  }

  const slugIndex = await pool.query(
    `SELECT indexdef FROM pg_indexes WHERE indexname = 'neighbourhoods_slug_idx'`,
  )
  const slugIndexDef = String(slugIndex.rows[0]?.indexdef ?? '')
  if (slugIndexDef.toUpperCase().includes('UNIQUE')) {
    await pool.query(`DROP INDEX IF EXISTS "public"."neighbourhoods_slug_idx"`)
    console.log('+   dropped unique index neighbourhoods_slug_idx')
  }
  await createIndexIfMissing(
    pool,
    'neighbourhoods_slug_idx',
    `CREATE INDEX "neighbourhoods_slug_idx" ON "public"."neighbourhoods" USING btree ("slug")`,
  )
  await createIndexIfMissing(
    pool,
    'neighbourhoods_city_slug_idx',
    `CREATE UNIQUE INDEX "neighbourhoods_city_slug_idx" ON "public"."neighbourhoods" USING btree ("city_id", "slug")`,
  )
  await createIndexIfMissing(
    pool,
    'neighbourhoods_city_idx',
    `CREATE INDEX IF NOT EXISTS "neighbourhoods_city_idx" ON "public"."neighbourhoods" USING btree ("city_id")`,
  )
  await createIndexIfMissing(
    pool,
    'source_photos_city_idx',
    `CREATE INDEX IF NOT EXISTS "source_photos_city_idx" ON "public"."source_photos" USING btree ("city_id")`,
  )
  await createIndexIfMissing(
    pool,
    'neighbourhoods_external_id_idx',
    `CREATE INDEX IF NOT EXISTS "neighbourhoods_external_id_idx" ON "public"."neighbourhoods" USING btree ("external_id")`,
  )

  if (await columnExists(pool, 'neighbourhoods', 'city')) {
    console.log('ok  kept neighbourhoods.city enum column')
  }
  if (await columnExists(pool, 'source_photos', 'city')) {
    console.log('ok  kept source_photos.city enum column')
  }

  console.log('Neighbourhoods v2 schema is in place.')
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
