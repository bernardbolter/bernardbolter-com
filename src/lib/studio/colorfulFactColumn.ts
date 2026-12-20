import type { Payload } from 'payload'

type PgPool = {
  query: (
    text: string,
    values?: unknown[],
  ) => Promise<{ rows: Array<Record<string, unknown>> }>
}

let cached: boolean | null = null

export async function colorfulFactColumnExists(payload: Payload): Promise<boolean> {
  if (cached != null) return cached
  const pool = (payload.db as { pool?: PgPool } | undefined)?.pool
  if (!pool) {
    cached = false
    return false
  }
  const { rows } = await pool.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'artworks_locales'
       AND column_name = 'ach_location_colorful_fact'`,
  )
  cached = rows.length > 0
  return cached
}
