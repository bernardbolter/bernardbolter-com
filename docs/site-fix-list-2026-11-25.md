# bernardbolter.com — Site Fix List
*Started 25 Nov 2026. Running list from the ChatGPT / Gemini readability tests, the Cursor audit and archive content work. Tick items off as they ship; add new findings in the relevant section.*

*Last updated 11 Dec 2026: image domain switch to `images.bernardbolter.com` verified live (1.1 ✅); two follow-ups found (1.9 edge caching, 1.10 robots.txt on the image domain). Earlier statuses come from the 25 Nov Cursor audit (`docs/audit-2026-11-25-report.md` in the repo; brief: `claude/site-audit-2026-11-25-cursor-brief.md`).*

*Copied into the repo 11 Dec 2026 from the Claude project so Cursor can work against it. Keep this file as the running checklist; Claude project copy stays the drafting surface unless Bernard says otherwise.*

**Plan from 11 Dec:** the site is near completion. Work in three phases: **(1) high-level review** of the whole site to find the kinks → **(2) bug fixing** → **(3) AEO and search** (images, structured data, indexing, the AI test battery).

---

## Priority 1 — Artwork images (identity problem)

**Why:** In a ChatGPT test (25 Nov), the answer about *The Thinker* was accurate, but the image shown was from an eBay listing ("Art Print The Thinker Limited Edition"), not the painting. On an artwork archive, the wrong image next to a correct description is the worst failure, because readers trust the picture first.

**Audit findings (25 Nov):**
- Images were served from `pub-6a869efbfec4404396a52a3b7056bfc7.r2.dev`, with **absolute r2.dev URLs stored in the DB** (345 of 362 media docs on the local Oct 28 dump). Derivatives are built from `NEXT_PUBLIC_IMAGE_DOMAIN` via `getR2PublicBase()` / `publicUrlForObjectKey()` (`src/lib/media/r2Object.ts`, `artworkR2Images.ts`); originals come from `primaryImage.url`.
- JSON-LD `image`, `og:image` and `twitter:image` were bare r2.dev strings, pointing at the original.
- **Zero `<image:image>` entries** in the sitemap; no sitemap index.
- `primaryImageAltText` field exists but is **empty for 216 of 220** published works → alt falls back to the bare title.
- Resize pipeline strips all embedded metadata (`sharp().jpeg({quality:85})` without `withMetadata()`); sRGB profile present.
- Derivatives: 400w / 800w / 1200w. `srcSet` only in the timeline. Largest public image for *The Thinker*: 1020 × 1600 original.

| # | Fix | Status |
|---|---|---|
| 1.1 | **Custom image domain + URL migration** → **`images.bernardbolter.com`** (plural). | ✅ 11 Dec. Verified live: 0 `r2.dev` on `/the-thinker`, `/api/corpus/index` and `sitemap.xml`; `og:image` = `https://images.bernardbolter.com/the-thinker.jpg`; new domain serves 200 `image/jpeg`; old r2.dev URLs still resolve (snapshot safe). Still to confirm in Cursor: DB rows containing `r2.dev` = 0, or a list of deliberate exceptions. |
| 1.2 | **Alt text.** Backfill `primaryImageAltText`; fallback `{title}, {artistName}, {year}, {medium}` instead of the bare title, incl. the vision page and similar-work thumbs. (Fallback is in the quick-wins spec, Part 2.) | ☐ |
| 1.3 | **Descriptive file names** (`bernard-bolter-{slug}-{year}-{w}w.jpg`). Would mean a second URL change now that 1.1 has shipped; probably not worth it. | ☐ — DECIDE (leaning no) |
| 1.4 | **Image sitemap**: `<image:image>` per artwork URL (primary + alternate views), on the new domain. | ☐ |
| 1.5 | **`ImageObject` in JSON-LD** (`contentUrl`, `width`, `height`, `encodingFormat`, `creator` → `/bio#person`, `caption`, `creditText`, `copyrightNotice`). Consider the 1200w derivative for `og:image` instead of the original. | ☐ |
| 1.6 | **`object-cover` → `object-contain`** in `ArtworkVisualSimilarityCard.tsx` and `.vision-page__similar-img` (`vision-page.css`). Quick-wins Part 1. | ☐ |
| 1.7 | **Embedded metadata.** Decide: write creator / copyright / title (IPTC/XMP) into originals, and `withMetadata()` (or explicit metadata) on derivatives. | ☐ — DECIDE |
| 1.8 | **`srcSet` on the artwork page and vision page** (400/800/1200 already exist). | ☐ |
| 1.9 | **Images aren't cached at Cloudflare's edge.** `images.bernardbolter.com/the-thinker-800w.jpg` returns `cf-cache-status: DYNAMIC` and **no `cache-control` header**. Every image request goes to R2. Fix: a Cloudflare Cache Rule for `images.bernardbolter.com` (eligible for cache, long edge TTL), and/or set `Cache-Control: public, max-age=31536000, immutable` as object metadata on upload (derivatives are content-addressed by name, so long caching is safe; if an image is ever replaced under the same name, purge it). | ☐ — new 11 Dec |
| 1.10 | **`images.bernardbolter.com/robots.txt` returns an HTML page** (`<!doctype html>…`), not a robots file. Crawlers will most likely treat it as "no rules", but it's unclean. Fix: upload a `robots.txt` object to the bucket root: `User-agent: *` / `Allow: /`. Check what's serving that HTML (a Cloudflare error page? a Worker? the site's 404?) and the status code. | ☐ — new 11 Dec, small |

**Re-check after 1.9 / 1.10:**
```bash
curl -sI https://images.bernardbolter.com/the-thinker-800w.jpg | grep -iE 'HTTP/|cache-control|cf-cache-status'
curl -sI https://images.bernardbolter.com/the-thinker-800w.jpg | grep -iE 'cf-cache-status'
curl -s -o /dev/null -w '%{http_code}\n' https://images.bernardbolter.com/robots.txt
curl -s https://images.bernardbolter.com/robots.txt
```
Expected: second request shows `cf-cache-status: HIT`; a `cache-control` header present; robots.txt returns `200` with plain-text rules.

*Note for shell use: zsh treats `#` as text unless `setopt interactivecomments` is on. Paste commands without trailing comments.*

**Reality check after all Priority 1 fixes:** a Google Images search for `"The Thinker" Bernard Bolter` should show the painting (allow 2–4 weeks for re-indexing).

---

## Priority 2 — Vision analyses discoverable

**Audit result: the site side is done.** All four items had already shipped.

| # | Fix | Status |
|---|---|---|
| 2.1 | Visible HTML link on artwork page ("View all analyses →" → `/[slug]/vision#analyses`) | ✅ already live |
| 2.2 | JSON-LD `art-official:visionPageUrl` + `art-official:visionAnalyses` | ✅ already live |
| 2.3 | `llms.txt` describes Tier 3 vision pages | ✅ already live |
| 2.4 | Tier 3 in `tierMap` (`/{slug}/vision`) | ✅ already live |
| 2.5 | **Rule:** never present vision text without model + date attached | rule |

- *The Thinker* has **one** vision analysis (DB and page agree), so ChatGPT's count was correct.
- 40 works have vision analyses; all 40 vision pages are in the sitemap.
- **Remaining issue is on ChatGPT's side:** it found the vision page through search and said it didn't follow the artwork-page link, even though the link exists. Track this in the test series, not as a site fix.

---

## Priority 3 — Indexing, performance and monitoring

| # | Fix | Status |
|---|---|---|
| 3.1 | **Google Search Console**: verify the domain, submit the sitemap, check indexed and excluded pages, URL Inspection on `/the-thinker`. | ☐ |
| 3.2 | **Bing Webmaster Tools**: the same. | ☐ |
| 3.3 | robots.txt allows all crawlers incl. major AI bots; sitemap declared. | ✅ confirmed |
| 3.4 | **Caddy access logging** is still unverified, and was off in September. Without it there's no owned record of crawler visits. Needs SSH on Netcup. | ☐ VERIFY |
| 3.5 | **Deep HTML routes are slow**: session/bio pages 16–50 s TTFB under load; many timeouts under a parallel fetch. HTML returns `cf-cache-status: DYNAMIC` despite `s-maxage=3600`, so Cloudflare isn't caching it. Crawl risk even though URLs are valid. Likely the same root cause family as 1.9 (no Cache Rule making the content eligible). | ☐ — needs investigation (audit pass 2, Part C3) |
| 3.6 | **`not-found.tsx` (and `[slug]/not-found.tsx`) query the DB** (`getRandomPublishedArtwork()`), so 404s fail when the DB is slow or down. Quick-wins Part 5. | ☐ |
| 3.7 | **Next.js security patch**: local dev shows an advisory for 16.4.0 → 16.4.6. Check the production version. Quick-wins Part 6. | ☐ VERIFY |
| 3.8 | **Lighthouse**: blocked because the laptop runs Node 20.12; Lighthouse needs ≥22.19. Upgrade Node or use PageSpeed Insights in the browser. | ☐ |
| 3.9 | AI-crawler 5xx paths (Sept 2.7): needs Cloudflare analytics. | ☐ VERIFY |
| 3.10 | pm2 workers crash loop (Sept 3.2) and the embeddings service (Sept 3.4): needs SSH. | ☐ VERIFY |

---

## Priority 4 — Schema, identity and copy

| # | Fix | Status |
|---|---|---|
| 4.1 | **Namespace coverage**: `art-official.org/ns/` defines ~12 terms; the corpus emits 29+. Diff first, then define or rename. Don't add terms just to close the diff. | ☐ OPEN since Sept |
| 4.2 | **`.well-known/artist-archive.json`**: `http://` → `https://`; add ULAN or stop claiming it in llms.txt; add the archive namespace to `@context`. Quick-wins Part 4. | ☐ |
| 4.3 | **Person node identity**: `/bio#person` has **no `sameAs`**; `alternateName` only "Bernard John Bolter IV". Add Besco and MC Bernard, plus `sameAs` (Wikidata, ULAN if any, Instagram, TikTok/YouTube, later Artbunker). | ☐ |
| 4.4 | **`/sessions` copy is stale**: "Full transcripts are public at the machine endpoint…". The transcripts are on the pages. Quick-wins Part 3. | ☐ |
| 4.5 | **Escaped-JSON relations**: `buildArtworkJsonLd.ts` still `JSON.stringify`s objects into `PropertyValue.value`. | ☐ |
| 4.6 | **Video works** typed `VisualArtwork` only (e.g. `/vietnam-war-in-video-stills`); add `VideoObject`. | ☐ |
| 4.7 | **Dual exhibition paths**: `Artworks.exhibitionHistory` still exists next to `Events.artworks`. | ☐ — decide which is authority |
| 4.8 | **Linked Art remapping (Schema Phase 2)**: not started; its own session. | ☐ |
| 4.9 | **`llms.txt` is a static file** (`public/llms.txt`). It's correct now, but drifted once before; consider a dynamic route. | ☐ — optional |

Already fixed since September (no action): creator as full Person on artwork pages · privacy fields absent from anonymous API · `artism:` gone from llms.txt · sitemap deep layers added (373 URLs: 220 artworks, 40 vision, 47 sessions, 15 series, 3 events, 7 bio entries, 35 throughlines, corpus index) · sitemap/corpus count mismatch resolved (both 220) · `reinforcingSessions` accepted by the importer · sessions-audit conflict check + enum validation in `applyAgentTool.ts` · `/record` retired (308 → artwork page) · image domain moved off r2.dev (11 Dec).

---

## Priority 5 — Archive content and structure

| # | Item | Status |
|---|---|---|
| 5.1 | **"From painted sky to orbit" throughline: amend the Skate City wording.** Current: "personally known, lived spots". Artist's correction: places he grew up with inside skate culture, some skated, most known through its images and lore. Add a dated revision note; don't overwrite silently. | ☐ |
| 5.2 | **Catalogue vs stream** (decided 25 Nov, spec to write). Finished works stay in the catalogue, with a minimal role field (`work` / `study` + `studyFor`). Sketches, process, studio, installs and museum visits go into a **stream**: dated posts with Instagram-level effort and richer JSON-LD (`SocialMediaPosting`, `about`/`mentions` → works, `dateCreated` vs `datePublished`), posted on the site first then cross-posted (POSSE). A post can be promoted to a catalogue record. Open: name, mobile posting route, scope, cross-posting. | ☐ — decisions, then spec |
| 5.3 | **Skate City: vision analysis + Art/Official session.** No vision analysis yet; the thin record lets outside AIs fill gaps. | ☐ |
| 5.4 | **Log the outside AI readings** as dated corpus readings / project events (format in `claude/ai-readability-test-battery.md` §7). | ☐ |
| 5.5 | **5 works marked `reasoningStatus: complete` with empty intent.** Reclassify, or add intent. | ☐ — DECIDE per work |
| 5.6 | **Almadinat Alearabia**: catalogue `BB-MEG-2021-001` vs `dateCreated: 2022`. Which is right? Don't renumber without deciding. | ☐ — DECIDE |
| 5.7 | **Vision prompt spec header**: `vision-analysis-prompt-spec.md` still says "FROZEN — A-1.0", but blindness was retired 17 Sep (A-2.0). Update the header and changelog. | ☐ — doc edit |
| 5.8 | **Multi-artist direction** (decided 25 Nov): one installation per artist; generic core + registered **series extensions** (fields, display, JSON-LD, session prompts) + minimal theme tokens; physical-size display and `object-contain` not themeable. Audit pass 2 Part D maps the gap. | ☐ — after audit pass 2 |

---

## Decisions needed (Bernard)

- **D1 — Self-audit content.** Live code *rejects* `DialogueSelfAudit` in the envelope; `agentModel` lives on Sessions and is projected at Tier 5 read. **Open question:** when a session produces self-audit content, where is it written now? If nowhere, it's still being lost at export. Quick-wins Part 7 investigates.
- **D2 — `galleryReference` / `galleryText`** are readable on the anonymous API (values null on the sample) but listed as forbidden for envelope writes. Are they meant to be public?
- **D3 — Embedded image metadata** (1.7) and file renaming (1.3).
- **D4 — Almadinat catalogue/date** (5.6) and the 5 complete-without-intent works (5.5).
- **D5 — Stream**: name, posting route, scope, cross-posting (5.2).

---

## Outside AI test series

Full battery: `claude/ai-readability-test-battery.md` (10 works, 5 prompts each + artist-level, scored 0–2 on 7 dimensions). Run in phase 3.

- [x] Skate City, critical reading (ChatGPT, 25 Nov): live retrieval confirmed; the arc was condensed from the throughline (an echo, not independent); the imprecise archive wording was repeated faithfully.
- [x] Vision page discovery, The Thinker (ChatGPT, 25 Nov): found via search when asked; labelling understood; count (1) correct.
- [~] Unprompted visual description, The Thinker (ChatGPT, 25 Nov): used the vision analysis but blurred attribution; **wrong image (eBay)**. Check whether the Rodin pose is actually in the painting.
- [ ] Baseline run of the full battery (ChatGPT + Gemini).
- [ ] Re-run 2–4 weeks after Priority 1 fixes ship (watch image identity especially).

---

## Specs and briefs from this round

- `claude/quick-wins-2026-11-25-spec.md`: Parts 1–7 (status unknown as of 11 Dec; check with Cursor)
- `claude/site-audit-pass2-cursor-brief.md`: read-only coverage, UX, a11y, caching, portability
- `claude/ai-readability-test-battery.md`: outside AI test protocol
