# Addendum — Photo record v2 (Phase 2b)

*21 Dec 2026. Branch `photo-record-v2`, from `main` at `868584d`. No deploy, no push. Production schema was not changed. `.env` values were not printed.*

## Step 0 — data check

Read on production, 21 Dec 2026:

| Check | Result |
|---|---|
| `source_photos` | 1 row, id 3, `published = false` |
| `neighbourhoods` | 0 |
| `artworks_rels` with `path = ach.sourcePhotos` | 0 |

No artwork has `ach.sourcePhotos` set. Step 5 proceeded.

## Join finding — reported before building Step 5

Payload **can** resolve `on: 'ach.sourcePhotoLinks.photo'`. `getFieldByPath` walks array `flattenedFields`.

It **cannot** show linked artworks with role:

1. `sanitizeJoinField` copies `hasMany` from the target relationship. `photo` inside the array is a single relationship, so the reverse join becomes `hasMany: false`. One photo can be linked from many paintings.
2. The join returns artwork documents. `role` lives on the array row, not on the artwork.

Closest working pattern, used here: drop the Payload join. Query artworks where `ach.sourcePhotoLinks.photo` equals the photo id, and attach `role` from the matching array row. Studio photo page and the status hook use that query. Virtual fields `linkedArtworks` and `statusReason` carry the result.

## Neighbour geometry

`@turf` is not in the repo. Neighbour touching/overlap, polygon area, and centroids use the existing `src/lib/sourcePhotos/geo.ts` helpers, extended in this pass.

## What was built

### Schema

| Piece | File |
|---|---|
| SQL add script, not run on production | `src/scripts/add-photo-record-v2-schema.ts` |
| Dev push script, not run | `src/scripts/push-photo-record-v2-schema.ts` |
| `pnpm migrate:photo-record-v2` / `push:photo-record-v2` | `package.json` |

The SQL script creates columns and tables only. It does not change photo rows.

### 1. Source and rights

| Field | File:line |
|---|---|
| `sourceType` commons\|archive\|own\|client | `src/collections/SourcePhotos.ts` 134 |
| Commons import sets `commons` | `src/lib/studio/sourcePhotos.ts` |
| client forces `published = false` | `src/hooks/sourcePhotosBeforeChange.ts` |
| Public read excludes unpublished and `sourceType = client` | `src/collections/SourcePhotos.ts` 30–38 |
| `clientPermission`, `clientPermissionNote` | `SourcePhotos.ts` 140–151 |
| `copies[]` | `SourcePhotos.ts` 155–166 |
| `phash` readOnly, dHash 64-bit | `SourcePhotos.ts` 168; `src/lib/sourcePhotos/phash.ts`; `src/hooks/sourcePhotosAfterChange.ts` |
| Duplicate warning, Hamming ≤ 8, Studio links, does not block | `src/lib/studio/sourcePhotos.ts` `findNearDuplicatePhotos`; photo page |

### 2. Time

`dateFrom`, `dateTo`, `datePrecision` on `SourcePhotos.ts`. Parser: `src/lib/sourcePhotos/dates.ts`. Filled from `approximateDate` when those three fields are empty. Commons QS suffixes are stripped before years are read.

### 3. Quality

`skyRoom`, `conditionNotes`, `crops[]` with 0–1 fractions: `SourcePhotos.ts`. Studio crop rectangle: `src/components/studio/PhotoRecordV2Panel.tsx`.

### 4. Subjects

Collection `src/collections/Subjects.ts`. `source-photos.depicts` hasMany. Wikidata search uses `wbsearchentities` and User-Agent `BernardBolterStudio/1.0 (https://bernardbolter.com; source-photo archive; subject search)` in `src/lib/sourcePhotos/wikidata.ts`. Studio subject page lists photos and paintings: `src/app/(frontend)/studio/(app)/subjects/[id]/page.tsx`.

### 5. Painting links with role

`ach.sourcePhotoLinks` array `{ photo, role }`: `src/collections/Artworks.ts` 2470. Studio painting page sets roles: `src/components/studio/PaintingSourcePhotos.tsx`. The two dates on that page read from the first link with role `main`.

### 6. Automatic status

`status` is readOnly. Hook order in `src/lib/sourcePhotos/status.ts`: commissioned hold → held if until empty or future → open-for-repainting → painted → available. Recomputed on photo change and artwork afterChange for old and new linked photos. Studio button: `POST /api/studio/photos/recompute-status`.

### 7. Neighbourhood hierarchy

`level`, `parent`, `neighbours`, `centroidLat`, `centroidLng`: `src/collections/Neighbourhoods.ts` 63–92. Photo assignment uses smallest area, neighbourhood level first, and leaves a hand-set neighbourhood unchanged. Bulk import preview then apply: `src/components/studio/NeighbourhoodBulkImport.tsx`.

### 8. Pool query

`GET /api/pool` — `src/app/(frontend)/api/pool/route.ts`. Published, `use = paintable`, status available or open-for-repainting, never `sourceType = client`. No prices.

### 9. Use and collections

`usedIn[]` on source-photos. Collection `photo-collections`: `src/collections/PhotoCollections.ts`. Studio order editor: `/studio/photo-collections/[id]`.

### 10. Studio UI

Photo page sections Copies, Depicts, Quality, Hold, Used in: `PhotoRecordV2Panel.tsx`. Status badge with reason. List filters: status, sourceType, skyRoom, subject. Photo card accepts `sourceType`, `depicts` as Wikidata ids, `skyRoom`, `dateFrom`/`dateTo`/`datePrecision`, `conditionNotes`.

## SQL to run on production later

```bash
npx tsx src/scripts/add-photo-record-v2-schema.ts
```

Not run in this sitting. After it is applied, Payload types are already generated on this branch.

## Photo 3 — intended fill, not applied

`source_photos` id 3 is the Albert Schwartz 1860 Commons import. It was kept. Nothing on it was deleted or overwritten in this sitting, because the v2 columns are not on production yet.

Current production values, unchanged:

| Field | Value |
|---|---|
| id | 3 |
| published | false |
| status | available |
| approximateDate | `circa 1860 date QS:P,+1860-00-00T00:00:00Z/9,P1480,Q5727902` |
| approximateDateYear | 1480 |

After the schema script is live, the allowed fill is:

| Field | New value |
|---|---|
| `sourceType` | `commons` |
| `dateFrom` | 1860 |
| `dateTo` | 1860 |
| `datePrecision` | `circa` |
| `status` | computed by the new hook; with no painting links and hold none, `available` |

`approximateDate` and `approximateDateYear` stay as they are. The year 1480 comes from `P1480` in the raw Commons QS string. That existing value was left untouched.

## Checks

| Check | Result |
|---|---|
| `tsc --noEmit` | pass |
| `tests/unit/photoRecordV2.spec.ts` | 10 passed |
| `tests/unit/sourcePhotos.spec.ts` | 11 passed |
| `tests/unit/photoCard.spec.ts` | 3 passed |
| Payload types | regenerated with `pnpm generate:types` |

## Production database

No schema write. No test record. The unpublished run-through waits until the SQL script has been applied, because the connected database is production and the new columns are absent.

## Deviations

- Payload join replaced by a query that returns artworks with role, for the reason above.
- Neighbour computation uses `geo.ts`, not `@turf`.
- Photo 3 fill and the unpublished test record were not written, because production schema was not changed.
- `docs/corpus/art-official-source-of-truth.md` received a dated note for the join and photo 3 decisions.

## Not done

- Not deployed. Not pushed.
- Schema script not run on production.
- Photo 3 fields not written.
- Unpublished test record not created.
