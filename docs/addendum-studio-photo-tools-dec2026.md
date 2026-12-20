# Addendum — Studio photo tools (Phase 2)

*20 Dec 2026. Branch `studio-photo-tools`. No deploy, no push. Production database was used for the run-through. `.env` values were not printed.*

## Step 0 — reader migration

The connected database is production (`bernardbolter`).

| Check | Result |
|---|---|
| Migration `20261215_140600_users_api_key_and_reader_role` | present |
| Columns | `enable_api_key`, `api_key`, `api_key_index` |
| Reader enum | present |

The migration **has been applied**. Implementation proceeded.

A later Payload query showed a name mismatch: the live columns are `enable_api_key` / `api_key` / `api_key_index`, while this Payload version selects `users.enable_a_p_i_key`. Studio login and any `users` read through the Local API fail with `column users.enable_a_p_i_key does not exist`. That was not changed. Production schema was not altered for it.

## What was built

Studio auth remains `src/app/(frontend)/studio/(app)/layout.tsx`. Maps reuse Leaflet + OSM. Computer uploads reuse the existing chunked upload session.

### Photos tab — `/studio/photos`

| Piece | File:line |
|---|---|
| TabBar Photos and Neighbourhoods | `src/components/studio/TabBar.tsx` 59–60 |
| List, filters, search, cards | `src/app/(frontend)/studio/(app)/photos/page.tsx` |
| List query | `src/lib/studio/sourcePhotos.ts` |

Cards show the web-image thumbnail, title, year, pixel size, A4/A3 badges, use, and status. Filters: city, neighbourhood, use, status, fitsA4, fitsA3, sharpEnough, published. Search is title or creator.

The Input group still has its own Photos link to `/studio?input=photos`. The new Photos tab is under Reference.

### Add a photo — `/studio/photos/new`

| Piece | File:line |
|---|---|
| Page | `src/app/(frontend)/studio/(app)/photos/new/page.tsx` |
| Form | `src/components/studio/PhotoCreateForm.tsx` |
| Commons mapping and download | `src/lib/sourcePhotos/commons.ts` |
| Import route | `src/app/(payload)/api/studio/photos/commons/route.ts` |
| Chunked original complete | `src/app/(payload)/api/studio/photos/originals/complete/route.ts` |

Commons import calls `commons.wikimedia.org/w/api.php` with `action=query`, `prop=imageinfo`, `iiprop=url|size|mime|extmetadata`, and User-Agent `BernardBolterStudio/1.0 (https://bernardbolter.com; source-photo archive; studio import)`. HTML is stripped from extmetadata. `LicenseShortName` maps onto the licence select; unknown values become `other` and the raw text is kept in notes. Public domain and CC0 leave `use` unset. Any other licence sets `use = b-roll`. `cc-by-nc-nd` sets `use = not-usable`. The create form shows the reason when the import returns one. New records are `published = false`. After import or save, the browser goes to `/studio/photos/[id]`.

### Photo page — `/studio/photos/[id]`

| Piece | File:line |
|---|---|
| Page | `src/app/(frontend)/studio/(app)/photos/[id]/page.tsx` |
| Editor | `src/components/studio/PhotoEditor.tsx` |
| Two-pin map, line, view cone, faint boundaries | `src/components/studio/StudioPhotoMap.tsx` |
| Street View match | `src/components/studio/StreetViewMatch.tsx` |
| Original download | `src/app/(payload)/api/studio/source-photo-originals/[...path]/route.ts` 36–38 |

The left column shows the web image (click to zoom), pixel size, editable A4/A3, sharpEnough, published, and Download original. The originals route now allows studio staff (`artist` or `admin`), still behind the studio auth gate.

The map has object and viewpoint pins, both draggable. A click places the selected pin. A line joins them. A view cone leaves the viewpoint along the computed bearing. Neighbourhood polygons are drawn faintly. The page shows bearing, assigned neighbourhood, and lock bearing.

Street View sits beside the source photo. Heading, pitch, and fov sliders rebuild the iframe URL after 300 ms. Heading starts from the saved heading, otherwise the bearing. Save writes `streetView.heading`, `pitch`, `fov`, and optional `panoId`. Linked paintings come from the join field. Story notes are edited as plain text and stored as Lexical.

### Neighbourhoods — `/studio/neighbourhoods`

List and create: `src/app/(frontend)/studio/(app)/neighbourhoods/page.tsx`.
Edit: `src/app/(frontend)/studio/(app)/neighbourhoods/[id]/page.tsx`.
Editor: `src/components/studio/NeighbourhoodEditor.tsx`.

Editable: name, slug, city, intro, published, video media id, GeoJSON boundary. The boundary is validated and previewed on Leaflet. The page reports how many photos and paintings fall inside. Re-assign photos reruns point-in-polygon for photos whose neighbourhood is empty. A photo that already has a neighbourhood is left unchanged, because the archive has no separate “set by hand” flag.

### Painting page — `/studio/paintings/[id]`

`src/components/studio/PaintingSourcePhotos.tsx` is mounted from `src/app/(frontend)/studio/(app)/paintings/[id]/page.tsx`. It can search photos by title, city, or neighbourhood, link, reorder, and unlink, writing `ach.sourcePhotos`. It shows photo year / painting year and the capture-technology line. Key historical dates are editable, with photo year and painting year as the fixed ends of a timeline preview. If the painting still has the old `ach.sourcePhotograph` image and no `ach.sourcePhotos`, the old image is shown with “not yet linked to the archive”.

`ach.location.colorfulFact` is on the schema at `src/collections/Artworks.ts` 2688. The editor is present and stays disabled until the column exists.

## Production SQL to run

Do **not** treat this as already applied. This phase did not run it.

```bash
npx tsx src/scripts/add-colorful-fact-schema.ts
```

That adds `artworks_locales.ach_location_colorful_fact varchar` if missing. Script: `src/scripts/add-colorful-fact-schema.ts`. Package script: `pnpm migrate:colorful-fact`.

Until that column exists, any Payload read of `artworks` selects `ach_location_colorful_fact` and fails. `select` did not suppress that column in this Payload version. Studio painting pages, and other local artwork reads against this database, need the SQL first.

## Env names

| Name | Where |
|---|---|
| `GOOGLE_MAPS_EMBED_KEY` | `.env.example` line 3. Read on the server in `photos/[id]/page.tsx`. |

The Google Maps Embed iframe URL includes the key, so the key does reach the browser inside that URL. No `NEXT_PUBLIC_` variable is required. If the key is unset, the page shows an “Open in Google Maps” link built from the same heading, pitch, and fov.

`SOURCE_PHOTOS_ROOT` remains optional. Local originals used `~/data/source-photos`.

## Checks

| Check | Result |
|---|---|
| `tsc --noEmit` | pass |
| `tests/unit/commonsImport.spec.ts` | 11 passed |
| `tests/unit/sourcePhotos.spec.ts` | 11 passed |
| `pnpm lint` | ESLint 9.39.5 still fails while loading config: `Converting circular structure to JSON`. Same failure as Phase 1. No warning baseline. |

## Run-through records

Studio UI login could not be completed: the login page rendered, and Payload user reads fail on the `enable_a_p_i_key` mismatch above. The run-through used the same Local API helpers as the studio routes, with `overrideAccess`.

Commons file used: `File:Brandenburger Tor abends.jpg` (1920 × 1280, licence mapped to `cc-by-sa`, use set to `b-roll`).

Created, then deleted:

| Record | Id | Fate |
|---|---|---|
| `source-photos` | 1 | created unpublished, deleted |
| `source-photo-originals` | 1 | created, deleted; file gone from disk |
| `media` web image | 392 | created, deleted |
| `source-photos` | 2 | created unpublished; pins and Street View saved; deleted |
| `source-photo-originals` | 2 | created, deleted; file gone from disk |
| `media` web image | 393 | created, deleted |
| `artworks_rels` link | artwork 267 ↔ photo 2 | inserted, then deleted |

Photo 2 after the pin save: object `52.516275, 13.377704`, viewpoint `52.5159, 13.3777`, bearing `0.37°`, Street View heading `2`, pitch `0`, fov `80`, `published = false`.

Payload could not load artwork 267 while `colorfulFact` is on the schema and the column is absent, so the link/unlink step was done on `artworks_rels` and then removed. After cleanup: `source_photos` 0, `source_photo_originals` 0, no `artworks_rels.source_photos_id` rows, `~/data/source-photos` empty.

`colorfulFact` was not written. The SQL script was not run.

R2 Cache-Control metadata returned 404 for `source-photo-1-web.jpg` and `source-photo-2-web.jpg` during web-image creation. The media rows were still created and later deleted.

## Deviations

- Neighbourhoods was added to the TabBar so the new page is reachable.
- Re-assign treats an empty neighbourhood as “not set by hand”.
- Video is edited as a media id.
- The manual run-through could not use the studio UI because of the users column-name mismatch and the missing `colorfulFact` column.
