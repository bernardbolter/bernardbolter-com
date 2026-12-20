# Addendum — Photo archive Phase 1 live on Netcup

*20 Dec 2026. Production is on `69eec5a`. Schema applied, originals folder created, `GOOGLE_MAPS_EMBED_KEY` present, deploy complete, live checks passed.*

## 1. Backup

| Item | Value |
|---|---|
| Path | `/home/bernard/backups/bernardbolter-20261220-1600.sql.gz` |
| Size | 2,799,890 bytes |
| Non-empty | yes |
| `gzip -t` | pass |
| Dump header | PostgreSQL dump from database version 17.10 |

Connection was read from the app `.env` (`DATABASE_URL` present; `MIGRATION_DATABASE_URL` absent). Values were not printed.

## 2. Merge and push

Local `main` fast-forwarded `1d1803d..69eec5a` and pushed to `origin/main`.

New `main` commit: `69eec5a` — *Add the photo-archive schema and retire the empty neighborhood-sources collection.*

`tsc --noEmit` passed on that commit.

The fast-forward also included three commits that were already on `photo-archive-schema` and not previously on `origin/main`: `a8ba609`, `ea4cbb5`, `2307d62`.

Local uncommitted WIP was stashed as `wip-before-photo-archive-live` before the merge.

## 3. Pull on the server

`/home/bernard/apps/bernardbolter` was on `main` at `1d1803d`. Pre-existing leftovers were left untouched: modified `tsconfig.json`; untracked `.env.backup-*`, `.next-broken-20260824T152054Z/`, and other untracked files.

`git pull --ff-only origin main` fast-forwarded to `69eec5a`.

`package.json` changed. `pnpm` was not on `PATH`. `corepack pnpm@10.15.0 install --frozen-lockfile` completed. Installed Next.js is `16.5.1`.

## 4. Schema

`npx tsx src/scripts/add-photo-archive-schema.ts` completed.

Created: enums for source-photo city/licence/use/status and neighbourhood city; tables `source_photo_originals`, `neighbourhoods`, `neighbourhoods_locales`, `source_photos`, `source_photos_locales`; `artworks_rels.source_photos_id`; locked-document rel columns.

Dropped, after the empty-count guard: `ach.neighborhoodCommission.neighborhoodSource`, `ach_neighborhood_sources_locales`, `ach_neighborhood_sources`.

Read-only confirmation:

- tables present: `source_photos`, `source_photo_originals`, `neighbourhoods` (plus locales)
- column present: `artworks_rels.source_photos_id`
- `ach_neighborhood_sources` is gone

## 5. Originals folder

`/home/bernard/data/source-photos` — owner `bernard`, group `bernard`, mode `775`. pm2 processes `bernardbolter` and `bernardbolter-worker` run as `bernard`.

## 6. API key

First check and the first recheck: `GOOGLE_MAPS_EMBED_KEY` **absent**. Deploy stopped.

After **done**: `GOOGLE_MAPS_EMBED_KEY` **present** and non-empty. Value was not printed.

| Name | Server `.env` |
|---|---|
| `GOOGLE_MAPS_EMBED_KEY` | **present** |
| `SOURCE_PHOTOS_ROOT` | absent |

`SOURCE_PHOTOS_ROOT` does not need to be set explicitly. The app defaults to `~/data/source-photos`, which exists and is owned by the pm2 user.

The current repo does not reference `GOOGLE_MAPS_EMBED_KEY` in application code. The live prompt still required the name to be present before deploy.

## 7. Deploy

Ran on the server: `bash scripts/deploy-netcup.sh --with-worker`.

- `git pull --ff-only`: already up to date at `69eec5a`
- staging build: compiled, TypeScript finished, 48/48 static pages generated
- Next.js data-cache warnings during prerender (items over 2MB, not cached): `/cv`, `/bio`, `/statement`
- swap and restart succeeded
- health check `http://127.0.0.1:3000/`: first attempt connection refused while the process started, then HTTP 200 after 2s
- previous build kept at `.next-prev`

pm2 after deploy:

| Process | Status | User |
|---|---|---|
| `bernardbolter` | online | bernard |
| `bernardbolter-worker` | online | bernard |

## 8. Live checks

| URL | Status | Notes |
|---|---|---|
| `https://bernardbolter.com/cv` | 200 | CV page rendered |
| `https://bernardbolter.com/brandenburger-tor-1899` | 200 | Real artwork route. `/artworks/brandenburger-tor-1899` 308s here |
| `https://bernardbolter.com/api/source-photos?limit=1` | 200 | `totalDocs: 0`, `docs: []` |
| `https://bernardbolter.com/api/neighbourhoods?limit=1` | 200 | `totalDocs: 0`, `docs: []` |
| `https://bernardbolter.com/studio` | 307 → `/studio/login?from=%2Fstudio` | Login page 200 |

DCS regression pages, all 200: `/basel-switzerland`, `/venice-in-the-middle`, `/stern-grove-1`, `/yugograd`.

Corpus index after deploy: HTTP 200, `art-official:totalArtworks` 238, `art-official:totalPublished` 238.

### pm2 logs

After the new processes started at 16:12:55 Europe/Berlin:

- `bernardbolter` out: Next.js ready; warning that no email adapter is provided
- `bernardbolter-worker` out: field-note poller and pg-boss started; same email-adapter warning
- `bernardbolter-error.log` last write: 16:12:22, before the new process started. No new error-log writes after the live checks
- `bernardbolter-worker-error.log` last write: 18 Oct 2026

Between the schema drop and the deploy, the previous build logged `column artworks.ach_neighborhood_commission_neighborhood_source_id does not exist` (8 times). Those writes stopped before the new process started. Artwork pages returned 200 after deploy.

## Deviations

`--with-worker` was passed so both named processes restarted after the `.env` change. No other deviations. No rollback.
