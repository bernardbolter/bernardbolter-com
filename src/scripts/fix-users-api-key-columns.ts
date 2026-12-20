/**
 * Rename users API-key columns to the names Payload's Drizzle schema expects.
 *
 * Production received enable_api_key from
 * 20261215_140600_users_api_key_and_reader_role. Payload selects
 * enable_a_p_i_key (to-snake-case of enableAPIKey). api_key and api_key_index
 * already match.
 *
 * Connects with pg directly so it can run before Payload can read users.
 * Idempotent: skips a rename when the Payload name is already present.
 * Runs in a transaction. Does not print connection strings.
 *
 * Usage:
 *   npx tsx src/scripts/fix-users-api-key-columns.ts
 */
import dotenv from 'dotenv'
import { Client } from 'pg'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

const RENAMES = [
  { from: 'enable_api_key', to: 'enable_a_p_i_key' },
  { from: 'api_key', to: 'api_key' },
  { from: 'api_key_index', to: 'api_key_index' },
] as const

async function columnExists(client: Client, columnName: string): Promise<boolean> {
  const { rows } = await client.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'users' AND column_name = $1`,
    [columnName],
  )
  return rows.length > 0
}

async function indexesDependingOnColumn(
  client: Client,
  columnName: string,
): Promise<Array<{ indexname: string; indexdef: string }>> {
  const { rows } = await client.query(
    `SELECT i.relname AS indexname, pg_get_indexdef(ix.indexrelid) AS indexdef
     FROM pg_index ix
     JOIN pg_class t ON t.oid = ix.indrelid
     JOIN pg_class i ON i.oid = ix.indexrelid
     JOIN pg_namespace n ON n.oid = t.relnamespace
     JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY (ix.indkey)
     WHERE n.nspname = 'public'
       AND t.relname = 'users'
       AND a.attname = $1
     ORDER BY i.relname`,
    [columnName],
  )
  return rows.map((row) => ({
    indexname: String(row.indexname),
    indexdef: String(row.indexdef),
  }))
}

async function main() {
  console.log('Fixing users API-key column names...')

  const url = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL
  if (!url) {
    throw new Error('DATABASE_URL is not set')
  }

  const client = new Client({ connectionString: url })
  await client.connect()

  try {
    await client.query('BEGIN')

    for (const rename of RENAMES) {
      const hasFrom = await columnExists(client, rename.from)
      const hasTo = await columnExists(client, rename.to)
      const currentName = hasFrom ? rename.from : rename.to

      const dependent = hasFrom || hasTo ? await indexesDependingOnColumn(client, currentName) : []
      if (dependent.length === 0) {
        console.log(`ok  no indexes depend on users.${currentName}`)
      } else {
        for (const index of dependent) {
          console.log(`ok  index ${index.indexname} depends on users.${currentName}`)
        }
      }

      if (rename.from === rename.to) {
        if (!hasTo) {
          throw new Error(`users.${rename.to} is missing`)
        }
        console.log(`ok  users.${rename.to}`)
        continue
      }

      if (hasTo && !hasFrom) {
        console.log(`ok  users.${rename.to} already named for Payload`)
        continue
      }

      if (hasFrom && hasTo) {
        throw new Error(
          `both users.${rename.from} and users.${rename.to} exist; refusing to rename`,
        )
      }

      if (!hasFrom && !hasTo) {
        throw new Error(`neither users.${rename.from} nor users.${rename.to} exists`)
      }

      await client.query(
        `ALTER TABLE "public"."users" RENAME COLUMN "${rename.from}" TO "${rename.to}"`,
      )
      console.log(`+   renamed users.${rename.from} -> users.${rename.to}`)

      for (const index of dependent) {
        if (!index.indexname.includes(rename.from)) continue
        const nextName = index.indexname.replaceAll(rename.from, rename.to)
        if (nextName === index.indexname) continue
        await client.query(`ALTER INDEX "public"."${index.indexname}" RENAME TO "${nextName}"`)
        console.log(`+   renamed index ${index.indexname} -> ${nextName}`)
      }
    }

    for (const expected of ['enable_a_p_i_key', 'api_key', 'api_key_index']) {
      if (!(await columnExists(client, expected))) {
        throw new Error(`users.${expected} is missing after the fix`)
      }
    }
    if (await columnExists(client, 'enable_api_key')) {
      throw new Error('users.enable_api_key is still present after the fix')
    }

    await client.query('COMMIT')
    console.log('users API-key columns match Payload.')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    await client.end()
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
