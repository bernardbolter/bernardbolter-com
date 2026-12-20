import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Enable Payload auth.useAPIKey on users + add `reader` role enum value.
 * Reader is for Megacities (and similar) read-only draft preview via API key.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
ALTER TYPE "public"."enum_users_roles"
  ADD VALUE IF NOT EXISTS 'reader';

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "enable_a_p_i_key" boolean DEFAULT false;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "api_key" character varying;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "api_key_index" character varying;
`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // enum value 'reader' is left in place (Postgres cannot drop enum values safely).
  await db.execute(sql`
ALTER TABLE "users" DROP COLUMN IF EXISTS "api_key_index";
ALTER TABLE "users" DROP COLUMN IF EXISTS "api_key";
ALTER TABLE "users" DROP COLUMN IF EXISTS "enable_a_p_i_key";
ALTER TABLE "users" DROP COLUMN IF EXISTS "enable_api_key";
`)
}
