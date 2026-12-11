# Site overview — bernardbolter.com · 11 Dec 2026

## Summary

1. Git since 25 Nov shows **8 commits only** (10–11 Dec): remakeVersions Model B, image-domain/slug scripts, remake UI/JSON-LD, sister 308 middleware — not a broad Nov→Dec rewrite in git.
2. **Remakes = one published artwork** with `remakeVersions[]`; max `vN` syncs `primaryImage`. Powell (v1–v3) and Lombard (v1–v2) live; sisters draft + 308.
3. **`golden-gate-bridge-1935-v2` is still a separate published work** — remake system not applied; both appear on the homepage.
4. Corpus index: **217** published artworks (was ~220); Tier 4 Powell/Lombard emit schema.org **`hasPart`** (no new `art-official:` term; ns page does not define remakes).
5. Images: host is **`images.bernardbolter.com`** via `NEXT_PUBLIC_IMAGE_DOMAIN`; **0** `media.url` rows contain `r2.dev`; image CDN responses are **`cf-cache-status: DYNAMIC`** with **no `Cache-Control`**.
6. `images.bernardbolter.com/robots.txt` → **404** Cloudflare HTML “Not Found” page.
7. HTML pages emit origin `s-maxage=3600` but **`cf-cache-status: DYNAMIC`** (same family as image edge miss).
8. Sitemap **370** locs; **0** `<image:image>`; sister remake slugs absent; Golden Gate v2 still listed as its own artwork URL.
9. Alt fallback is `primaryImageAltText` → first vision sentence → title/year/medium — **213/217** published works have empty `primaryImageAltText`.
10. Open-item checklist file present as `docs/site-fix-list-2026-11-25.md` (not `docs/site-fix-list.md`); **`docs/quick-wins-2026-11-25-spec.md` missing** — section 6 uses the 25 Nov list only.

*Read-only pass. No code/config/data/infra changes. Live fetches were sequential.*

---

## 1. Changes since 25 Nov

### Git log (`git log --since=2026-11-25`)

Eight commits on `main` (all 2026-12-10 / 2026-12-11):

**Schema / remakes**
- `1023a9f` — Add remakeVersions schema with max-vN primaryImage sync.
- `150e114` — Merge Powell and Lombard remakes onto canonical records.

**Views / components**
- `12737e0` — Add remake thumbs and version-aware magnify on the record column.

**JSON-LD / corpus projection**
- `778ffa5` — Project remakeVersions into Tier 4 JSON-LD as hasPart.

**Images / R2**
- `55cd5e8` — Add R2 domain and slug-canonical image migration scripts.

**Redirects / middleware**
- `f8b0d5e` — Fix remake sister slugs to 308 via middleware.
- `9ce7c8b` — Merge PR #2 (redirect middleware).
- `0f1a1d9` — Merge PR #1 (remake-versions).

Nothing else appears in `git log --since=2026-11-25`. Earlier image-domain / ISR / LCP work is dated **before** 25 Nov in history (e.g. SoT Parts 11–43 dated Oct–Dec in `docs/corpus/art-official-source-of-truth.md`; Part 42 dated 2026-12-10 but the env cutover is documented there rather than as a separate post-25-Nov commit besides `55cd5e8`).

### Migrations / scripts (what they changed)

| Script / action | Evidence | Effect |
|---|---|---|
| `src/scripts/addRemakeVersionsSchema.ts` | commit `1023a9f`; SoT Part 44 | Creates Postgres tables for `rmk_vers` / `rmk_own` (array field `dbName`s). |
| `src/scripts/mergeRemakeVersionRecords.ts --apply` | commit `150e114`; live DB query 11 Dec | Writes `remakeVersions` on Powell/Lombard; sisters → `draft`; redirect rows; ArtSpan re-point (script header). |
| `src/scripts/migrateImageDomainHost.ts` | commit `55cd5e8`; SoT Part 42 | Rewrites stored media hosts toward `images.bernardbolter.com`. |
| `src/scripts/migrateArtworkImageSlugNames.ts` | commit `55cd5e8`; SoT Part 43 | Slug-canonical object keys `{slug}.jpg` + `-400w/-800w/-1200w`. |
| `npm run corpus:build` (Netcup, 11 Dec) | live header `x-corpus-generated-at: 2026-12-11T08:58:15.706Z` on `/api/corpus/powell-street-1895` | Nightly-style artifact includes remake `hasPart`. |

Payload Drizzle interactive push was **not** used for remakes (SQL script path — SoT Part 44 / prior session notes).

---

## 2. The new repeat-works system (remakeVersions)

### Problem (from code + commits)

Sister catalogue records (`…-v1`, `…-v2`) duplicated one physical work across multiple published URLs/catalogue numbers. Model B keeps **one public artwork record**; remakes are versions on that record. Field admin copy: *“Different paintings stay separate artworks.”* (`src/collections/artworks/remakeVersionsFields.ts` L88–90).

### Data model

- **Collection:** still `artworks` only — no new collection.
- **Field:** `remakeVersions` array (`dbName: 'rmk_vers'`), public read / staff write.
- **Per row:** `localId` (`v1`…`vN`, regex in `src/lib/artwork/remakeVersions.ts`), required `image` → `media`, optional `yearCompleted`, `catalogueNumber` (prior number), `medium`, size wholes/fractions, private `currentLocation`, private `ownershipHistory` (`dbName: 'rmk_own'`), `notes`.
- **“Current”:** max numeric `vN` → `primaryImage` in `artworkBeforeChange` (`src/hooks/artworkBeforeChange.ts` L158–183).
- **Original vs remake:** there is no separate “original” document. The published slug is the canonical work; earlier remakes are array rows. First catalogue entry need not use `-v1` in the slug (SoT Part 44).

### Display

| Surface | Behaviour | Evidence |
|---|---|---|
| Timeline / grid / series | One tile per published artwork — **no** remake grouping UI; `src/components/artworks/*` has **zero** `remakeVersions` references. | `rg remakeVersions src/components/artworks` → none |
| Artwork page `/{slug}` | `RemakeVersionsRail`: non-current thumbs; click → Layer0 magnify with caption; hero stays max vN. | `ArtworkPage.tsx` L86–93; `RemakeVersionsRail.tsx` |
| Physical size | Remake magnify uses per-row size if set, else parent artwork size (`remakeVersionsDisplay.ts` L33–54). Shared size utilities — no `object-cover` introduced for remakes. | same file |
| Vision page | Sister `/…-vN/vision` 308 → canonical `/…/vision` when redirect row exists. | live `308` for Powell v2; merge script + redirects |

### Machine side

**Tier 4 example — Powell** (`curl` `/api/corpus/powell-street-1895`, 11 Dec):

- Parent: `@type: VisualArtwork`, `name: Powell Street . 1895`, `image: https://images.bernardbolter.com/powell-street-1895-v2.jpg`
- `hasPart` (3): each `@type: VisualArtwork`, `alternateName` v1|v2|v3, `position` 1–3, `dateCreated`, `artMedium`, `image`, `identifier` PropertyValue `art-official:catalogueNumber`

Relevant projector: `src/lib/jsonld/artworkRemakeVersions.ts` (explicitly **no new art-official: terms** — uses schema.org `hasPart`).

**Corpus index:** `art-official:totalArtworks` / `totalPublished` = **217**; `art-official:generatedAt` = `2026-12-11T08:58:15.706Z`; coverage includes `withVisionAnalysis: 40`, `withSessions: 47`, `reasoningComplete: 34` (artifact). Live Payload `reasoningStatus === 'complete'` on published = **29** (DB script 11 Dec) — artifact vs live disagree; do not collapse without another check.

**Sitemap:** canonical `/powell-street-1895` present; sister paths **absent**. `golden-gate-bridge-1935-v2` still its own loc (homepage hrefs confirm both GG URLs).

**llms.txt:** live file describes five tiers and `art-official:`; **no** mention of remakes/`hasPart` (`curl` `/llms.txt`, 11 Dec).

**art-official.org/ns/:** page fetched 11 Dec — `hasPart` / `remake` strings **absent**; `art-official:` string count **29**. Remake projection uses schema.org `hasPart`, not a custom ns term.

### Catalogue numbers

Prior numbers kept on each remake row (`catalogueNumber`); canonical artwork’s current identity fields updated to max-vN source in merge plan (`mergeRemakeVersionRecords.ts` L77–80 for Powell → `BB-ACH-2018-009`).

### Works using it / unfinished

| Slug | Status | Versions |
|---|---|---|
| `powell-street-1895` | published | v1, v2, v3 |
| `lombard-street-1922` | published | v1, v2 |
| `powell-street-1895-v1`, `-v2`, `lombard-street-1922-v2` | draft + 308 | sisters |
| `golden-gate-bridge-1935-v2` | **still published** | not merged into remakeVersions |

Powell v1/v2 still share media #31 until a distinct photo exists (merge script notes; SoT Part 44). Parent `image` filename still `powell-street-1895-v2.jpg` (legacy object key from the v3 source sister).

---

## 3. Site map

Public App Router pages under `src/app/(frontend)/` (studio/admin omitted from “public catalogue” detail but listed).

| Route | Purpose | Data | Mode | Sitemap | JSON-LD |
|---|---|---|---|---|---|
| `/` | Archive homepage (timeline/grid) | Payload artworks catalogue | `revalidate=3600` | yes | Home graph (`buildHomeJsonLd`) |
| `/[slug]` | Artwork record | `getArtworkForPage` | `revalidate=3600` + middleware HTML cache headers | yes (published) | `VisualArtwork` (+ `VideoObject` when `isVideoArtwork`; Person sibling script) |
| `/[slug]/vision` | Tier 3 vision HTML | artwork + embeddings | `revalidate=3600` | yes if analyses | `art-official:VisionPage` (`visionPage.ts`) |
| `/[slug]/record`, `/sessions`, `/session` | Retired | — | middleware **308** | no | — |
| `/artworks/[slug]` | Legacy path | — | `revalidate=3600` | no (not in sitemap.ts) | not verified this pass |
| `/series/[slug]` | Series | series + works | `revalidate=3600` | yes (15) | not fully typed this pass |
| `/events/[slug]` | Event page | Events | `revalidate=3600` | yes when listed (3) | Event types (`event.ts`) |
| `/sessions`, `/sessions/[sessionId]` | Session crumbs / transcript | Sessions | `revalidate=3600` | list + 47 ids | not fully typed this pass |
| `/bio`, `/bio/entries/[slug]`, `/bio/history/[entryId]` | Bio | Artist / entries | `revalidate=3600` | bio + 7 entries | `Person`, `ProfilePage` (live `/bio`) |
| `/statement`, `/throughlines/[slug]`, `/history/[entryId]` | Statement | Artist / throughlines | `revalidate=3600` | statement + 35 | not fully typed this pass |
| `/cv`, `/contact`, `/datenschutz` | CV / contact / privacy | mostly static + CV data | `revalidate=3600` | cv, contact | not fully typed this pass |
| `/corpus` | Human corpus hub | live | `force-dynamic` | `/api/corpus/index` loc only | — |
| `/art-official/protocol`, `/contract` | Protocol pages | — | `force-dynamic` | no | — |
| `/preview/artwork/[slug]` | Preview | drafts | `force-dynamic` | no | — |
| `/studio/*` | Staff studio | auth | `force-dynamic` | no | — |

**Machine endpoints**

| Endpoint | Role | Mode / notes |
|---|---|---|
| `/api/corpus/index` | Tier 1 (survey via `?depth=survey` Tier 2) | `force-dynamic`; artifact-backed fields; `s-maxage=60` |
| `/api/corpus/{slug}` | Tier 4 | artifact; `?tier=5` → 308 sessions |
| `/api/corpus/{slug}/sessions`, `/api/corpus/sessions`, `/api/corpus/sessions/{id}` | Tier 5 | live |
| `/api/corpus`, `/all`, `/briefing` | other corpus surfaces | `force-dynamic` |
| `/llms.txt` | Agent traversal guide | live `text/plain`; `art-official:`; static file still in `public/llms.txt` on disk; generated route exists **untracked** locally only (`llms.txt/route.ts` not in `HEAD`) |
| `/robots.txt` | Allows major AI bots; declares sitemap | live confirmed |
| `/.well-known/artist-archive.json` | Person stub | live; `url` is `http://` (not https); Wikidata only |
| `/sitemap.xml` | URL list | `force-dynamic` + `revalidate=3600` in file; **370** locs, **0** image entries |

---

## 4. Content model

### Collections (`src/payload.config.ts` L129–163)

| Collection | Purpose (one line) |
|---|---|
| `users` | Auth |
| `media` | Uploads / R2 objects |
| `artists` | Artist singleton-ish docs (bio/statement arrays live here in practice) |
| `practice-knowledge` | Practice notes |
| `series` | Series |
| `lines` | Studio lines |
| `studio-conversations` | Studio chat |
| `pattern-reports` | Pattern reports |
| `episodes` | Studio episodes |
| `capture-presets` | Capture presets |
| `field-notes` | Field notes |
| `campaigns` / `themes` / `queue-items` / `hashtag-tags` / `calendar-days` | Campaign / social planning |
| `finale-scripts` / `segments` / `shots` / `takes` | Episode production |
| `tags` | Tags |
| `art-historical-references` | Structured AR references |
| `people` | People (co-exhibitors etc.) |
| `events` | Exhibitions / talks |
| `image-capture-technologies` | Capture tech vocab |
| `artworks` | Catalogue records — **+`remakeVersions` since 10 Dec** |
| `dcs-capture-photos` | DCS capture journey photos |
| `triptychs` / `small-prints` | Edition-related |
| `sessions` | Cataloguing dialogues |
| `redirects` | Path 308 table — **public read since 11 Dec** (`f8b0d5e`) |
| `ach-neighborhood-sources` | ACH sources |
| `webhook-events` | Webhook log |

**Globals:** `print-set-config`, `art-official-settings`, `neighborhood-commissions`.

### Live counts (11 Dec)

| Metric | Value | Source |
|---|---|---|
| Artworks total | 222 | Payload find |
| Published / draft | 217 / 5 | `status` field |
| With `remakeVersions` | 2 (`powell-street-1895`, `lombard-street-1922`) | Payload |
| Series | 16 DB / **15** sitemap | Payload vs sitemap |
| Events | 47 DB / **3** sitemap | likely `hasPage` filter |
| Sessions | 50 DB / **47** sitemap | completed filter likely |
| Throughlines (sitemap) | 35 | sitemap |
| Bio entries (sitemap) | 7 | sitemap |
| Vision pages (sitemap) | 40 | sitemap + corpus coverage |
| Corpus published | 217 | `/api/corpus/index` |
| Reasoning complete | 34 (artifact coverage) / 29 (live published) | see §2 |
| Complete + empty `intent` | 5 slugs | Payload: `oranienburger-tor-1867`, `altar-of-ignorance`, `space-time`, `nature-vs-nurture`, `mokum-straat` |
| Empty `primaryImageAltText` (published) | 213 | Payload |
| Redirects | 128 | Payload |
| Media total | 362 | Payload |

---

## 5. Images (after the domain move)

### Base URL

- Code: `getR2PublicBase()` ← `process.env.NEXT_PUBLIC_IMAGE_DOMAIN` (`src/lib/media/r2Object.ts` L10–16).
- Netcup `.env` has `NEXT_PUBLIC_IMAGE_DOMAIN` set (key present; value not printed).
- Live HTML/corpus: `images.bernardbolter.com` only on sampled pages (homepage `r2.dev` count **0**; Thinker/Powell corpus images on new host).

### DB `r2.dev`

- `media.url contains "r2.dev"` → **totalDocs 0** (Payload, overrideAccess, allowlist `select`).
- Other collections/fields not exhaustively scanned this pass — **unknown** for non-`url` text blobs; no deliberate exceptions found in `media.url`.

### Live image headers

`curl -sI https://images.bernardbolter.com/the-thinker-800w.jpg`:

- `HTTP/2 200`
- `content-type: image/jpeg`
- `server: cloudflare`
- `cf-cache-status: DYNAMIC`
- **No `cache-control` header**

### Image-domain robots

`curl` `https://images.bernardbolter.com/robots.txt`:

- Status **404**
- Body starts with Cloudflare HTML `<!doctype html>…<title>Not Found</title>`
- `content-type: text/plain;charset=UTF-8` (mismatched with HTML body)

### Alt text fallback (code)

`resolveCatalogueImageAlt` (`catalogueIdentity.ts` L286–309):

1. `primaryImageAltText`
2. else first vision analysis sentence
3. else `title, year, medium` identity line  

Used by timeline/grid `ArtworkImage` / `ArtworkGridImage`. Gallery helper still falls back to title only in one path (`artworkGalleryImages.ts` L72: `primaryImageAltText || title || 'Artwork'`) — **inconsistent** with catalogue helper.

---

## 6. Status of known open items

**Files:** `docs/site-fix-list.md` — **not present**. Used `docs/site-fix-list-2026-11-25.md` (copied 11 Dec).  
`docs/quick-wins-2026-11-25-spec.md` — **not in repo**; quick-wins line items only judged where the fix list is self-contained.

| # | Status | Evidence |
|---|---|---|
| **1.1** Custom image domain | **done** | Live hosts; DB `media.url` r2.dev = 0 |
| **1.2** Alt text | **open** | 213/217 empty `primaryImageAltText`; fallback ≠ `{title}, {artist}, {year}, {medium}` |
| **1.3** Descriptive filenames | **open / decide** | SoT Part 43 chose `{slug}.jpg` instead |
| **1.4** Image sitemap | **open** | sitemap `image:image` count 0 |
| **1.5** ImageObject + og 1200w | **open** | Tier 4 `image` is bare URL string on Powell; SoT still lists §4.2 open |
| **1.6** object-contain similarity | **open** | `ArtworkVisualSimilarityCard.tsx` still `object-cover` |
| **1.7** Embedded metadata | **open / decide** | not re-verified pipeline this pass |
| **1.8** srcSet on artwork/vision | **unknown** | not re-audited DOM this pass (timeline has srcSet per SoT Part 38) |
| **1.9** Image edge cache | **open** | DYNAMIC, no cache-control |
| **1.10** images robots.txt | **open** | 404 HTML |
| **2.1–2.4** Vision discoverability | **done** (per fix list; not re-disputed) | — |
| **3.1–3.2** GSC / Bing | **unknown** | dashboard; not checked |
| **3.3** robots.txt AI bots | **done** | live robots.txt |
| **3.4** Caddy access logging | **unknown** | not SSH-checked this pass |
| **3.5** HTML CF cache | **open** | `/powell-street-1895` DYNAMIC despite `s-maxage=3600` |
| **3.6** not-found DB | **unknown** | code not opened this pass |
| **3.7** Next security patch | **partly** | prod `next` **16.2.9** (`package.json` on Netcup); advisory about 16.4.x is not this line |
| **3.8** Lighthouse | **unknown** | environment |
| **3.9–3.10** CF analytics / pm2 | **unknown** | not verified this pass |
| **4.1** Namespace coverage | **open** | ns page ~29 `art-official:` mentions; corpus emits more terms historically |
| **4.2** well-known https / ULAN / context | **open** | live `url: http://bernardbolter.com`; no ULAN; `@context` schema.org only |
| **4.3** Person sameAs | **unknown** | bio Person script present; sameAs not inspected in depth |
| **4.4** /sessions copy | **open** | live: “Full transcripts are public at the machine endpoint…” |
| **4.5** Escaped-JSON PropertyValue | **unknown** | not re-grepped this pass |
| **4.6** VideoObject | **partly** | code on `HEAD` can emit `['VisualArtwork','VideoObject']`; live Vietnam Tier 4 still `@type: VisualArtwork` only |
| **4.7–4.8** exhibition dual path / Linked Art | **open** | decisions |
| **4.9** dynamic llms.txt | **partly** | live content is current; `public/llms.txt` still on disk; generated route **not in HEAD** |
| **5.x** content items | **open** | not content-audited beyond the 5 empty-intent slugs above |

---

## 7. First impressions (report only)

1. **Wrong-image identity risk remains for search/AI** — domain moved, but no ImageObject, no image sitemap, empty alts on almost all works, image CDN uncached (1.2/1.4/1.5/1.9).
2. **`golden-gate-bridge-1935` + `-v2` both published** — remake model applied inconsistently; homepage links both; corpus has no `hasPart` on v2.
3. **Edge cache miss on both HTML and images** — origin headers exist for HTML; CF still `DYNAMIC`; images lack `Cache-Control` entirely → crawl/TTFB risk (3.5 / 1.9).
4. **Powell image object keys still carry `-v2` suffix** on the current hero while v1/v2 share one file — fine for humans who use the rail, confusing for machines matching filename ≠ remake localId.
5. **llms.txt silent on remakes** — Tier 4 now has `hasPart`; agents reading only llms won’t know.
6. **`/sessions` copy still points at “machine endpoint”** while transcripts are on HTML pages (4.4).
7. **well-known archive stub still `http://`** and thin identity (4.2).
8. **Alt helper inconsistency** — catalogue views use vision-aware fallback; at least one gallery path title-only.
9. **Artifact vs live reasoningComplete counts differ** (34 vs 29) — treat coverage numbers as source-dependent until reconciled.
10. **Uncommitted local WIP** (llms route, JSON-LD helpers, ArtworkPage stash) is **not** live — do not assume Part 41 “generated llms” from SoT is fully deployed as a route.

---

*End of overview. Next phase per Bernard’s plan: high-level review → bug fixing → AEO/search — this file is the pre-review snapshot only.*
