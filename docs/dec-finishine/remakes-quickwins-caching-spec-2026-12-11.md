# Remakes, Quick Wins and Caching — Cursor Spec
## bernardbolter.com · 11 Dec 2026

*Follows `docs/site-overview-2026-12-11.md`. Read alongside `docs/site-fix-list.md` (copy the latest from the Claude project) and `docs/corpus/art-official-source-of-truth.md` (canonical: flag conflicts, don't resolve them).*

**Bernard's decisions (11 Dec):**
- **D6:** `golden-gate-bridge-1935-v2` is the same painting repainted → merge into the remake model.
- **D7:** switch remake JSON-LD from `hasPart` to `workExample` / `exampleOfWork`.
- **D8:** commit the uncommitted local work.

**Working rules for every part:**
- One commit per part (or per sub-part where stated). Report after each: files changed, commands run, verification output.
- Anything that writes to the DB: **back up first, dry-run first, report the dry-run, then apply.**
- Stop and report instead of improvising if something doesn't match this spec.
- Allowlist `select` only. Never edit session transcripts or raw records.
- Don't deploy until Bernard has reviewed the reports. Deploy order is at the end.

---

## Part 0 — Commit the local work-in-progress (D8)

The overview found uncommitted work: a generated `llms.txt/route.ts`, JSON-LD helpers, an `ArtworkPage` stash, possibly more.

1. **Inventory first:** `git status`, `git stash list`, `git diff --stat`. List every changed or untracked file and what it does (one line each). Include stash contents.
2. **Group into logical commits** (e.g. "llms.txt generated route", "JSON-LD helpers", "ArtworkPage …"). Don't make one catch-all commit.
3. **Before committing each group:** `npm run build` and existing tests must pass. If a group doesn't build or is clearly half-finished, **don't commit it**: report what's missing and leave it.
4. **llms.txt:** if the generated route is committed, there must be exactly one source. Remove `public/llms.txt` in the same commit (a static file in `public/` would shadow or conflict with the route). Confirm the route output matches or improves on the current live file. Diff the two and report.
5. **VideoObject:** the overview found `HEAD` emits `['VisualArtwork','VideoObject']` but live Tier 4 for `vietnam-war-in-video-stills` doesn't. Find out why (not deployed? the corpus artifact builder uses a different path?) and report. Fix only if it's this WIP or a one-line wiring issue.

**Do NOT:** squash unrelated changes together; force-push; discard anything without listing it in the report.

---

## Part 1 — Merge Golden Gate into the remake model (D6)

Same procedure used for Powell and Lombard (`src/scripts/mergeRemakeVersionRecords.ts`).

1. **Report the current state** of `golden-gate-bridge-1935` and `golden-gate-bridge-1935-v2`: status, catalogue numbers, years, media, size, events/exhibitions, sessions, vision analyses, throughline/bio links, sameAs, redirects, and any other relations pointing at either record.
2. **Plan (report before applying):**
   - Canonical record: **`golden-gate-bridge-1935`** (slug stays; no `-v1` in the canonical slug, as with Powell).
   - `remakeVersions`: `v1` = the original painting, `v2` = the repainting (currently `-v2`). Each row keeps its own image, year, prior catalogue number, medium and size.
   - The highest `vN` drives `primaryImage` (existing hook). The canonical record's identity fields follow the current version, as the Powell merge did.
   - `golden-gate-bridge-1935-v2` → `draft` + 308 to `/golden-gate-bridge-1935`; also `/golden-gate-bridge-1935-v2/vision` → `/golden-gate-bridge-1935/vision` if a vision page exists.
   - **Re-point relations** from the `-v2` record to the canonical one: events, sessions (`primaryArtwork` / `mentionedArtworks`), throughlines, bio entries, similarity data, anything found in step 1. Vision analyses: decide per the existing Powell/Lombard precedent and say which you followed.
3. **Back up** the DB (same method as the Powell merge), run the script **dry-run**, report, then **apply**.
4. **Verify:** homepage links only `/golden-gate-bridge-1935`; `/golden-gate-bridge-1935-v2` returns 308; the sitemap lists only the canonical URL; the artwork page shows the versions rail with v1.

**Do NOT:** delete the `-v2` record (draft + redirect only); change any catalogue number stored on a version row; merge any other work.

---

## Part 2 — Remake JSON-LD: `hasPart` → `workExample` / `exampleOfWork` (D7)

**Why:** in schema.org, `hasPart` means components (the panels of a triptych). The site has triptychs, where `hasPart` is correct, so using it for remakes collides. Remakes are versions of one work; schema.org's relation for that is `workExample` (work → its examples/versions) and `exampleOfWork` (version → the work).

**Target shape** (canonical artwork, everywhere it's emitted: artwork page JSON-LD *and* Tier 4 corpus):

```json
{
  "@type": "VisualArtwork",
  "@id": "https://bernardbolter.com/powell-street-1895",
  "name": "Powell Street . 1895",
  "workExample": [
    {
      "@type": "VisualArtwork",
      "@id": "https://bernardbolter.com/powell-street-1895#v1",
      "exampleOfWork": { "@id": "https://bernardbolter.com/powell-street-1895" },
      "version": "v1",
      "position": 1,
      "dateCreated": "…",
      "artMedium": "…",
      "width": { "@type": "QuantitativeValue", "value": …, "unitCode": "CMT" },
      "height": { "@type": "QuantitativeValue", "value": …, "unitCode": "CMT" },
      "image": "https://images.bernardbolter.com/…",
      "identifier": { "@type": "PropertyValue", "propertyID": "art-official:catalogueNumber", "value": "BB-…" }
    }
  ]
}
```

- **All versions** go in `workExample`, including the current one (highest `position` = current). Explain this in llms.txt (Part 4), not with a new namespace term.
- Each version gets a stable fragment `@id` (`…#v1`, `…#v2`).
- `width`/`height` only when the row has its own size; otherwise omit (the parent carries it).
- Keep `image` as a URL string for now. `ImageObject` comes in the image spec, applied to parent and versions together.
- **Never emit private row fields** (`currentLocation`, `ownershipHistory`, `notes` if marked private). Check against the field access settings.
- Update `src/lib/jsonld/artworkRemakeVersions.ts` (and wherever the artwork-page JSON-LD builds remakes). **Triptych `hasPart` must stay unchanged**: grep for every `hasPart` emitter and confirm.
- **Rebuild the corpus artifact** (`npm run corpus:build`) after deploy, so Tier 4 reflects the change.

**Verify:** Tier 4 for `powell-street-1895`, `lombard-street-1922`, `golden-gate-bridge-1935` shows `workExample` and no `hasPart`; a triptych record still shows `hasPart`; validator.schema.org parses a Powell page without errors (paste the result).

**Do NOT:** add new `art-official:` terms for remakes; change the remake data model; emit private fields.

---

## Part 3 — Powell images

1. **Hero filename:** the current version's image key is still `powell-street-1895-v2.jpg` although it's v3. Apply the slug-canonical naming from Part 43: the current/primary image → `powell-street-1895.jpg` (+ `-400w/-800w/-1200w`). Version rows: `{slug}-v{n}.jpg`. Use the existing `migrateArtworkImageSlugNames.ts` if it supports this; otherwise report what's needed. **Keep old object keys resolving** (copy, don't move/delete): they may be indexed or in the snapshot.
2. **v1 and v2 share one image (media #31):** don't invent a fix. Report how the rail displays it now. Bernard will supply a separate photo of v1 or v2 later.
3. Check Lombard and Golden Gate follow the same naming after Part 1; report any mismatches.

---

## Part 4 — llms.txt: describe remake versions

In whichever llms.txt source is live after Part 0, add a short paragraph: some works were repainted; each such work has **one** canonical record; versions appear in its JSON-LD as `workExample` entries with `version` and `position` (highest = current), each with its own `#vN` id, date and catalogue number; old version URLs redirect (308) to the canonical work. Plain language, 3–5 lines.

---

## Part 5 — Quick wins

From `claude/quick-wins-2026-11-25-spec.md`, which was never run. One commit each.

| # | Change |
|---|---|
| 5.1 | **`object-contain`** in `ArtworkVisualSimilarityCard.tsx` and `.vision-page__similar-img` (`vision-page.css`). Box size unchanged; letterboxing on the existing background is correct. Don't touch non-artwork images. |
| 5.2 | **Alt text: one helper, identity line first.** Change `resolveCatalogueImageAlt()` to: `primaryImageAltText` → else **`{title}, {artistName}, {year}, {medium}`** (omit missing parts cleanly). `artistName` from the Artist record, **never hardcoded**. Drop the vision-sentence fallback (it's unattributed model text and doesn't identify the work). Route **every** artwork-image surface through it, incl. `artworkGalleryImages.ts` L72 (currently title-only), vision page, similarity cards, magnify, and the remake rail (append ` — version v{n}`). No DB writes. |
| 5.3 | **`/sessions` copy** (index + session pages + meta description): transcripts are on the session pages; JSON is additionally available. Keep the JSON links. If the strings live in CMS data, report instead of editing. |
| 5.4 | **`.well-known/artist-archive.json`**: `url` from the canonical origin config (→ `https://bernardbolter.com`); `@context` as `["https://schema.org","https://art-official.org/ns/"]`; ULAN: add if the Artist record has `ulanUri`, otherwise remove the ULAN claim from llms.txt. Report which. |
| 5.5 | **404 pages** (`not-found.tsx`, `[slug]/not-found.tsx`): wrap `getRandomPublishedArtwork()` in try/catch + ~1.5 s timeout; on failure render without it; keep status 404. |
| 5.6 | **Next.js:** production is **16.2.9**. Report current advisories affecting 16.2.x. If one applies, bump to the latest 16.2.x patch only (no minor/major), build, test. Separate commit, don't deploy without review. |
| 5.7 | **Image-domain robots.txt:** upload a `robots.txt` object to the R2 bucket root with `User-agent: *` / `Allow: /` and `Content-Type: text/plain`. Verify `https://images.bernardbolter.com/robots.txt` returns 200 with that body. |
| 5.8 | **Investigation only: session self-audit content.** The envelope validator rejects `DialogueSelfAudit`. When a session produces self-audit content (`sessionNotes`, `weakPhases`, `blindDescriptionUseful`, `formalContributionAccuracy`, `dialogueRefinementFlag`, `refinementNotes`, agent pre-edit drafts), where is it written? Trace it; check 3 recent completed sessions in the DB; check what Tier 5 emits. Conclude: captured elsewhere, or being lost (since when). No code changes. |

---

## Part 6 — Cloudflare caching (investigation + exact rules; Bernard applies in the dashboard)

**Background:** images (`images.bernardbolter.com`) and HTML both return `cf-cache-status: DYNAMIC`. Cloudflare's default only caches static file types by extension, and **HTML is never cached without a Cache Rule**, regardless of `s-maxage`. Images on the R2 custom domain also have no `Cache-Control` header.

**Cursor's tasks (read-only on Cloudflare; code changes only where stated):**

1. **Check every public HTML route for anything that makes edge caching unsafe:** `Set-Cookie` on anonymous requests, `Vary` headers, `no-store` / `private`, personalised content, preview/draft leakage. Test serially with curl: `/`, an artwork, a vision page, a series page, `/sessions`, a session, `/bio`, `/statement`, a throughline, `/cv`, `/contact`, an event, the 404 page. Report headers per route.
2. **List routes that must never be edge-cached:** `/admin*`, `/studio*`, `/preview*`, `/api/*` except corpus (which has its own existing rule), auth callbacks, anything with `force-dynamic` that is user-specific. Confirm against the route table in the overview.
3. **Images:** check whether R2 objects carry `Cache-Control` metadata. Recommend whether to (a) rely only on a Cache Rule with an edge TTL, or (b) also set object metadata `Cache-Control: public, max-age=31536000, immutable` via the upload pipeline for new uploads (code change in the upload/resize path is OK) and a one-off metadata update for existing objects (**report the plan first; don't run the bulk update without approval**).
4. **Write the exact rules for Bernard to apply**, in Cloudflare's rule-expression syntax, in a section of the report:
   - **Rule A — Images:** hostname `images.bernardbolter.com` → eligible for cache; edge TTL (recommend a value); browser TTL.
   - **Rule B — HTML:** hostname `bernardbolter.com`, excluding the paths from step 2 → eligible for cache; edge TTL "use origin cache-control" (`s-maxage=3600`). Include the cache-key and bypass conditions needed.
   - How to purge after a content change (and whether Payload's existing revalidation hooks should also call the Cloudflare purge API; recommend, don't build).
5. **Afterwards (once Bernard has applied the rules):** verification commands: second request shows `cf-cache-status: HIT` on an image and an artwork page; `/admin` and `/studio` show `BYPASS`/`DYNAMIC`.

---

## Deploy order

1. Part 0 commits (after review) → deploy.
2. Part 1 (DB merge, after dry-run review) + Parts 2–4 → deploy → `npm run corpus:build`.
3. Part 5 commits → deploy (5.6 separately, only if needed).
4. Part 6: Bernard applies the Cloudflare rules → Cursor runs the verification.

## Verification after everything

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://bernardbolter.com/golden-gate-bridge-1935-v2
curl -s https://bernardbolter.com/ | grep -c 'golden-gate-bridge-1935-v2'
curl -s https://bernardbolter.com/api/corpus/powell-street-1895 | grep -c '"workExample"'
curl -s https://bernardbolter.com/api/corpus/powell-street-1895 | grep -c '"hasPart"'
curl -s https://bernardbolter.com/the-thinker | grep -oE 'alt="[^"]*"' | head -3
curl -s https://bernardbolter.com/.well-known/artist-archive.json
curl -s https://images.bernardbolter.com/robots.txt
curl -s https://bernardbolter.com/llms.txt | grep -i -A3 'version'
```
Expected: 308 · 0 · ≥1 · 0 · identity-line alts · https stub · robots rules · remake paragraph.

## Do NOT (whole spec)

- Do NOT delete records, objects or redirects. Draft + 308; copy objects, don't move.
- Do NOT apply DB changes without backup + reported dry-run.
- Do NOT add `art-official:` terms for remakes, or emit private remake fields.
- Do NOT change triptych `hasPart`.
- Do NOT hardcode the artist's name or domain anywhere new.
- Do NOT change Cloudflare settings yourself; write the rules for Bernard.
- Do NOT run bulk R2 metadata updates without approval.
- Do NOT upgrade Next.js beyond the 16.2.x patch line.
- Do NOT use a denylist `select`. Allowlist only.

---

*Spec · 11 Dec 2026 · Part 0 commit WIP · Part 1 Golden Gate merge · Part 2 workExample/exampleOfWork · Part 3 Powell images · Part 4 llms.txt · Part 5 quick wins · Part 6 Cloudflare caching.*
