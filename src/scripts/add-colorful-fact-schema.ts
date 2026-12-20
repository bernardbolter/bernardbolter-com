/**
 * Production-safe SQL migration for ach.location.colorfulFact.
 *
 * Localized text lives on artworks_locales. Do NOT use interactive Drizzle push
 * on Netcup.
 *
 * Usage (local via SSH tunnel, or on Netcup after pull):
 *   npx tsx src/scripts/add-colorful-fact-schema.ts
 *
 * Phase 2 wrote this script and did not run it.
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

async function columnExists(pool: PgPool, tableName: string, columnName: string): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
    [tableName, columnName],
  )
  return rows.length > 0
}

async function main() {
  console.log('Adding ach.location.colorfulFact (SQL, non-interactive)...')

  const payload = await getPayload({ config })
  const pool = getPgPool(payload)
  const table = 'artworks_locales'
  const column = 'ach_location_colorful_fact'

  if (await columnExists(pool, table, column)) {
    console.log(`ok  ${table}.${column}`)
    return
  }

  await pool.query(`ALTER TABLE "public"."${table}" ADD COLUMN "${column}" varchar`)
  console.log(`+   ${table}.${column}`)
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
