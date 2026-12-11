# Site Overview — Cursor Prompt
## bernardbolter.com · current-state snapshot · 11 Dec 2026

*Purpose: a factual map of the site as it is now, before the high-level review → bug fixing → AEO phases. Much has changed since the 25 Nov audit (incl. the move to `images.bernardbolter.com` and a new system for repeat works) and not all of it is documented.*

---

## Prompt (paste into Cursor)

```
Produce a read-only overview of bernardbolter.com as it is right now. Change nothing:
no code, config, data or infra edits, no deploys, no restarts. The only file you create
is docs/site-overview-2026-12-11.md.

Every statement needs evidence: file path + lines, a command + relevant output, or a
git commit hash. If you can't confirm something, say so instead of guessing. Use
allowlist queries only (no denylist select). Fetch live pages one at a time, never
in parallel.

Write the report with these sections:

1. CHANGES SINCE 25 NOV
   - git log since 2026-11-25: list commits grouped by area (images, schema/JSON-LD,
     collections/fields, views/components, API/corpus, sessions/Art/Official, infra,
     other). One line each, with hash.
   - Any migrations run (Payload migrations, scripts), with what they changed.

2. THE NEW REPEAT-WORKS SYSTEM (describe in full)
   - What problem it solves, as far as the code and commits show.
   - Data model: collections/fields added or changed, relations (which record is
     the "original", how repeats link to it, what's shared vs per-repeat).
   - How it's displayed: timeline, grid, artwork page, series page. Do repeats
     appear as separate works or grouped? How do physical-size display and
     object-contain apply?
   - Machine side: JSON-LD for an original and a repeat (paste the relevant
     nodes for one real example), corpus API (/api/corpus/index count, Tier 4
     record), sitemap entries, llms.txt mention, any new art-official: terms
     (and whether art-official.org/ns/ defines them).
   - Catalogue numbers: how repeats are numbered.
   - Which existing works now use it (list slugs), and anything that looks
     unfinished or inconsistent.

3. SITE MAP
   - Every public route (from the app directory), with: purpose, data source,
     rendering mode (static/ISR/dynamic), whether it's in the sitemap, whether
     it emits JSON-LD (and which @type).
   - Machine endpoints: /api/corpus/* tiers, llms.txt, robots.txt,
     .well-known/*, feeds.

4. CONTENT MODEL
   - Payload collections and globals, with a one-line purpose each and their key
     relations. Mark anything added or changed since 25 Nov.
   - Current counts (live API where possible): published artworks, drafts,
     series, events, sessions, throughlines, bio entries, works with vision
     analysis, works with reasoningStatus complete, repeat works.

5. IMAGES (after the domain move)
   - Where the image base URL comes from now; count of DB rows still containing
     "r2.dev" (by collection and field), and whether any are deliberate.
   - Live headers for one image on images.bernardbolter.com (cache-control,
     cf-cache-status), and what images.bernardbolter.com/robots.txt returns
     (status code + what is serving that response).
   - Alt text: current fallback logic per view.

6. STATUS OF KNOWN OPEN ITEMS
   Read docs/site-fix-list.md and docs/quick-wins-2026-11-25-spec.md if present.
   For each numbered item, give a current status (done / open / partly / unknown)
   with evidence. If those files aren't in the repo, say so and skip this section.

7. FIRST IMPRESSIONS
   Anything that looks broken, inconsistent between views, half-finished, or
   misleading to a visitor or a machine reader. Short list, most serious first.
   Report only, don't fix.

Keep evidence short: the relevant line, not whole dumps. End with a 10-line
summary at the top of the file.
```

---

## Before running it

Copy `claude/site-fix-list.md` and `claude/quick-wins-2026-11-25-spec.md` from the Claude project into the repo's `docs/` folder, so section 6 has something to check against.
