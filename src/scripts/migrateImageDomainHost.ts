/**
 * Rewrite absolute media URLs from the R2 pub-*.r2.dev host to the custom
 * images.bernardbolter.com domain. Leaves object keys unchanged.
 *
 * Does NOT touch sessions.messages (raw transcript rule).
 *
 * Usage:
 *   npx tsx src/scripts/migrateImageDomainHost.ts           # dry-run
 *   npx tsx src/scripts/migrateImageDomainHost.ts --apply   # write
 */
import dotenv from 'dotenv'
import pg from 'pg'

dotenv.config({ path: '.env' })
dotenv.config({ path: '.env.local' })

const OLD_ORIGIN = 'https://pub-6a869efbfec4404396a52a3b7056bfc7.r2.dev'
const NEW_ORIGIN = 'https://images.bernardbolter.com'

/** Columns that store absolute public media/object URLs (not session transcripts). */
const TARGETS: { table: string; column: string }[] = [
  { table: 'media', column: 'url' },
  { table: 'media', column: 'sizes_thumbnail_url' },
  { table: 'artworks', column: 'ar_model_url' },
  { table: 'artworks', column: 'ar_model_glb_url' },
  { table: 'field_notes_keyframes', column: 'image_url' },
]

async function main() {
  const apply = process.argv.includes('--apply')
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured')
  }

  const client = new pg.Client({ connectionString: databaseUrl })
  await client.connect()

  try {
    console.log(`old origin: ${OLD_ORIGIN}`)
    console.log(`new origin: ${NEW_ORIGIN}`)
    console.log(`mode: ${apply ? 'APPLY' : 'dry-run'}`)
    console.log('skipping: sessions.messages (raw transcript rule)')
    console.log('')

    for (const { table, column } of TARGETS) {
      const countRes = await client.query(
        `SELECT count(*)::int AS n FROM ${table} WHERE ${column} LIKE $1`,
        [`${OLD_ORIGIN}%`],
      )
      const n = countRes.rows[0]?.n ?? 0
      console.log(`${table}.${column}: ${n} row(s) match old origin`)
    }

    if (!apply) {
      console.log('\nDry-run only. Re-run with --apply to write.')
      return
    }

    await client.query('BEGIN')
    let total = 0
    for (const { table, column } of TARGETS) {
      const res = await client.query(
        `UPDATE ${table}
         SET ${column} = replace(${column}, $1, $2)
         WHERE ${column} LIKE $3`,
        [OLD_ORIGIN, NEW_ORIGIN, `${OLD_ORIGIN}%`],
      )
      const updated = res.rowCount ?? 0
      total += updated
      console.log(`updated ${table}.${column}: ${updated}`)
    }
    await client.query('COMMIT')
    console.log(`\nDone. ${total} cell(s) rewritten.`)
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined)
    throw error
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
