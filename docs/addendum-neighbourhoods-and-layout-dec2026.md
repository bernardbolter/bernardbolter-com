# Addendum — Neighbourhoods across cities + Studio layout (Phase 2c)

*21 Dec 2026. Branch `neighbourhoods-and-layout`, from `main` at `1fff8f1`. Go received with two changes: keep the old city enum columns, and hide CBS water-only wijken. Live deploy is recorded separately. `.env` values were not printed.*

## Decisions used

- San Francisco now; Rotterdam and Amsterdam soon. Public neighbourhood pages stay undecided. This phase builds the data and the Studio tools.
- A neighbourhood comes from a pin. A painting’s neighbourhood comes through its main photo.
- Cities are records (`neighbourhoods` with `level = city`). Adding a city is a record.
- Slugs are unique per city. Berlin slugs stay as they are. Photo cards keep city + neighbourhood slugs.
- Nothing goes public in this phase. Imported records stay `published = false` and `releaseState = researching`.

## What was built

### Schema

`src/scripts/add-neighbourhoods-v2-schema.ts`

- City select on `source-photos` and `neighbourhoods` becomes `city_id`, a relationship to a city-level neighbourhood.
- Existing Berlin records and Photo 3 are copied from the enum into `city_id`.
- Old `city` enum columns stay. `neighbourhoods.city` drops `NOT NULL` so new city records can be inserted while the enum remains. `amsterdam` is not in that enum.
- City records get `primaryLevel`, `centreLat` / `centreLng`, `defaultZoom`, `attribution`.
- Neighbourhoods get `externalId`, `sourceName`, `sourceUrl`, `licence`, `attribution`, `importedAt`, `aliases`, `releaseState`, `hidden`.
- `source-photos.neighbourhoodOverride`.
- Unique global slug index is replaced with a non-unique slug index, plus unique `(city_id, slug)`. Live `unique: true` only covers Berlin writes until this code is deployed; import needs `groot-water` in two cities. Lookups by slug still use the slug index.
- Existing photo overrides stay false, so pin assignment remains the source of truth.

### Cities, assignment, neighbours

- `src/collections/Neighbourhoods.ts`, `src/collections/SourcePhotos.ts`
- Auto neighbourhood from the object pin unless `neighbourhoodOverride` is set. Clearing the override returns to auto.
- Recompute-neighbours writes only `neighbourhoods_rels`, skips neighbourhood hooks, and does not resend or revalidate boundaries. SQL path when the Postgres pool is present.
- Target remains under 15 s for Berlin on the server. That timing is for after deploy.

### Studio — neighbourhoods

- `/studio/neighbourhoods`: city picker, districts with nested neighbourhoods, photo-status and painting counts, `releaseState`, coverage map coloured by photo count, search by name / slug / alias.
- Click a neighbourhood to open its page: boundary map with photo pins, photos by status, paintings through the main photo, neighbours, intro, video, aliases, release state, published, source and attribution.
- Bulk import and “add a neighbourhood” sit behind **Import boundaries**, with the existing preview step.

### Studio — photo page

- City and neighbourhood dropdowns use city records. Neighbourhood options are filtered to the chosen city and grouped by district.
- Shows `auto: … (from object pin)` with an override. Clearing the override returns to auto.
- Assigned neighbourhood updates from the save response.
- Bearing under the map uses the stored bearing while locked.
- Main image is the 1200 px web derivative when available, fitted to the column. Click opens a full-screen viewer with zoom and pan. Crop draws on that same image.
- One status badge near the top, with its reason. One sticky Save. “Source & licence” and “Source and rights” are one **Source & rights** section.

## Import report — prepared, not applied

Prepared from cached GeoJSON in `/tmp/nbhd-v2` by `src/scripts/prepare-neighbourhoods-v2-import.ts`. No database writes.

Apply script, not run: `src/scripts/import-neighbourhoods-v2.ts --go`.

### San Francisco

| | |
|---|---|
| Sources | [Analysis Neighborhoods](https://data.sf.gov/Geographic-Locations-and-Boundaries/Analysis-Neighborhoods/j2bu-swwd) (`j2bu-swwd`); [SF Find Neighborhoods](https://data.sf.gov/Geographic-Locations-and-Boundaries/SF-Find-Neighborhoods/gfpk-269f) (`gfpk-269f`) |
| GeoJSON | `https://data.sf.gov/api/geospatial/j2bu-swwd?method=export&format=GeoJSON`; `https://data.sf.gov/api/geospatial/gfpk-269f?method=export&format=GeoJSON` |
| Licence | Analysis Neighborhoods: Open Data Commons Public Domain Dedication and License (PDDL), confirmed on the DataSF page and API (`licenseId: PDDL`). SF Find Neighborhoods: **Public Domain U.S. Government**, confirmed on the DataSF page. |
| City record | San Francisco, `primaryLevel` neighbourhood |
| Counts | 1 city, 41 districts, 117 neighbourhoods |
| Slug collisions in city | none. District slugs are prefixed `district-…` because many names exist at both levels (Bernal Heights, Chinatown, …). Neighbourhood slugs stay the plain names. |
| Sample names | Seacliff, Lake Street, Presidio National Park, Presidio Terrace, Inner Richmond |
| Parkside parent | **Sunset/Parkside** (largest sampled overlap). Parkside is its own SF Find neighbourhood. Outer Sunset is a separate SF Find neighbourhood; it was not written as a Parkside alias. |

SF Find boundaries are “general locations”, so parents are assigned by largest overlap.

### Amsterdam

| | |
|---|---|
| Source | CBS Wijk- en Buurtkaart 2025 via PDOK OGC API, WGS84: `https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1` |
| Licence | CC BY 4.0. Attribution **CBS, Kadaster**. |
| City record | from gemeente GM0363, land part |
| Counts | 1 city, 0 districts, 111 wijken as neighbourhoods |
| Slug collisions in city | none |
| Sample names | Groot water, Haarlemmerbuurt, Jordaan, Grachtengordel-West, Burgwallen-Nieuwe Zijde |

PDOK CQL `filter=gemeentenaam=…` returned HTTP 400, so the full wijken and gemeenten collections were fetched and filtered locally.

### Rotterdam

| | |
|---|---|
| Source | same PDOK CBS 2025 source |
| Licence | CC BY 4.0. Attribution **CBS, Kadaster**. |
| City record | from gemeente GM0599, land part |
| Counts | 1 city, 0 districts, 22 wijken as neighbourhoods |
| Slug collisions in city | none |
| Sample names | Groot water, Rotterdam Centrum, Delfshaven, Overschie, Noord |

### Cross-city slugs

`groot-water` exists in both Amsterdam and Rotterdam. That is allowed: slugs are unique per city.

CBS water-only wijken (`water = JA`, including Groot water) import with `hidden = true`. They stay out of Studio lists by default, the pool, neighbour lists, and pin assignment.

Dutch *buurten* were not imported. They can be a finer level later.

## After go

1. Run `src/scripts/add-neighbourhoods-v2-schema.ts` on production.
2. Run `src/scripts/import-neighbourhoods-v2.ts --go`. All new records unpublished.
3. The import recomputes neighbours per city and re-assigns photos from object pins where override is false.
4. Deploy only after a separate deploy go.

Until the schema script runs, this branch’s Studio code expects `city_id` and will not match the current production schema.

## Street View — official imagery only

Investigated. No paid API was added.

What we have: Maps Embed key (`GOOGLE_MAPS_EMBED_KEY`). The photo page iframe uses `https://www.google.com/maps/embed/v1/streetview`.

| Option | What it can do | Cost / key |
|---|---|---|
| Embed `source` | Accepts `default` or `outdoor` only. There is no `google` value, so the Embed iframe cannot be limited to Google’s own cars. | Embed is free / unlimited with the Embed key. |
| Embed `pano` | If we already store a pano id, the iframe shows that panorama. Choosing the id still needs a lookup. | Same Embed key. |
| Street View Static `source=google` | Limits the still image to official Google collections. | Paid after the free cap. Not added. |
| Street View Metadata | Free / unlimited. Needs a Maps JavaScript / Street View key, not the Embed-only key. Response includes `copyright` and `pano_id`. Google’s own imagery is typically `© Google`; user-contributed panoramas carry another copyright string. A lookup could reject non-Google copyright and then pass the official `pano_id` into the existing Embed iframe. | Metadata itself is free. It needs a second key type. |

With the Embed key alone, the pano lookup cannot be restricted to Google’s own imagery. The workable path without a paid image API is: add a Maps key, call the free metadata endpoint, keep only panoramas whose copyright is Google, store that `pano_id`. That is a later decision.

## Checks

- `npx tsc --noEmit`: clean.
- Unit tests: `tests/unit/neighbourhoodsV2.spec.ts` (per-city slug uniqueness, largest-overlap parent, neighbour computation per city, auto vs override, bearing display), plus `photoCard`, `photoRecordV2`, `sourcePhotos`, `commonsImport`. 54 tests passed.
- Manual Studio look is after deploy.

## Not done

- Schema script not run.
- Imports not run.
- Not deployed. Not pushed.
- Photo re-assignment not run.
- Berlin neighbour recompute not re-timed on the server.
- Public neighbourhood pages not built.
