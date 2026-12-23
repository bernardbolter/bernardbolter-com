# Addendum — content fields for History · Is · Neighborhoods (2026-12-23)

Branch: `content-fields`. Production database was read only. Schema script written, not run. Nothing merged, pushed, or deployed.

Pilot painting: `hallesches-tor-1894` (artwork id 36). Main source photo id 4. Neighbourhood id 23 (`kreuzberg`, unpublished).

## Step 0 — what already existed

Checked against the live Payload schema in code and against production (`information_schema` plus public REST). No conflict that needed a decision. Existing fields were reused.

| Item | Already existed? | Where |
|---|---|---|
| `ach.location.colorfulFact` localized text | Yes | `src/collections/Artworks.ts` (was line 2712). Column `artworks_locales.ach_location_colorful_fact` is present. Admin note was “One or two sentences…”; reused and retitled. |
| `colorfulFactSourceUrl` / `colorfulFactSourceName` | No | — |
| `ach.location.keyHistoricalDates[]` with `year`, `event`, `wikiLink` | Yes | `src/collections/Artworks.ts` (was lines 2685–2704). Table `artworks_ach_location_key_historical_dates` has `year`, `wiki_link`; `event` is on the locales table. |
| `kind`, `sourceUrl`, `sourceName`, `sourceType`, `singleSource` on those rows | No | — |
| Collection `now-lines` | No | `src/collections/Lines.ts` is a different Field Notes collection (`lines`). |
| `neighbourhoods.timeZone` | No | — |
| `neighbourhoods.intro` localized | Yes | `src/collections/Neighbourhoods.ts` line 185. Column `neighbourhoods_locales.intro`. |
| `neighbourhoods.video` upload | Yes | `src/collections/Neighbourhoods.ts` line 190. Column `neighbourhoods.video_id`. |
| `videoPoster` / `videoCaptions` | No | — |
| Collection `stories` | No | — |
| Artwork `interview[]` | No | — |
| Public finished painter text | Yes | `makingNote` — see question 9. |
| `ach.revealSlider.photoRect` | No | `ach.hero.heroFields` JSON already carries a `photoRect` — see question 10. |
| Private `storyNotes` / `notes` | No — both were public on published photos | `src/collections/SourcePhotos.ts` lines 384 and 392. Live `GET /api/source-photos?where[published][equals]=true` returned both. |
| Art/Official create of related records | Partial | Commit writes staged fields onto the session’s existing artwork. It does not create `stories` rows. |

Existing timeline rows on `brandenburger-tor-1899` (5) and `cliff-house-1863` (3) still have `year`, `event`, and `wikiLink` only. They were not migrated.

City records in production, all unpublished: `berlin` (1), `san-francisco` (111), `amsterdam` (270), `rotterdam` (382).

## What was added

Additive only. `olderStory` and `newerStory` stay.

**History.** Reused `colorfulFact`. Admin note is now “One surprising sentence about the place. Needs a source.” Added `colorfulFactSourceUrl` and `colorfulFactSourceName`. On each `keyHistoricalDates` row: `kind` (default `event`), `sourceUrl`, `sourceName`, `sourceType`, `singleSource`. Readers use `historicalDateSourceUrl()` in `src/lib/ach/historicalDateSource.ts`: `sourceUrl` when present, otherwise `wikiLink`.

**Is.** New collection `now-lines` (`src/collections/NowLines.ts`). Public read returns active lines only. Matching (artwork, then neighbourhood, district, city, anywhere) is left to the site.

**Neighbourhoods.** Added `timeZone` (IANA, city records only), `videoPoster`, `videoCaptions`. Reused `intro` and `video`.

**Stories.** New private collection `stories` (`src/collections/Stories.ts`). Read requires a signed-in user. Optional; never required to finish a painting.

**Interview.** Private `interview[]` on the artwork (`question`, `answer`, `date`) using `privateFieldAccess`. Also stripped from public SSR by `omitPrivateArtworkCommerceFields`.

**AR.** `ach.revealSlider.photoRect`: `x`, `y`, `width`, `height` (0–1) and `rotation` (degrees, clockwise positive).

**Privacy.** `storyNotes` and `notes` use `privateFieldAccess`. `sourcePhotosAfterRead` also deletes them when the reader is not artist/admin, because some public fetches use `overrideAccess: true`. Studio photo reads pass the signed-in user, so the photo editor still sees both fields. The public `/api/pool` mapper never returned them.

**Art/Official.** New artwork fields are in `fieldCatalog.ts`. ACH session block in `promptBlocks.ts` now follows painter → place → colorfulFact → optional story → read-back. It no longer asks for `olderStory` or `newerStory`. The old rule that the agent never proposes a date is gone.

**Schema script.** `src/scripts/add-content-fields-schema.ts`. Same style as `add-photo-archive-schema.ts`. Does not set city time zones.

Payload types were regenerated (`pnpm generate:types`).

## Question 5 — neighbourhood in one API request

Yes. The painting’s main source photo carries the neighbourhood id.

```bash
curl -sS -g 'https://bernardbolter.com/api/artworks?where[slug][equals]=hallesches-tor-1894&depth=1&limit=1'
```

On the live record that returns `ach.sourcePhotoLinks[0].role = "main"`, `photo.id = 4`, `photo.neighbourhood = 23`.

`depth=2` still returns `neighbourhood` as the number `23`, because neighbourhood 23 is unpublished and anonymous neighbourhood reads currently return no documents (`GET /api/neighbourhoods` total 0). The id is reachable in one request. The neighbourhood document itself is not publicly readable until that record is published. Corpus `/api/corpus/hallesches-tor-1894` does not include the neighbourhood.

A painting’s neighbourhood is not stored on the artwork. It is `source-photos.neighbourhood` on the main `ach.sourcePhotoLinks` row.

## Question 9 — public field for the finished painter text

**`makingNote`.** Public, localized textarea. Admin: “Experiential account of making (first person).” The archive page already shows it as “Making” in `src/components/artwork/Layer3ArtistAccount.tsx`. No new public field was added.

`ach.location.newerStory` is the ACH site’s newer-layer column, not the archive page.

## Question 10 — `heroFields` photoRect and `revealSlider.photoRect`

They are separate stores for two jobs.

- `ach.hero.heroFields` is JSON pasted from `extract_hero_fields.py`. It contains a `photoRect` plus `fields[]` polygons for the homepage hero animation.
- `ach.revealSlider.photoRect` is the new structured group for where the photograph sits in the painting (AR / reveal). Numbers 0–1, plus rotation.

Neither writes the other. Hero extraction stays on `heroFields`. AR placement uses `revealSlider.photoRect`.

## Privacy checks

- Live anonymous `GET /api/source-photos` currently returns `storyNotes` and `notes`. After this code is deployed, field access hides them. The local int test against the current production data, with the new access rules, already omitted both keys.
- Public pool, photo-card keys, and Studio are the consumers. Pool does not emit those fields. Studio is signed-in. Photo-card ingest still accepts them for staff writes.
- `stories` has no reverse join on artworks, so depth 2 on an artwork cannot populate stories.
- `interview` is `privateFieldAccess` and is deleted on public artwork reads.
- Anonymous `GET /api/artworks/versions`, `/api/source-photos/versions`, and `/api/payload-locked-documents` currently return 403.

## Art/Official creating `stories`

The agent cannot create `stories` records. `update_field` stages values onto the session timeline. Commit applies artwork (or event/triptych/episode) patches to the record already linked to the session. There is no create-record tool for arbitrary collections.

To allow it: a create tool (or commit step) that `payload.create`s a `stories` document, staff auth, allowlist entries, and a way to attach `artwork` / `neighbourhood`. Left out of this pass. The session offers to save a story and says it has to be entered in admin for now.

## Tests

`tsc --noEmit`: pass.

New tests: pass.
- `tests/unit/contentFields.spec.ts`
- `tests/int/access-control.int.spec.ts` (anonymous `storyNotes`/`notes` hidden; stories/now-lines/interview skip until the schema script has been run; old timeline rows still read from SQL)

`pnpm test:int`: 933 passed, 1 skipped, 6 failed. The failures are unchanged from `main` and are outside this work:
- `tests/unit/middleware.spec.ts` — cannot resolve `@/lib/cors`
- `tests/unit/getGridItemContainerSize.spec.ts` (2)
- `tests/unit/stagedMedia.spec.ts`
- `tests/unit/mediaPublicUrl.spec.ts`
- `tests/unit/pgboss.spec.ts`
- `tests/unit/artworkPageVerification.spec.ts` JSON-LD Person `sameAs`

Artwork Local API finds on this branch fail until `artworks_interview` exists. Those int tests skip while the table is absent.

Playwright e2e was not run.

## Local schema run

Not run. The connected database is production (SSH tunnel on port 5433). Local Postgres on 5432 is 16.14 and has no `vector` extension; production is 17.10 with pgvector. A schema+data restore into a throwaway local database failed on `CREATE EXTENSION vector` and `transaction_timeout`. There is no usable local copy of this schema.

## Production steps, in order

Wait for go. Do not run these until then.

1. **Backup** the production database.
2. **Pull** `content-fields` onto the server (still without switching traffic if you deploy by branch).
3. **Run the schema script** on production:
   ```bash
   npx tsx src/scripts/add-content-fields-schema.ts
   ```
   Confirm it reports the new columns and tables, and that it does not drop anything.
4. **Deploy** the new code (schema first, then code: artwork reads join `artworks_interview`).
5. **Set city time zones** (production write; not done here):
   - `berlin` → `Europe/Berlin`
   - `san-francisco` → `America/Los_Angeles`
   - `amsterdam` → `Europe/Amsterdam`
   - `rotterdam` → `Europe/Amsterdam`
6. **Checks**
   - Anonymous `GET /api/source-photos?where[published][equals]=true&limit=1&locale=en` has no `storyNotes` or `notes`.
   - Anonymous `GET /api/stories` is denied.
   - Anonymous `GET /api/now-lines` returns only `active: true`.
   - Anonymous `GET /api/artworks?where[slug][equals]=hallesches-tor-1894&depth=1&limit=1` has no `interview`.
   - `brandenburger-tor-1899` and `cliff-house-1863` still return `keyHistoricalDates` with `wikiLink`.
   - `GET /api/corpus/index` unchanged in shape.
   - Studio photo editor still shows story notes and notes when signed in.
   - Admin shows the new fields, `now-lines`, and `stories`.

Stop here and wait for go.
