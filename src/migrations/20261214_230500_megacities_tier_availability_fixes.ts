import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Megacities series tier corrections, per-work print availability,
 * and Skate City full-size artist-held copies 1–2.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
-- ── Series tiers ────────────────────────────────────────────────────────
UPDATE "series_edition_tiers" AS t
SET
  "width_whole" = 143,
  "height_whole" = 200,
  "width_cm" = 143,
  "height_cm" = 200,
  "dimension_unit" = 'cm',
  "substrate" = 'aluminum-mount',
  "print_technique" = 'digital-c-print',
  "notes" = 'Signed and numbered, certificate. All copies match the first Skate City prints. Exact process to confirm from lab invoice.'
FROM "series" AS s
WHERE t."_parent_id" = s."id"
  AND s."slug" = 'megacities'
  AND t."tier_key" = 'full-size';

UPDATE "series_edition_tiers" AS t
SET
  "substrate" = 'paper',
  "print_technique" = 'giclee',
  "notes" = 'Signed and numbered; certificate of authenticity.'
FROM "series" AS s
WHERE t."_parent_id" = s."id"
  AND s."slug" = 'megacities'
  AND t."tier_key" = 'a0';

UPDATE "series_edition_tiers" AS t
SET
  "substrate" = 'paper',
  "print_technique" = 'poster-print',
  "notes" = 'Open edition. Signed, running number, no total. Printed at Penguin Druck Berlin.'
FROM "series" AS s
WHERE t."_parent_id" = s."id"
  AND s."slug" = 'megacities'
  AND t."tier_key" = 'a1';

-- ── Per-work availability ───────────────────────────────────────────────
-- full-size + a0: unavailable for every Megacities work
UPDATE "artworks_megacities_print_editions" AS e
SET "available" = false
FROM "artworks" AS a
WHERE e."_parent_id" = a."id"
  AND a."series_slug" = 'megacities'
  AND e."series_tier_key" IN ('full-size', 'a0');

-- a1: only deutsche-stadt, america-city, skate-city
UPDATE "artworks_megacities_print_editions" AS e
SET "available" = (a."slug" IN ('deutsche-stadt', 'america-city', 'skate-city'))
FROM "artworks" AS a
WHERE e."_parent_id" = a."id"
  AND a."series_slug" = 'megacities'
  AND e."series_tier_key" = 'a1';

-- Recompute printAvailable / hasEditions (same rules as syncMegacitiesEditionFlags)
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

-- ── Skate City full-size copies 1 and 2 (artist-held) ───────────────────
INSERT INTO "artworks_megacities_print_editions_copies" (
  "_order",
  "_parent_id",
  "id",
  "copy_number",
  "is_artist_proof",
  "owner",
  "claim_status",
  "collector_visible",
  "claimed_copy_number_known",
  "notes"
)
SELECT
  v."_order",
  e."id",
  v."id",
  v."copy_number",
  false,
  'Bernard Bolter',
  'artist-held',
  false,
  true,
  'Existing printed copy — held by artist, not sold.'
FROM "artworks" AS a
JOIN "artworks_megacities_print_editions" AS e
  ON e."_parent_id" = a."id"
 AND e."series_tier_key" = 'full-size'
CROSS JOIN (
  VALUES
    (1, '1', '6c14skate0001fullsize01'),
    (2, '2', '6c14skate0001fullsize02')
) AS v("_order", "copy_number", "id")
WHERE a."slug" = 'skate-city'
  AND NOT EXISTS (
    SELECT 1
    FROM "artworks_megacities_print_editions_copies" AS c
    WHERE c."_parent_id" = e."id"
      AND c."copy_number" = v."copy_number"
  );
`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
DELETE FROM "artworks_megacities_print_editions_copies"
WHERE "id" IN ('6c14skate0001fullsize01', '6c14skate0001fullsize02');

UPDATE "series_edition_tiers" AS t
SET
  "width_whole" = 150,
  "height_whole" = 200,
  "width_cm" = 150,
  "height_cm" = 200,
  "notes" = 'Signed and numbered.'
FROM "series" AS s
WHERE t."_parent_id" = s."id"
  AND s."slug" = 'megacities'
  AND t."tier_key" = 'full-size';

UPDATE "series_edition_tiers" AS t
SET
  "print_technique" = 'giclee',
  "notes" = 'Signed, running number, no total.'
FROM "series" AS s
WHERE t."_parent_id" = s."id"
  AND s."slug" = 'megacities'
  AND t."tier_key" = 'a1';
`)
}
