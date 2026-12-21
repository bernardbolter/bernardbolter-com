# Addendum — Photo record v2 live on Netcup

*21 Dec 2026. Production is on `2feefac`. Backup, merge, schema, deploy, and the approved Photo 3 writes completed. Live checks passed. Berlin boundary import is waiting for go. `.env` values were not printed.*

## 1. Branch fixes

On `photo-record-v2`, before merge:

- `src/scripts/backfill-source-photo-derivatives.ts` destroys the Payload db pool and calls `process.exit(0)` after the summary, or `process.exit(1)` on error / when any photo failed.
- Year parsers strip Commons QuickStatements remnants (`QS:…`) and Wikidata ids (`P1480`, `P585`, `Q5727902`) before reading a four-digit year.
- Unit tests cover the exact Photo 3 string `circa 1860 date QS:P,+1860-00-00T00:00:00Z/9,P1480,Q5727902`.

`tsc --noEmit` passed. `tests/unit/photoRecordV2.spec.ts`, `tests/unit/artworkAch.spec.ts`, and `tests/unit/sourcePhotos.spec.ts` passed (37 tests).

Commit: `2feefac` — *Ignore Wikidata date noise and exit the photo backfill script.*

## 2. Backup

| Item | Value |
|---|---|
| Path | `/home/bernard/backups/bernardbolter-20261221-1405.sql.gz` |
| Size | 2,776,036 bytes |
| Non-empty | yes |
| `gzip -t` | pass |
| Dump header | PostgreSQL database dump from 17.10 |

Connection was read from the app `.env` (`DATABASE_URL` present; `MIGRATION_DATABASE_URL` absent). Values were not printed.

## 3. Merge and push

Local `main` fast-forwarded `868584d..2feefac` and pushed to `origin/main`.

That fast-forward included:

- `6923eb5` — *Add photo record v2 schema, status, subjects, and pool query.*
- `2feefac` — *Ignore Wikidata date noise and exit the photo backfill script.*

## 4. Pull on the server

`/home/bernard/apps/bernardbolter` was on `main` at `bce09ef`. Pre-existing leftovers were left untouched: modified `tsconfig.json`; untracked `.env.backup-*`, `.next-broken-20260824T152054Z/`, and other untracked files.

`git pull --ff-only origin main` fast-forwarded to `2feefac`.

`package.json` gained two script names only. `pnpm-lock.yaml` did not change. Dependencies were not reinstalled.

## 5. Schema

Ran on the server: `npx tsx src/scripts/add-photo-record-v2-schema.ts`. The script completed and exited.

Read-only confirmation:

| Object | Result |
|---|---|
| New tables | `subjects`, `subjects_locales`, `photo_collections`, `photo_collections_locales`, `source_photos_copies`, `source_photos_crops`, `source_photos_used_in`, `source_photos_rels`, `neighbourhoods_rels`, `photo_collections_rels`, `artworks_ach_source_photo_links` |
| `source_photos` columns | `source_type`, `client_permission`, `client_permission_note`, `phash`, `date_from`, `date_to`, `date_precision`, `sky_room`, `condition_notes`, `hold_state`, `hold_inquiry_ref`, `hold_until` |
| `neighbourhoods` columns | `level`, `parent_id`, `centroid_lat`, `centroid_lng` |
| Photo 3 after schema, before the approved writes | `source_type` empty, date v2 columns empty, `hold_state = none`, `status = available`, `published = false` |

The schema script did not rewrite photo date or source fields.

## 6. Deploy

Ran on the server: `bash scripts/deploy-netcup.sh --with-worker`.

- `git pull --ff-only`: already at `2feefac`
- staging build: compiled, TypeScript finished, 48/48 static pages generated
- Next.js data-cache warnings during prerender (items over 2MB, not cached): `/cv`, `/bio`, `/statement`
- swap and restart succeeded
- health check `http://127.0.0.1:3000/`: first attempt connection refused while the process started, then HTTP 200 after 2s
- previous build kept at `.next-prev`

pm2 after deploy:

| Process | Status |
|---|---|
| `bernardbolter` | online |
| `bernardbolter-worker` | online |

## 7. Live checks

| URL | Status |
|---|---|
| `https://bernardbolter.com/cv` | 200 |
| `https://bernardbolter.com/brandenburger-tor-1899` | 200 |
| `https://bernardbolter.com/studio/login` | 200 |
| `https://bernardbolter.com/api/pool?near=52.5175,13.4020` | 200, body `{"groups":[]}` |
| `https://bernardbolter.com/api/corpus/index` | 200 |

`/api/pool` returning an empty group list is expected: production `neighbourhoods` still has 0 rows, and Photo 3 is unpublished with no object pin.

### pm2 logs

- `bernardbolter` out after restart: Next.js ready; warning that no email adapter is provided
- `bernardbolter-worker` out after restart: field-note poller and pg-boss started
- `bernardbolter-error.log` last write: 21 Dec 2026 14:06 +0100, during schema/Payload startup, before this deploy finished. No new error-log writes after the live checks
- `bernardbolter-worker-error.log` last write: 18 Oct 2026

## 8. Photo 3

Approved writes, applied through Payload so the beforeChange status hook ran. `skipSourcePhotoDerivatives` was set so the afterChange hook would not fill empty `phash` or regenerate derivatives.

### Before

| Field | Value |
|---|---|
| `published` | false |
| `status` | available |
| `sourceType` | empty |
| `approximateDate` | `circa 1860 date QS:P,+1860-00-00T00:00:00Z/9,P1480,Q5727902` |
| `approximateDateYear` | 1480 |
| `dateFrom` | empty |
| `dateTo` | empty |
| `datePrecision` | empty |
| `credit` | `Friedrich Albert Schwartz, Berlin, Schloss, Schlossfreiheit und Schlossbruecke, Foto von Albert Schwartz, 1860.jpg, circa 1860 date QS:P,+1860-00-00T00:00:00Z/9,P1480,Q5727902. public-domain.` |
| `phash` | empty |
| `city` / `neighbourhood` / object pin | empty |
| `updatedAt` | 2026-12-21 13:12:31 +0100 |

### After

| Field | Value |
|---|---|
| `published` | false |
| `status` | available (hook) |
| `sourceType` | commons |
| `approximateDate` | `c. 1860` |
| `approximateDateYear` | 1860 |
| `dateFrom` | 1860 |
| `dateTo` | 1860 |
| `datePrecision` | circa |
| `credit` | `Friedrich Albert Schwartz, Berlin, Schloss, Schlossfreiheit und Schlossbruecke, Foto von Albert Schwartz, 1860.jpg, c. 1860. public-domain.` |
| `phash` | empty |
| `city` / `neighbourhood` / object pin | empty |
| `updatedAt` | 2026-12-21 14:09:26 +0100 |

Title, alt text, creator, licence, source URL, images, pixel size, fits flags, hold, and notes were unchanged.

## 9. Berlin boundaries — waiting for go

Official ALKIS layers from Berlin Open Data / Geoportal Berlin. Native CRS is EPSG:25833. GeoJSON was requested as EPSG:4326.

| Layer | Catalogue | WFS GetFeature |
|---|---|---|
| Bezirke (12) | https://daten.berlin.de/datensaetze/alkis-berlin-bezirke-wfs-ced31d7d | `https://gdi.berlin.de/services/wfs/alkis_bezirke?REQUEST=GetFeature&SERVICE=WFS&VERSION=2.0.0&TYPENAMES=alkis_bezirke:bezirksgrenzen&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326` |
| Ortsteile (97) | https://daten.berlin.de/datensaetze/alkis-berlin-ortsteile-wfs-61bd3084 | `https://gdi.berlin.de/services/wfs/alkis_ortsteile?REQUEST=GetFeature&SERVICE=WFS&VERSION=2.0.0&TYPENAMES=alkis_ortsteile:ortsteile&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326` |
| Landesgrenze (1), for the Berlin city record | https://daten.berlin.de/datensaetze/alkis-berlin-landesgrenze-wfs-07b1347b | `https://gdi.berlin.de/services/wfs/alkis_land?REQUEST=GetFeature&SERVICE=WFS&VERSION=2.0.0&TYPENAMES=alkis_land:landesgrenze&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326` |

Verified 21 Dec 2026: Bezirke 12 MultiPolygons, name in `namgem` (`name` is the code `11000001`); Ortsteile 97 MultiPolygons, name in `nam`, Bezirk from `sch` digits 7–8 (`11000001…` = Mitte); Landesgrenze 1 MultiPolygon, `namlan = Berlin`.

Licence for all three: **Datenlizenz Deutschland – Zero – Version 2.0** (`dl-de/zero-2.0`), https://www.govdata.de/dl-de/zero-2-0. Any use is permitted without restrictions or conditions. Attribution is not required.

## 10. Berlin import

Go received 21 Dec 2026. Slug check before writing: no collisions.

Imported unpublished:

| Level | Count | Slug rule |
|---|---|---|
| city | 1 | `berlin` |
| district | 12 | `bezirk-` + transliterated `namgem` |
| neighbourhood | 97 | transliterated `nam` |

Umlauts kept in names; slugs use ä→ae, ö→oe, ü→ue, ß→ss.

The first neighbour recompute used the old all-pairs full-geometry test. It ran about 30 minutes at 100% CPU and wrote 0 neighbour rows. It was stopped. `neighbourIdsForCity` was then changed:

- same level only; city records get no neighbours
- bbox prefilter padded by 0.0005°
- simplified copies, tolerance 0.0001°, plus a 0.0005° near-touch buffer
- write each record as it goes, with progress logs
- original stored geometry unchanged (`mitte` boundary md5 stayed `a69f26d214c34bd96ce03e2efb181ff5`)

`@turf` is still not in the repo. Simplify and near-touch use the existing `geo.ts` helpers.

Rerun: 110 records in **8410 ms**.

Mitte Ortsteil neighbours: Friedrichshain, Gesundbrunnen, Kreuzberg, Moabit, Prenzlauer Berg, Tiergarten, Wedding.

Photo reassignment updated 0 photos. Photo 3 still has no object pin and no neighbourhood.

Photo 3 `phash` set to `5c786c3776b591f8`. Other Photo 3 fields unchanged except `updatedAt`.

Neighbour fix deployed 21 Dec 2026: backup `/home/bernard/backups/bernardbolter-20261221-1446.sql.gz` (3,761,618 bytes, `gzip -t` pass); `main` `1fff8f1`; deploy `--with-worker`; `/studio/login` 200; Studio `POST /api/studio/neighbourhoods/recompute-neighbours` for Berlin returned 200 `{"updated":110}` in 224327 ms (server log: 209715 ms).

## Deviations

- Photo 3 `credit` was rebuilt by the existing beforeChange hook because `approximateDate` changed. The approved field list did not name `credit`.
- Photo 3 `updatedAt` changed, as on any Payload update.
- The Photo 3 date update used `skipSourcePhotoDerivatives` so empty `phash` stayed empty. A later pass wrote `phash`.
- The first Photo 3 update attempt failed before any write because the one-off script was outside the app tree and could not resolve `dotenv`. The retry from the app directory succeeded. The temporary script was deleted.
- The first neighbour recompute was stopped after writing nothing.
- The first neighbour-algorithm run on production used a temporary copy. The fix was later committed as `1fff8f1` and deployed.
- `docs/corpus/art-official-source-of-truth.md` Part 47 was updated.

No rollback.

## Not done

- Photo 3 object pin not set, so it is not assigned to Mitte.
- This live addendum is written locally and is not yet committed.
