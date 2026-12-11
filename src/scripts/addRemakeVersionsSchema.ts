/**
 * Production-safe SQL migration for artworks.remakeVersions[] .
 *
 * Payload `dbName` on arrays is the *full* table name (not artworks_*-prefixed):
 *   remakeVersions → rmk_vers
 *   ownershipHistory → rmk_own
 *
 * Do NOT use interactive Drizzle push — enum create-vs-rename prompts hang.
 *
 * Usage: npx tsx src/scripts/addRemakeVersionsSchema.ts
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env' })
dotenv.config({ path: '.env.local' })

import { getPayload } from 'payload'
import config from '@/payload.config'

type PgPool = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>
}

const VERSIONS = 'rmk_vers'
const OWNERSHIP = 'rmk_own'
const LOC_ENUM = 'enum_rmk_vers_current_location_category'
const EVENT_ENUM = 'enum_rmk_own_event_type'

const LOC_VALUES = [
  'artists-studio',
  'private-collection',
  'institution',
  'on-loan',
  'unknown',
] as const

const EVENT_VALUES = ['acquisition', 'transfer', 'consignment'] as const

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

async function enumExists(pool: PgPool, enumName: string): Promise<boolean> {
  const { rows } = await pool.query(`SELECT 1 FROM pg_type WHERE typname = $1`, [enumName])
  return rows.length > 0
}

async function indexExists(pool: PgPool, indexName: string): Promise<boolean> {
  const { rows } = await pool.query(`SELECT 1 FROM pg_class WHERE relname = $1`, [indexName])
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

async function createIndexIfMissing(pool: PgPool, indexName: string, sql: string): Promise<void> {
  if (await indexExists(pool, indexName)) {
    console.log(`ok  index ${indexName}`)
    return
  }
  await pool.query(sql)
  console.log(`+   index ${indexName}`)
}

async function ensureVersionsTable(pool: PgPool): Promise<void> {
  if (await tableExists(pool, VERSIONS)) {
    console.log(`ok  table ${VERSIONS}`)
    return
  }

  await pool.query(`
    CREATE TABLE "public"."${VERSIONS}" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" character varying NOT NULL,
      "local_id" character varying,
      "year_completed" numeric,
      "catalogue_number" character varying,
      "image_id" integer,
      "medium" character varying,
      "width_whole" numeric,
      "width_fraction" character varying,
      "height_whole" numeric,
      "height_fraction" character varying,
      "current_location_category" "public"."${LOC_ENUM}",
      "current_location_location_detail" character varying,
      "notes" character varying,
      CONSTRAINT "${VERSIONS}_pkey" PRIMARY KEY ("id"),
      CONSTRAINT "${VERSIONS}_parent_id_fk"
        FOREIGN KEY ("_parent_id")
        REFERENCES "public"."artworks"("id")
        ON DELETE CASCADE
        ON UPDATE NO ACTION,
      CONSTRAINT "${VERSIONS}_image_id_media_id_fk"
        FOREIGN KEY ("image_id")
        REFERENCES "public"."media"("id")
        ON DELETE SET NULL
        ON UPDATE NO ACTION
    )
  `)
  console.log(`+   table ${VERSIONS}`)
}

async function ensureOwnershipTable(pool: PgPool): Promise<void> {
  if (await tableExists(pool, OWNERSHIP)) {
    console.log(`ok  table ${OWNERSHIP}`)
    return
  }

  await pool.query(`
    CREATE TABLE "public"."${OWNERSHIP}" (
      "_order" integer NOT NULL,
      "_parent_id" character varying NOT NULL,
      "id" character varying NOT NULL,
      "event_type" "public"."${EVENT_ENUM}" DEFAULT 'acquisition',
      "actor_id" integer,
      "owner_private" character varying,
      "display_name" character varying DEFAULT 'Private collection',
      "collector_visible" boolean DEFAULT false,
      "date_acquired" character varying,
      "date_relinquished" character varying,
      "place_city" character varying,
      "place_country" character varying,
      "notes" character varying,
      "sale_sale_date" timestamp with time zone,
      "sale_sale_price" numeric,
      "sale_sale_currency" character varying DEFAULT 'EUR',
      "sale_buyer_private" character varying,
      "sale_channel" character varying,
      "sale_notes" character varying,
      CONSTRAINT "${OWNERSHIP}_pkey" PRIMARY KEY ("id"),
      CONSTRAINT "${OWNERSHIP}_parent_id_fk"
        FOREIGN KEY ("_parent_id")
        REFERENCES "public"."${VERSIONS}"("id")
        ON DELETE CASCADE
        ON UPDATE NO ACTION,
      CONSTRAINT "${OWNERSHIP}_actor_id_people_id_fk"
        FOREIGN KEY ("actor_id")
        REFERENCES "public"."people"("id")
        ON DELETE SET NULL
        ON UPDATE NO ACTION
    )
  `)
  console.log(`+   table ${OWNERSHIP}`)
}

async function main() {
  const payload = await getPayload({ config })
  const pool = getPgPool(payload)

  console.log('Adding remakeVersions schema (rmk_vers / rmk_own)…')

  await createEnumIfMissing(pool, LOC_ENUM, LOC_VALUES)
  await createEnumIfMissing(pool, EVENT_ENUM, EVENT_VALUES)
  await ensureVersionsTable(pool)
  await ensureOwnershipTable(pool)

  await createIndexIfMissing(
    pool,
    `${VERSIONS}_order_idx`,
    `CREATE INDEX "${VERSIONS}_order_idx" ON "public"."${VERSIONS}" USING btree ("_order")`,
  )
  await createIndexIfMissing(
    pool,
    `${VERSIONS}_parent_id_idx`,
    `CREATE INDEX "${VERSIONS}_parent_id_idx" ON "public"."${VERSIONS}" USING btree ("_parent_id")`,
  )
  await createIndexIfMissing(
    pool,
    `${VERSIONS}_image_id_idx`,
    `CREATE INDEX "${VERSIONS}_image_id_idx" ON "public"."${VERSIONS}" USING btree ("image_id")`,
  )

  await createIndexIfMissing(
    pool,
    `${OWNERSHIP}_order_idx`,
    `CREATE INDEX "${OWNERSHIP}_order_idx" ON "public"."${OWNERSHIP}" USING btree ("_order")`,
  )
  await createIndexIfMissing(
    pool,
    `${OWNERSHIP}_parent_id_idx`,
    `CREATE INDEX "${OWNERSHIP}_parent_id_idx" ON "public"."${OWNERSHIP}" USING btree ("_parent_id")`,
  )
  await createIndexIfMissing(
    pool,
    `${OWNERSHIP}_actor_id_idx`,
    `CREATE INDEX "${OWNERSHIP}_actor_id_idx" ON "public"."${OWNERSHIP}" USING btree ("actor_id")`,
  )

  const sample = await payload.find({
    collection: 'artworks',
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const doc = sample.docs[0] as { remakeVersions?: unknown; slug?: string } | undefined
  const hasKey = Boolean(doc && Object.prototype.hasOwnProperty.call(doc, 'remakeVersions'))
  console.log(
    hasKey
      ? `verify ok — remakeVersions present on ${doc?.slug ?? 'sample'} (${JSON.stringify(doc?.remakeVersions)})`
      : 'verify FAIL — remakeVersions key absent on sample artwork',
  )

  process.exit(hasKey ? 0 : 1)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
