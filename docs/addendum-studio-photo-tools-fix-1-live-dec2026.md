# Addendum — Studio photo tools fix pass 1 live on Netcup

*21 Dec 2026. Production is on `bce09ef`. Backup, merge, deploy, and source-photo derivative backfill completed. Live checks passed. `.env` values were not printed.*

## 1. Backup

| Item | Value |
|---|---|
| Path | `/home/bernard/backups/bernardbolter-20261221-1348.sql.gz` |
| Size | 2,804,440 bytes |
| Non-empty | yes |
| `gzip -t` | pass |
| Dump header | PostgreSQL database dump |

Connection was read from the app `.env` (`DATABASE_URL` present). Values were not printed.

## 2. Merge and push

Local WIP was stashed as `wip-before-studio-photo-tools-fix-1-live`.

Local `main` fast-forwarded `130dc25..bce09ef` and pushed to `origin/main`.

New `main` commit: `bce09ef` — *Add source-photo cards and 800/1200 web derivatives.*

That fast-forward also included `c76a8b8` — *Clean Commons photo import and restyle the studio photo editor.*

## 3. Pull on the server

`/home/bernard/apps/bernardbolter` was on `main` at `130dc25`. Pre-existing leftovers were left untouched: modified `tsconfig.json`; untracked `.env.backup-*`, `.next-broken-20260824T152054Z/`, and other untracked files.

`package.json` did not change. Dependencies were not reinstalled.

## 4. Deploy

Ran on the server: `bash scripts/deploy-netcup.sh --with-worker`.

- `git pull --ff-only`: fast-forwarded to `bce09ef`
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

## 5. Live checks

| URL | Status |
|---|---|
| `https://bernardbolter.com/cv` | 200 |
| `https://bernardbolter.com/brandenburger-tor-1899` | 200 |
| `https://bernardbolter.com/studio/login` | 200, Studio Login form present |
| `https://bernardbolter.com/studio/photos` | 307 → `/studio/login?from=%2Fstudio%2Fphotos` |

### pm2 logs

- `bernardbolter` out after restart: Next.js ready; warning that no email adapter is provided
- `bernardbolter-worker` out after restart: field-note poller and pg-boss started
- `bernardbolter-error.log` last write: 21 Dec 2026 13:37:14 +0100, before this deploy. No new error-log writes after the live checks
- `bernardbolter-worker-error.log` last write: 18 Oct 2026

## 6. Web-size backfill

Ran on the server:

```bash
npx tsx src/scripts/backfill-source-photo-derivatives.ts
```

| Photo | Result |
|---|---|
| id 3, `source-photo-3-web.jpg` | generated `400w`, `800w`, `1200w`; skipped none |

CDN after backfill, all HTTP 200 `image/jpeg`:

| URL | Bytes |
|---|---|
| `https://images.bernardbolter.com/source-photo-3-web.jpg` | 773,076 |
| `https://images.bernardbolter.com/source-photo-3-web-400w.jpg` | 24,809 |
| `https://images.bernardbolter.com/source-photo-3-web-800w.jpg` | 108,844 |
| `https://images.bernardbolter.com/source-photo-3-web-1200w.jpg` | 262,667 |

Photo 3 remains `published = false`, `web_image_id = 394`. The backfill wrote R2 derivatives only. The Payload process stayed open after the summary line and was stopped after the result was recorded.

Summary: `{"total":1,"processed":1,"skipped":0,"errored":0,"dryRun":false,"force":false}`

## Deviations

`--with-worker` was passed so both named processes restarted. No other deviations. No rollback.
