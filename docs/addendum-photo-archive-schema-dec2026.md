# Addendum — Photo archive schema (Phase 1)

*20 Dec 2026. Branch `photo-archive-schema`. No deploy, no push, no production schema write. Production was read only for Step 0.*

## Branch and schema method

| Item | Value |
|---|---|
| Branch | `photo-archive-schema`, created from Desktop HEAD `part0-wip-commit` (`2307d62`), which is three commits ahead of `main` (`1d1803d`) |
| Schema scripts added | SQL: `src/scripts/add-photo-archive-schema.ts` (`pnpm migrate:photo-archive`). Drizzle push: `src/scripts/push-photo-archive-schema.ts` (`pnpm push:photo-archive`). Same pair as Neighborhood Commissions. |
| Which to run on production | The SQL add script. The Neighborhood Commissions add script already notes that interactive Drizzle push is unsafe on Netcup. |
| Scripts run in this phase | Neither. Production schema is unchanged. |
| `.env` | Not printed. |

## Step 0 — authenticated count

Read on production via Local API with admin override, 20 Dec 2026:

```
payload.find({ collection: 'ach-neighborhood-sources', overrideAccess: true })
→ { totalDocs: 0, docs: [] }
```

Published and unpublished: **0 records**. Step 5 removal proceeded.

## What was built

### Step 1 — `source-photo-originals`

| Piece | File:line |
|---|---|
| Upload collection, local disk, no S3 adapter | `src/collections/SourcePhotoOriginals.ts` 16–52 |
| Root `SOURCE_PHOTOS_ROOT` or `~/data/source-photos` | `src/lib/sourcePhotos/paths.ts` 5–9 |
| Admin-only CRUD | `src/collections/SourcePhotoOriginals.ts` 29–34 |
| No image sizes | upload config has `staticDir` + `mimeTypes` only (`SourcePhotoOriginals.ts` 35–40) |
| Auth-gated serve route | `src/app/(payload)/api/studio/source-photo-originals/[...path]/route.ts` 32–38 (`requireStudio` + `isAdmin`) |
| `.env.example` name | `.env.example` 2 (`SOURCE_PHOTOS_ROOT=`). The file did not exist in this checkout; it was created with that name only. |
| Registered, not in `s3Storage.collections` | `src/payload.config.ts` 46, 163; S3 plugin still lists `media` only |

### Step 2 — `source-photos`

Collection: `src/collections/SourcePhotos.ts`.

| Field | Line |
|---|---|
| `published` | 37 |
| `title`, `altText` | 43, 48 |
| `original` → `source-photo-originals`, field access admin-only | 53–64 |
| `webImage` → `media` | 66 |
| `pixelWidth`, `pixelHeight` | 76, 81 |
| `fitsA4`, `fitsA3` | 86, 94 |
| `sharpEnough`, `use`, `status` | 102, 108, 113 |
| `creator` … `credit` | 119–172 |
| `city`, `neighbourhood` | 180, 186 |
| `objectLat/Lng`, `viewpointLat/Lng`, `bearing`, `bearingLocked` | 195–221 |
| `streetView` | 226 |
| `storyNotes`, `notes` | 236, 244 |
| `artworks` join on `ach.sourcePhotos` | 248–251 |
| Public read when `published = true` | 22–26 |
| Admin list columns | 18 |

Hooks:

- Date year, credit, bearing, neighbourhood, manual fits preservation: `src/hooks/sourcePhotosBeforeChange.ts`
- Original → dimensions, fits, 2000 px / q82 / sRGB JPEG `webImage`: `src/hooks/sourcePhotosAfterChange.ts` 71–82
- `approximateDateYear` reuses `parseApproximateDateYear` from `src/hooks/artworkAch.ts`
- `credit` reuses `buildSourceCredit` via `src/lib/sourcePhotos/credit.ts`

Shared vocabularies: `src/fields/sourcePhotoShared.ts`.

### Step 3 — `neighbourhoods`

`src/collections/Neighbourhoods.ts` 11–80. GeoJSON Polygon / MultiPolygon validated in `src/hooks/neighbourhoodsBeforeChange.ts` and `src/lib/sourcePhotos/geo.ts`. Public read when `published`.

### Step 4 — Artworks link

`ach.sourcePhotos` added at the top of the ACH source-photograph group: `src/collections/Artworks.ts` 2458–2466. `ach.sourcePhotograph` and `ach.sourcePhotographs` and their readers were left in place.

### Step 5 — empty collection removed

Step 0 found zero records. Removed `ach-neighborhood-sources` and `ach.neighborhoodCommission.neighborhoodSource`.

Files touched for the removal:

- `src/collections/AchNeighborhoodSources.ts` (deleted)
- `src/payload.config.ts` 46–48, 163–165
- `src/collections/Artworks.ts` (relation removed; `sourcePhotos` added)
- `src/globals/NeighborhoodCommissions.ts` 11 (comment now points at `source-photos`)
- `src/scripts/add-neighborhood-commissions-schema.ts` (retired collection/enums/`neighborhoodSource` creation skipped)
- `src/scripts/push-neighborhood-commissions-schema.ts` (comment)
- `src/payload-types.ts` (regenerated)
- `src/scripts/add-photo-archive-schema.ts` (drops the empty tables if count is still 0)

`src/globals/NeighborhoodCommissions.ts` still registers and builds.

## Field-name note

Phase 1 named metadata `creator`, `licence`, `wikidataUri`, `sourceUrl`, `institution`. `AchNeighborhoodSources` used `sourceCreator`, `sourceLicense`, `sourceWikidataUri`, `sourceWikimediaCommonsUrl`, `sourceInstitution`. The Phase 1 names were used as written. Flagged here; not silently remapped.

`source-photos` create/update/delete is `isArtistOrAdmin`, matching other archive collections. Originals remain admin-only. Public read of `source-photos` is `published = true`, and `original` is admin-only at field level.

Neighbourhood is auto-filled from the object point when the field is empty. A value already set is kept.

## Checks

| Check | Result |
|---|---|
| `tsc --noEmit` | pass |
| `payload generate:types` | pass; `src/payload-types.ts` regenerated |
| `payload generate:importmap` | pass; no new admin component imports |
| Admin compile | `next build` compiled successfully and finished TypeScript |
| Full `next build` | stopped while prerendering `/cv`: `column artworks__rels.source_photos_id does not exist`. The connected database has not received the Phase 1 schema. |
| `pnpm lint` / `eslint .` | did not run: ESLint 9.39.5 fails while loading config (`Converting circular structure to JSON`). Same failure on `src/collections/Media.ts`, so this is the current baseline, not a Phase 1 regression. |
| `tests/unit/artworkAch.spec.ts` | 16 passed |
| `tests/unit/sourcePhotos.spec.ts` | 11 passed (bearing, A4/A3 including manual value kept, `parseApproximateDateYear` reuse, point-in-polygon) |
| `tests/unit/stagedMedia.spec.ts` | 2 passed, 1 failed. The failing case expects `ach.sourcePhotograph.sourceImage`; HEAD `artworkMediaSlots` writes `ach.sourcePhotographs`. Unchanged in this phase, because those readers were not to be edited. |

## Production schema push (Bernard)

After pull, on Netcup or through the SSH tunnel:

```bash
npx tsx src/scripts/add-photo-archive-schema.ts
```

That script creates `source_photo_originals`, `source_photos` (+ locales), `neighbourhoods` (+ locales), `artworks_rels.source_photos_id`, locked-document rel columns, then drops `ach_neighborhood_sources` only if the table count is still 0.

Also set `SOURCE_PHOTOS_ROOT` on the server if the default `~/data/source-photos` is wrong, and create that directory.

Do not run `push:photo-archive` on Netcup.

Until that SQL runs, a production `next build` that prerenders artwork queries selecting `artworks_rels.source_photos_id` will fail the same way `/cv` failed here.

## Deviations from the prompt

- `.env.example` was missing; created with `SOURCE_PHOTOS_ROOT` only.
- Metadata field names follow the Phase 1 list, not the `AchNeighborhoodSources` prefixes.
- `stagedMedia.spec.ts` did not fully pass; failure is pre-existing on this HEAD.
- Lint could not produce a warning baseline because ESLint config fails to load.
- Full `next build` needs the schema push first. Compile and TypeScript succeeded.
- None of the schema scripts were run against any database.
