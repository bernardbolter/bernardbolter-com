# Addendum — Studio photo page live on Netcup

*21 Dec 2026. Production is on `b5b2234`. Backup, commit, push, pull, and deploy completed. Live checks ran. `.env` values were not printed.*

## 1. What went live

After `b19930b`, the Studio photo page fixes landed in three earlier deploys, then this crop removal:

- `7b7fe7c` — City save uses the city record id; Street View write/reload helpers; Depicts search UX; nearby Wikidata route.
- `3d3f250` — Nearby Wikidata queries POST to the Query Service.
- `a3bb7fb` — Street View form state stays intact through Save and reload. Photo 3 holds pano `JiJzrSJXSmtXU3kJ_Ft6nw`, heading 148, pitch −9, fov 75.
- `b5b2234` — Crop tool removed from the Studio photo page. Studio save, `photoDataFromInput`, and `sourcePhotosBeforeChange` no longer write `crops`. The `crops` column stays until the next schema cleanup. Placement on the canvas lives on the painting `photoRect`.

## 2. Backup

| Item | Value |
|---|---|
| Path | `/home/bernard/backups/bernardbolter-20261221-1858.sql.gz` |
| Size | 5,620,801 bytes |
| Non-empty | yes |
| `gzip -t` | pass |
| Dump header | PostgreSQL database dump |

Connection was read from the app `.env` (`DATABASE_URL` present; `MIGRATION_DATABASE_URL` absent). Values were not printed.

## 3. Commit, push, pull, deploy

Local commit `b5b2234` — *Remove Studio source-photo crops and stop writing the field.* Pushed to `origin/main`. Server `/home/bernard/apps/bernardbolter` fast-forwarded `a3bb7fb..b5b2234`.

Ran on the server: `bash scripts/deploy-netcup.sh --with-worker`.

- `git pull --ff-only`: already up to date at `b5b2234`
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

## 4. Live checks

| URL | Status |
|---|---|
| `http://127.0.0.1:3000/studio/login` | 200 |
| `https://bernardbolter.com/studio/login` | 200, Studio Login form present |

Live static chunks no longer contain `Draw crop`, `Crop aspect`, or `Draw the crop on the main image`.

### pm2 logs

- `bernardbolter` out after restart: Next.js ready in 358ms; warning that no email adapter is provided
- `bernardbolter-worker` out after restart: field-note poller and pg-boss started
- `bernardbolter-error.log` last write: 21 Dec 2026 18:45:31 +0100, before this deploy. No new error-log writes after the live checks
- `bernardbolter-worker-error.log` last write: 18 Oct 2026

## 5. Crops

Studio photo pages no longer show Crop aspect or the crop drawing tool. The unused `crops` field remains on `source-photos` and is hidden in admin. Drop it in the next schema cleanup.

`docs/corpus/art-official-source-of-truth.md` was left as a pre-existing local modification. `docs/addendum-photo-record-v2-live-dec2026.md` was left untracked.

No rollback.
