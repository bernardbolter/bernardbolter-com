/**
 * Production-safe SQL migration for the Studio Protocol tab:
 * - collection protocol-versions
 * - collection protocol-notes
 * - first live 1.2.0 row, text taken from the 1.2.0 fixture with {version} placeholders
 *
 * All schema changes run on one client inside a single transaction.
 * Do NOT use interactive Drizzle push on Netcup.
 * Do not run this on production until the live go.
 *
 * Usage:
 *   npx tsx src/scripts/add-studio-protocol-schema.ts
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'

import dotenv from 'dotenv'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

import { getPayload } from 'payload'
import config from '@/payload.config'
import { normalizeProtocolText, templateFromFilledProtocol } from '@/lib/artOfficial/protocol/fillProtocolVersion'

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

async function applySchema(client: PgClient): Promise<void> {
  await createEnumIfMissing(client, 'enum_protocol_versions_status', ['draft', 'live', 'old'])
  await createEnumIfMissing(client, 'enum_protocol_notes_status', ['open', 'used', 'dropped'])

  if (!(await tableExists(client, 'protocol_versions'))) {
    await client.query(`
      CREATE TABLE "public"."protocol_versions" (
        "id" serial PRIMARY KEY NOT NULL,
        "version" varchar NOT NULL,
        "text" varchar NOT NULL,
        "status" "public"."enum_protocol_versions_status" DEFAULT 'draft' NOT NULL,
        "change_note" varchar,
        "published_at" timestamp(3) with time zone,
        "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
      )
    `)
    console.log('+   protocol_versions')
  } else {
    console.log('ok  protocol_versions')
  }
  await createIndexIfMissing(client, 'protocol_versions_version_idx', 'protocol_versions', 'version', true)
  await createIndexIfMissing(client, 'protocol_versions_updated_at_idx', 'protocol_versions', 'updated_at')
  await createIndexIfMissing(client, 'protocol_versions_created_at_idx', 'protocol_versions', 'created_at')
  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS "protocol_versions_one_live_idx"
    ON "public"."protocol_versions" ("status")
    WHERE "status" = 'live'
  `)
  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS "protocol_versions_one_draft_idx"
    ON "public"."protocol_versions" ("status")
    WHERE "status" = 'draft'
  `)
  await ensureLockedDocsRelColumn(client, 'protocol_versions_id', 'protocol_versions')

  if (!(await tableExists(client, 'protocol_notes'))) {
    await client.query(`
      CREATE TABLE "public"."protocol_notes" (
        "id" serial PRIMARY KEY NOT NULL,
        "note" varchar NOT NULL,
        "date" timestamp(3) with time zone NOT NULL,
        "artwork_id" integer,
        "status" "public"."enum_protocol_notes_status" DEFAULT 'open' NOT NULL,
        "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
      )
    `)
    console.log('+   protocol_notes')
  } else {
    console.log('ok  protocol_notes')
  }
  await addFkIfMissing(
    client,
    'protocol_notes',
    'artwork_id',
    'artworks',
    'protocol_notes_artwork_id_artworks_id_fk',
    'SET NULL',
  )
  await createIndexIfMissing(client, 'protocol_notes_artwork_idx', 'protocol_notes', 'artwork_id')
  await createIndexIfMissing(client, 'protocol_notes_updated_at_idx', 'protocol_notes', 'updated_at')
  await createIndexIfMissing(client, 'protocol_notes_created_at_idx', 'protocol_notes', 'created_at')
  await ensureLockedDocsRelColumn(client, 'protocol_notes_id', 'protocol_notes')

  const filled = readFileSync(
    path.join(process.cwd(), 'tests/fixtures/protocol-1.2.0-filled.txt'),
    'utf8',
  )
  const template = templateFromFilledProtocol(normalizeProtocolText(filled), '1.2.0')
  const existing = await client.query(
    `SELECT id, version, status FROM "public"."protocol_versions" WHERE "status" = 'live' LIMIT 1`,
  )
  if (existing.rows.length === 0) {
    await client.query(
      `INSERT INTO "public"."protocol_versions"
        ("version", "text", "status", "change_note", "published_at", "updated_at", "created_at")
       VALUES ($1, $2, 'live', $3, now(), now(), now())`,
      [
        '1.2.0',
        template,
        'First live version, moved word for word from the code.',
      ],
    )
    console.log('+   live protocol 1.2.0')
  } else {
    console.log(`ok  live protocol ${String(existing.rows[0]?.version ?? '')}`)
  }
}

async function main() {
  console.log('Adding Studio Protocol schema (SQL, non-interactive)...')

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
    if (process.env.STUDIO_PROTOCOL_FAIL_NEAR_END === '1') {
      throw new Error('Forced error near the end of the Studio Protocol schema script.')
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
  console.log('Studio Protocol schema migration complete.')
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  console.log('ROLLED BACK')
  process.exit(1)
})
