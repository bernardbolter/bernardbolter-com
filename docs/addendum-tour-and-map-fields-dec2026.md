# Addendum — tour and map fields (2026-12-25)

Branch: `tour-and-map-feeds`, from `main` at `cc6e80d`. Part 1 only. Production database was read. Schema and outline fill were rehearsed on a local throwaway copy. Nothing merged, pushed, or deployed. Waiting for go. Part 2 feeds were not started.

Payload types were regenerated (`pnpm generate:types`). The admin import map was regenerated (`pnpm generate:importmap`).

Empty database Bernard needs to create: **`tour_and_map_test`**.

## What was added

### Photographs

`source-photos.captureNote`: localized one-line text, public. Admin note: “What you can see in this picture because of how it was made. Only if the process is known.”

- Collection field: `src/collections/SourcePhotos.ts` lines 212–219, after `imageCaptureType`.
- Studio photo page: `src/components/studio/PhotoEditor.tsx` lines 797–806, directly under Capture technology. Save sends it (`line 509`). Photo cards accept the key (`src/lib/sourcePhotos/photoCard.ts` lines 17 and 195; `docs/photo-card-keys.md`).
- This is not the existing `dcs-capture-photos.captureNote`. That field was left as it is.

### Tours

New collection `tours` (`src/collections/Tours.ts`).

| Field | Notes |
|---|---|
| `title`, `idea`, `introduction`, `closing` | Localized |
| `slug` | Required, unique |
| `published` | Checkbox, default false |
| `stops[]` | Order is the tour order. `artwork` required. `image` is one extra upload. `caption` localized. `credit` plain text |
| `line` | GeoJSON LineString or MultiLineString |
| `lineLabel` | Localized |
| `lineCredit` | Plain text |

Public read is published only (`Tours.ts` lines 15–19). A duplicate painting is refused before save (`src/hooks/toursBeforeChange.ts`). The admin lists missing pin, linked photograph, photograph year, tour text, and dates. That list warns and does not stop saving (`src/components/admin/TourStopReadinessField.tsx`).

No tour record was created on production.

### Painting notes

- `ach.mapAndTour.tourStopCopy` note is now “Written in the cataloguing session from Bernard's own answers, and approved by him.” (`src/collections/Artworks.ts` lines 2432–2433). Added to `src/lib/artOfficial/fieldCatalog.ts` line 186.
- `ach.mapAndTour.tourSequence` note is now “Not used. The order is set on the tour.” The field stays (`Artworks.ts` lines 2407–2411).

### Neighbourhoods

- `outline`: simplified GeoJSON made from `boundary`. `boundary` is not changed. Shared borders are simplified once, so both sides keep the same edge (`src/lib/sourcePhotos/outline.ts`).
- `streets`: GeoJSON lines. `streetsCredit`: text.
- `hidden`, `releaseState`, `externalId`, and `importedAt` use the existing signed-in staff field access (`privateFieldAccess`: artist or admin). A reader role and an anonymous request do not receive them.

A neighbourhood save that changes `boundary`, or a save while `outline` is still empty, recomputes that city’s outlines together (`src/hooks/neighbourhoodsBeforeChange.ts` `neighbourhoodsAfterChange`). The fill script skips that hook.

### Schema script

`src/scripts/add-tour-and-map-schema.ts`. One transaction. Additive only.

- `source_photos_locales.capture_note`
- `neighbourhoods.outline`, `streets`, `streets_credit`
- `tours`, `tours_locales`, `tours_stops`, `tours_stops_locales`, locked-document column `tours_id`

It prints the database name and `COMMITTED` or `ROLLED BACK`.

Outline fill is data, not schema: `src/scripts/fill-neighbourhood-outlines.ts`. Do not run it on production until the live go.

## timelineDate

`timelineDate` is a computed layout date. The field note says “internal layout only, never public” (`src/collections/Artworks.ts` lines 359–364). `/api/catalogue` still sends it (`src/lib/payload/artworks.ts` lines 44 and 119).

The public homepage timeline reads it. `ArtworkProvider` calls `generateTimeline` and `getArtworkSortKey` (`src/providers/ArtworkProvider.tsx` line 15). `getArtworkDate` prefers `timelineDate` before `yearCreated` (`src/helpers/timeline.tsx` lines 15–32). The human label uses `dateDisplay` or `yearCreated`, not `timelineDate` (`timeline.tsx` lines 63–70).

On the production copy used for this rehearsal, published artworks have empty `sortIndex`, and 28 published works have a `timelineDate` between 2020-01-01 and 2025-01-01. Those dates set their position on the public strip. Removing the field from `/api/catalogue` would change that layout. Hard rule 7 says the timeline scroll geometry stays. `timelineDate` was left in the catalogue answer.

## Outlines on the throwaway copy

Tolerance `0.0008` degrees. Shared arcs, then Douglas–Peucker, then coordinates quantized to 6 decimal places.

| City | Records | Outline bytes (`JSON.stringify`) | Stored `jsonb` bytes | Original boundary bytes |
|---|---:|---:|---:|---:|
| Berlin | 110 | 111,852 | 121,898 | 3,338,297 |
| Amsterdam | 112 | 60,273 | 65,827 | 2,183,806 |
| Rotterdam | 23 | 16,513 | 18,051 | 965,269 |
| San Francisco | 158 of 159 | 134,892 | 145,958 | 2,088,532 |

All of Berlin is under 200 KB. The San Francisco city record has no boundary, so it has no outline. 403 of 404 neighbourhoods were filled.

Kreuzberg: 1,270 boundary points to 106 outline points. Bounding box unchanged at the sixth decimal place (about 13.368–13.453 lng, 52.483–52.509 lat). The farthest original vertex is about 86 metres from the simplified edge. Shared outline vertices with neighbours: Mitte 28, Neukölln 37, Friedrichshain 2. Every shared outline vertex is on both sides. Picture: `docs/tour-and-map-fields/kreuzberg-outline.png`.

## Tests

`pnpm typecheck`: pass.

New unit tests, pass:

- `tests/unit/photoCard.spec.ts` — 8 tests, including `captureNote`
- `tests/unit/tourStops.spec.ts` — 3 tests: duplicate painting, painting pin without a photograph, every missing piece
- `tests/unit/neighbourhoodOutlines.spec.ts` — 2 tests: shared border stays identical, byte size

`pnpm test:int`: 988 passed, 1 skipped, 5 failed, plus the known missing-import suite. The failures already known on main remain:

- `tests/unit/middleware.spec.ts` — missing `@/lib/cors`
- `tests/unit/getGridItemContainerSize.spec.ts` — 2 tests
- `tests/unit/mediaPublicUrl.spec.ts`
- `tests/unit/pgboss.spec.ts` — `boss.on`
- `tests/unit/stagedMedia.spec.ts` — `sourcePhotograph` vs `sourcePhotographs`

`tests/int/access-control.int.spec.ts` and `tests/int/api.int.spec.ts` passed. Those integration tests use the default `DATABASE_URL` and only read.

### Throwaway behaviour

Local Postgres `tour_and_map_test`, signed-in artist user id 1, no emails printed.

- Studio neighbourhood list returned 402 records. Kreuzberg still exposed `hidden`, `releaseState`, `externalId`, and `importedAt`. Hidden records stayed out of the list.
- Import lookup by `externalId`, with access override, found the record and could still read `hidden` and `releaseState`.
- A temporarily published Kreuzberg was visible to an anonymous read. The answer included `outline` and omitted `hidden`, `releaseState`, `externalId`, and `importedAt`. It was unpublished again. Published neighbourhoods after that check: 0.
- Unpublished Mitte was not visible anonymously.
- An unpublished tour was not visible anonymously (`/api/tours` totalDocs 0).
- Saving the same painting as two stops was refused: “The same painting cannot be a stop twice.”
- Local `/api/pool?neighbourhood=kreuzberg&city=berlin` returned 200, 1,101 bytes, two groups. Same size as the production check.

## Screenshots

Taken against local `tour_and_map_test`, signed in as a throwaway artist user. The tour row existed only for the screenshot and was deleted afterwards. Production has no tour tables.

- Photo page, 1280×900: `docs/tour-and-map-fields/photo-page-capture-note.png`. Photo 19, Brandenburger Tor, Berlin, 1899. Capture note sits under Capture technology, with the process note.
- Tour admin, full page: `docs/tour-and-map-fields/tour-admin-missing-stops.png`. Unpublished. Hallesches Tor 1901: missing tour text, dates. Brandenburger Tor 1899: missing tour text. The page says the warnings do not stop saving.

## Schema rehearsal

Local Postgres 16 `tour_and_map_test`, restored from a production dump. `pg_dump` from production Postgres 17; `pg_restore` 18. Restore warning: `transaction_timeout` is unknown on Postgres 16; ignored. Same warning as earlier rehearsals. Counts after restore: 404 neighbourhoods, 5 source photos, 244 artworks.

`npx tsx src/scripts/add-tour-and-map-schema.ts` with `MIGRATION_DATABASE_URL` pointed at `tour_and_map_test`:

1. First run: COMMITTED. Added the columns and tour tables.
2. Second run: COMMITTED, idempotent.

Outline fill then wrote 403 outlines. Production `bernardbolter`, checked after the rehearsal and again after the fill: 0 tour tables, 0 `neighbourhoods.outline`, 0 `source_photos_locales.capture_note`. Production was not written.

## Production steps, after go

1. Back up production before any write.
2. Create empty `tour_and_map_test` only if a server throwaway is wanted. The local copy already exists and the schema script has COMMITTED there twice. Point Payload at a throwaway with `MIGRATION_DATABASE_URL`. The script loads `.env` and otherwise uses production.
3. Run `npx tsx src/scripts/add-tour-and-map-schema.ts` against production, in one transaction. Confirm the printed database name, then `COMMITTED`.
4. Run `npx tsx src/scripts/fill-neighbourhood-outlines.ts` against production. It fills `outline` from `boundary` and does not change `boundary`. Berlin should print under 200,000 bytes.
5. Merge, push, deploy. The import map in this branch already includes `TourStopReadinessField`.
6. Checks, after deploy:
   - Tour tables exist. `SELECT count(*) FROM tours` is 0.
   - `GET /api/tours` is 200 and `totalDocs` is 0.
   - `GET /api/neighbourhoods` is still 0 published.
   - `GET /api/pool?neighbourhood=kreuzberg&city=berlin` is still 200.
   - `source_photos_locales.capture_note` exists.
   - Berlin `outline` bytes stay under 200 KB.
   - `/studio/photos/19` shows Capture note under Capture technology.
   - Admin → Tours → create shows the stop list and the missing-pieces warning. Do not save a tour until the tour record is its own job.

## Decisions and mismatches

- `timelineDate` stays in `/api/catalogue`. The public timeline layout reads it, and `sortIndex` is empty on published works. The field note now says it is a computed layout date, sent publicly by `/api/catalogue` for the homepage timeline.
- `hidden`, `releaseState`, `externalId`, and `importedAt` use `privateFieldAccess` (artist or admin). That is the existing private-field rule. A signed-in reader still cannot see them.
- `dcs-capture-photos.captureNote` was not reused. The new field is on `source-photos`.
- The San Francisco city record has no boundary, so the fill leaves its outline empty.
- Protocol 1.3.0 was not pasted. That remains a Studio action.
- No German import. No tour record. Nothing on acolorfulhistory.com. No map feeds.

Report of other spec deviations: none.
