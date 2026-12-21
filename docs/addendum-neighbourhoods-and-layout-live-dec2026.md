# Addendum — Neighbourhoods across cities + Studio layout live on Netcup

*21 Dec 2026. Production is on `b19930b`. Backup, merge, schema, deploy, and the approved SF / Amsterdam / Rotterdam import completed. Live checks ran. `.env` values were not printed.*

## 1. Branch fixes before merge

On `neighbourhoods-and-layout`, after the go:

- `src/scripts/add-neighbourhoods-v2-schema.ts` is non-destructive. It adds `city_id`, copies the enum values, and keeps the old `city` columns on `neighbourhoods` and `source_photos`. `neighbourhoods.city` drops `NOT NULL` so new city records can be inserted while the old enum remains (`amsterdam` is not in that enum). Old columns stay for a later drop.
- Live `main` at `1fff8f1` had `unique: true` on neighbourhood slug and unique index `neighbourhoods_slug_idx`. Lookups by slug still use a slug index. Uniqueness only covered Berlin writes until this code was deployed. Import needs `groot-water` in both Amsterdam and Rotterdam. The unique global index was replaced with a non-unique slug index plus unique `(city_id, slug)`.
- CBS water-only wijken (`water = JA`, including Groot water) import with `hidden = true`. Hidden records stay out of Studio lists by default, the pool, neighbour lists, and pin assignment.

`pnpm generate:types` and `npx tsc --noEmit` passed. Unit tests: `tests/unit/neighbourhoodsV2.spec.ts` (including hidden Groot water), plus `photoCard`, `photoRecordV2`, `sourcePhotos`, `commonsImport`. 55 tests passed.

Commit: `b19930b` — *Add city records, multi-city neighbourhood import, and Studio layout fixes.*

## 2. Backup

| Item | Value |
|---|---|
| Path | `/home/bernard/backups/bernardbolter-20261221-1659.sql.gz` |
| Size | 3,793,372 bytes |
| Non-empty | yes |
| `gzip -t` | pass |
| Dump header | PostgreSQL database dump from 17.10 |

Connection was read from the app `.env` (`DATABASE_URL` present; `MIGRATION_DATABASE_URL` absent). Values were not printed.

## 3. Merge and push

Local `main` fast-forwarded `1fff8f1..b19930b` and pushed to `origin/main`.

That fast-forward included:

- `b19930b` — *Add city records, multi-city neighbourhood import, and Studio layout fixes.*

## 4. Pull on the server

`/home/bernard/apps/bernardbolter` was on `main` at `1fff8f1`. Pre-existing leftovers were left untouched: modified `tsconfig.json`; untracked `.env.backup-*`, `.next-broken-20260824T152054Z/`, and other untracked files.

`git pull --ff-only origin main` fast-forwarded to `b19930b`.

## 5. Schema

Ran on the server, before deploy, while the previous process was still serving: `npx tsx src/scripts/add-neighbourhoods-v2-schema.ts`. The script completed and exited.

Script log included: city_id columns and foreign keys; copy of `city` into `city_id`; `neighbourhoods.city DROP NOT NULL (column kept)`; unique `neighbourhoods_slug_idx` dropped and recreated non-unique; unique `neighbourhoods_city_slug_idx`; `hidden`; old enum columns kept.

Read-only confirmation after the schema, before import:

| Object | Result |
|---|---|
| `neighbourhoods` columns | `city`, `city_id`, `hidden`, `release_state`, `primary_level` |
| `source_photos` columns | `city`, `city_id`, `neighbourhood_override` |
| `neighbourhoods.city` nullable | YES |
| Slug indexes | `CREATE INDEX neighbourhoods_slug_idx ON public.neighbourhoods USING btree (slug)`; `CREATE UNIQUE INDEX neighbourhoods_city_slug_idx ON public.neighbourhoods USING btree (city_id, slug)` |
| Berlin city record | `1 berlin berlin 1 city` |
| Photo 3 | `3 berlin 1 20 false` (`city`, `city_id`, `neighbourhood_id`, `neighbourhood_override`) |
| Neighbourhoods with `city_id` | 110/110 |

## 6. Deploy

Ran on the server: `bash scripts/deploy-netcup.sh --with-worker`.

- `git pull --ff-only`: already at `b19930b`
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

## 7. Import

Cached GeoJSON was copied to `/tmp/nbhd-v2` on the server. Ran: `npx tsx src/scripts/import-neighbourhoods-v2.ts --go`.

| City | Imported | Neighbour recompute | City id |
|---|---|---|---|
| San Francisco | 158 places | 159 records in 1829 ms | 111 |
| Amsterdam | 112 places | 111 records in 1255 ms | 270 |
| Rotterdam | 23 places | 22 records in 446 ms | 382 |

Amsterdam and Rotterdam neighbour counts exclude hidden Groot water. Import log: `Re-assigned 1 photos from object pins.`

Imported records stayed unpublished. Read-only: 0 published rows among San Francisco, Amsterdam, and Rotterdam.

Parkside parent: `district-sunset-parkside` / Sunset/Parkside.

Hidden rows:

| City | Slug | Name | Neighbour rels |
|---|---|---|---|
| amsterdam | `groot-water` | Groot water | 0 |
| rotterdam | `groot-water` | Groot water | 0 |

## 8. Live checks

| Check | Result |
|---|---|
| `https://bernardbolter.com/studio/login` | 200 |
| `https://bernardbolter.com/api/pool?near=52.5175,13.4020` | 200, body `{"groups":[]}` |
| Same near point, containing-boundary lookup on Berlin records | id 20, slug `mitte`, name Mitte |
| Photo 3 | city `berlin`, `city_id` 1, neighbourhood id 20 `mitte` / Mitte, override false, published false, object pin 52.5174, 13.4022 |
| Berlin `recomputeNeighboursForCity` on the server | `{"updated":110,"elapsedMs":4015,"wallMs":4310}` |
| Published source photos | 0 |

`/api/pool` only emits a group when that neighbourhood has published paintable photos. Photo 3 is unpublished, so the group list is empty. The near point still resolves to Mitte.

Counts per city after import (hidden count in the last column):

| City | Level | Count | Hidden |
|---|---|---|---|
| berlin | city | 1 | 0 |
| berlin | district | 12 | 0 |
| berlin | neighbourhood | 97 | 0 |
| san-francisco | city | 1 | 0 |
| san-francisco | district | 41 | 0 |
| san-francisco | neighbourhood | 117 | 0 |
| amsterdam | city | 1 | 0 |
| amsterdam | neighbourhood | 111 | 1 |
| rotterdam | city | 1 | 0 |
| rotterdam | neighbourhood | 22 | 1 |

Total neighbourhood rows: 404. Old `city` columns remain on `neighbourhoods` and `source_photos`. Berlin `city_id` filled: 110/110.

### pm2 logs

- `bernardbolter` out after restart: Next.js ready; warning that no email adapter is provided
- `bernardbolter-worker` out after restart: field-note poller and pg-boss started
- `bernardbolter-error.log` last write: 21 Dec 2026 17:01:32 +0100, during deploy. Tail is the pre-existing Next.js data-cache warnings for `/cv`, `/bio`, `/statement`, plus one `Server Reference ID did not match` entry. No new error-log writes after the live checks
- `bernardbolter-worker-error.log` last write: 18 Oct 2026
- Worker pm2 restart counter is 10, accumulated across earlier deploys. This deploy stopped the worker with SIGINT at 17:01:16 and started it again; it stayed online

## Deviations

- `/api/pool?near=52.5175,13.4020` returned `{"groups":[]}` because production has 0 published photos. Mitte was confirmed as the containing neighbourhood by the same boundary lookup the pool uses.
- The first Berlin recompute timing attempt used `npx tsx -e` and failed on top-level await. A second attempt copied a temp script to `src/scripts/_recompute-berlin-once.ts` with imports resolved from the wrong directory. The retry from `src/scripts/` with `../payload.config.ts` succeeded. The temporary script was deleted.
- Backup header read used `gzip -dc | awk`; `awk` closed the pipe after 12 lines and the pipeline exited 141. `gzip -t` had already passed.
- Schema ran before deploy, so the unique global slug index was replaced while the previous process was still live. That process only wrote Berlin slugs. Lookups by slug continued to use `neighbourhoods_slug_idx`.
- `docs/corpus/art-official-source-of-truth.md` was left as a pre-existing local modification.
- `/tmp/nbhd-v2` remains on the server.

No rollback.

## Not done

- Old `city` enum columns are still on the tables. Drop is a later pass.
- Public neighbourhood pages not built.
- Photo 3 remains unpublished, so it does not appear in the pool.
- This live addendum is written locally and is not yet committed.
