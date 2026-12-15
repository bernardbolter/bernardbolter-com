import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Megacities schema additions + series edition tier model updates.
 * Also applies Megacities series tier data + artwork consistency fixes.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
-- ── Series.editionTiers: editionType + nullable editionSize ──────────────
DO $$ BEGIN
  CREATE TYPE "public"."enum_series_edition_tiers_edition_type" AS ENUM('limited', 'open');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "series_edition_tiers"
  ADD COLUMN IF NOT EXISTS "edition_type" "enum_series_edition_tiers_edition_type" DEFAULT 'limited';

UPDATE "series_edition_tiers"
  SET "edition_type" = 'limited'
  WHERE "edition_type" IS NULL;

ALTER TABLE "series_edition_tiers"
  ALTER COLUMN "edition_type" SET DEFAULT 'limited';

ALTER TABLE "series_edition_tiers"
  ALTER COLUMN "edition_type" SET NOT NULL;

ALTER TABLE "series_edition_tiers"
  ALTER COLUMN "edition_size" DROP NOT NULL;

-- ── completionStatus: first_edition ─────────────────────────────────────
ALTER TYPE "public"."enum_artworks_megacities_series_completion_status"
  ADD VALUE IF NOT EXISTS 'first_edition';

-- ── Megacities identity / geo / print / importReview columns ────────────
DO $$ BEGIN
  CREATE TYPE "public"."enum_artworks_megacities_geo_geo_type" AS ENUM('country', 'group');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "artworks"
  ADD COLUMN IF NOT EXISTS "megacities_identity_native_title" character varying;
ALTER TABLE "artworks"
  ADD COLUMN IF NOT EXISTS "megacities_identity_native_title_lang" character varying;
ALTER TABLE "artworks"
  ADD COLUMN IF NOT EXISTS "megacities_geo_geo_type" "enum_artworks_megacities_geo_geo_type";
ALTER TABLE "artworks"
  ADD COLUMN IF NOT EXISTS "megacities_geo_globe_layer" numeric;
ALTER TABLE "artworks"
  ADD COLUMN IF NOT EXISTS "megacities_print_first_run_count" numeric;
ALTER TABLE "artworks"
  ADD COLUMN IF NOT EXISTS "megacities_import_review_needs_review" boolean DEFAULT false;
ALTER TABLE "artworks"
  ADD COLUMN IF NOT EXISTS "megacities_import_review_notes" character varying;

ALTER TABLE "artworks_locales"
  ADD COLUMN IF NOT EXISTS "megacities_identity_translated_titles" character varying;

ALTER TABLE "artworks_megacities_composition_locations"
  ADD COLUMN IF NOT EXISTS "native_name" character varying;

CREATE TABLE IF NOT EXISTS "artworks_megacities_geo_iso_codes" (
  "_order" integer NOT NULL,
  "_parent_id" integer NOT NULL,
  "id" character varying NOT NULL,
  "code" character varying NOT NULL,
  CONSTRAINT "artworks_megacities_geo_iso_codes_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "artworks_megacities_geo_iso_codes"
    ADD CONSTRAINT "artworks_megacities_geo_iso_codes_parent_id_fk"
    FOREIGN KEY ("_parent_id") REFERENCES "public"."artworks"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE INDEX IF NOT EXISTS "artworks_megacities_geo_iso_codes_order_idx"
  ON "artworks_megacities_geo_iso_codes" USING btree ("_order");
CREATE INDEX IF NOT EXISTS "artworks_megacities_geo_iso_codes_parent_id_idx"
  ON "artworks_megacities_geo_iso_codes" USING btree ("_parent_id");

-- ── Data: Megacities series edition tiers ───────────────────────────────
UPDATE "series_edition_tiers" AS t
SET
  "edition_type" = 'limited',
  "edition_size" = 3,
  "ap_count" = 1,
  "is_original_tier" = true,
  "dimension_unit" = 'cm',
  "width_whole" = 150,
  "height_whole" = 200,
  "width_cm" = 150,
  "height_cm" = 200,
  "substrate" = 'aluminum-mount',
  "print_technique" = 'digital-c-print',
  "notes" = 'Signed and numbered.'
FROM "series" AS s
WHERE t."_parent_id" = s."id"
  AND s."slug" = 'megacities'
  AND t."tier_key" = 'full-size';

UPDATE "series_edition_tiers" AS t
SET
  "edition_type" = 'limited',
  "edition_size" = 10,
  "ap_count" = 1,
  "is_original_tier" = false,
  "dimension_unit" = 'cm',
  "width_whole" = 84.1,
  "height_whole" = 118.9,
  "width_cm" = 84.1,
  "height_cm" = 118.9,
  "substrate" = 'paper',
  "print_technique" = 'giclee',
  "notes" = 'Signed and numbered; certificate of authenticity.'
FROM "series" AS s
WHERE t."_parent_id" = s."id"
  AND s."slug" = 'megacities'
  AND t."tier_key" = 'a0';

UPDATE "series_edition_tiers" AS t
SET
  "edition_type" = 'open',
  "edition_size" = NULL,
  "ap_count" = 0,
  "is_original_tier" = false,
  "dimension_unit" = 'cm',
  "width_whole" = 59.4,
  "height_whole" = 84.1,
  "width_cm" = 59.4,
  "height_cm" = 84.1,
  "substrate" = 'paper',
  "print_technique" = 'giclee',
  "notes" = 'Signed, running number, no total.'
FROM "series" AS s
WHERE t."_parent_id" = s."id"
  AND s."slug" = 'megacities'
  AND t."tier_key" = 'a1';

-- ── Data: artwork consistency ───────────────────────────────────────────
UPDATE "artworks_megacities_print_editions" AS e
SET "is_original_tier" = true
FROM "artworks" AS a
WHERE e."_parent_id" = a."id"
  AND a."series_slug" = 'megacities'
  AND e."series_tier_key" = 'full-size';

UPDATE "artworks_megacities_print_editions" AS e
SET "is_original_tier" = false
FROM "artworks" AS a
WHERE e."_parent_id" = a."id"
  AND a."series_slug" = 'megacities'
  AND e."series_tier_key" IS DISTINCT FROM 'full-size';

UPDATE "artworks" AS a
SET
  "megacities_print_print_available" = EXISTS (
    SELECT 1
    FROM "artworks_megacities_print_editions" AS e
    WHERE e."_parent_id" = a."id"
      AND COALESCE(e."available", true) = true
  ),
  "has_editions" = CASE
    WHEN EXISTS (
      SELECT 1 FROM "artworks_megacities_print_editions" AS e WHERE e."_parent_id" = a."id"
    ) THEN 'limited'
    ELSE 'none'
  END
WHERE a."series_slug" = 'megacities';

UPDATE "artworks"
SET "megacities_series_series_type" = 'composite_country'
WHERE "slug" = 'turkiye-sehri'
  AND "series_slug" = 'megacities'
  AND "megacities_series_series_type" IS NULL;
`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
-- Revert Megacities a0/a1 tier sizes to prior values (best-effort)
UPDATE "series_edition_tiers" AS t
SET
  "edition_type" = 'limited',
  "edition_size" = 100,
  "ap_count" = 0,
  "print_technique" = 'digital-c-print',
  "notes" = NULL,
  "width_whole" = 84.1,
  "height_whole" = 118.9,
  "width_cm" = NULL,
  "height_cm" = NULL
FROM "series" AS s
WHERE t."_parent_id" = s."id"
  AND s."slug" = 'megacities'
  AND t."tier_key" = 'a0';

UPDATE "series_edition_tiers" AS t
SET
  "edition_type" = 'limited',
  "edition_size" = 500,
  "ap_count" = 0,
  "print_technique" = 'digital-c-print',
  "notes" = NULL,
  "width_whole" = 59.4,
  "height_whole" = 84.1,
  "width_cm" = NULL,
  "height_cm" = NULL
FROM "series" AS s
WHERE t."_parent_id" = s."id"
  AND s."slug" = 'megacities'
  AND t."tier_key" = 'a1';

UPDATE "series_edition_tiers" AS t
SET
  "width_whole" = 140,
  "height_whole" = 200,
  "width_cm" = NULL,
  "height_cm" = NULL,
  "notes" = NULL
FROM "series" AS s
WHERE t."_parent_id" = s."id"
  AND s."slug" = 'megacities'
  AND t."tier_key" = 'full-size';

DROP TABLE IF EXISTS "artworks_megacities_geo_iso_codes";

ALTER TABLE "artworks_megacities_composition_locations" DROP COLUMN IF EXISTS "native_name";
ALTER TABLE "artworks_locales" DROP COLUMN IF EXISTS "megacities_identity_translated_titles";
ALTER TABLE "artworks" DROP COLUMN IF EXISTS "megacities_identity_native_title";
ALTER TABLE "artworks" DROP COLUMN IF EXISTS "megacities_identity_native_title_lang";
ALTER TABLE "artworks" DROP COLUMN IF EXISTS "megacities_geo_geo_type";
ALTER TABLE "artworks" DROP COLUMN IF EXISTS "megacities_geo_globe_layer";
ALTER TABLE "artworks" DROP COLUMN IF EXISTS "megacities_print_first_run_count";
ALTER TABLE "artworks" DROP COLUMN IF EXISTS "megacities_import_review_needs_review";
ALTER TABLE "artworks" DROP COLUMN IF EXISTS "megacities_import_review_notes";

ALTER TABLE "series_edition_tiers" DROP COLUMN IF EXISTS "edition_type";

-- Cannot easily remove enum values or restore NOT NULL edition_size safely with open nulls present.
`)
}
