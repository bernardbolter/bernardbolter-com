# Art/Official — Source of Truth
*The one place to check when a spec doc and live behavior might disagree. Supersedes `art-official-field-source-of-truth.md` and `art-official-flow-source-of-truth.md` — both fully absorbed below; stop maintaining those two separately.*

> **2026-10-12 — Protocol + import contract moved to generated/versioned pages.**
> For session conduct and paste rules use
> [`/art-official/protocol`](https://bernardbolter.com/art-official/protocol) and
> [`/art-official/contract`](https://bernardbolter.com/art-official/contract)
> (also inlined in [`/api/corpus/briefing`](https://bernardbolter.com/api/corpus/briefing)).
> Dry-run: `POST /api/art-official/validate`. This SoT remains the **dated
> discrepancy log** between specs and live behaviour — not the session paste
> source. Strip any instruction here that says to paste `reasoningStatus`
> (derived; F1). Coverage counts come from the nightly artifact, not prose.

**For Cursor:** validate against the live Payload schema and report discrepancies here. Do not silently "fix" mismatches by picking one side — flag them back for a decision.

> **2026-12-24 — Protocol text moves to the database (branch `studio-protocol-tab`, not yet live).**
> After go, the live protocol is the `protocol-versions` row with status `live`.
> `/art-official/protocol`, corpus files, briefing, and the admin assistant read that row.
> If the database cannot be read, they use the protocol from the last corpus build.
> `protocolDocument.ts` no longer holds the prose. Older protocol and session-flow files
> are listed in `docs/addendum-studio-protocol-tab-dec2026.md` and were not deleted.


## Purpose and governing rule

This is the bridge between three things that drift independently if nobody watches them: the **spec docs** (what's written down), the **live schema/behavior** (what Payload/Cursor actually does), and the **dialogue** (what Art/Official actually asks, in which session step).

When a session-to-Payload paste fails, or a chat session surfaces a discrepancy, check here first rather than guessing. **Bernard is the final arbiter** when a spec and live schema genuinely disagree on intent. Cursor reports discrepancies rather than resolving unilaterally. This doc is never authoritative over `art-official-dialogue-spec.md` or `artist-archive-schema-final.md` themselves — it's an index between them, not a replacement for either.

**Every entry is dated. Nothing gets deleted — resolved entries stay, marked resolved, as a permanent log.** A correction "decided" but never propagated into the actual spec file is not resolved — see the dimension-field example below, which sat "corrected" in a decision doc for a day without ever reaching the table it was correcting. Don't repeat that: when something's decided here, either fix the target spec file in the same sitting, or leave the entry clearly marked "decided, not yet propagated."

---

## Part 1 — Session step → field map (Artwork fields)

| Step | Field(s) | Type | Confirmed or Inferred | Notes |
|---|---|---|---|---|
| 2. Blind description | `firstImpression` | longText | confirmed (artist's own words) | Private session field, never public. **Not** the agent's own reading — see Part 5, R1. |
| 4. Light acknowledgment | *(no field write)* | — | — | Conversational only |
| 5. Small facts | `title`, `yearCreated`, `yearCompleted`, `medium`, `support`, `widthWhole`, `heightWhole`, `dimensionUnit`, `series` | text/number/relation | confirmed | **Corrected 2026-07-23:** was `widthMm`/`heightMm` — those stay computed/readOnly via hook, never written directly. Read-back only if already stubbed. |
| 5. (auto, on dimension entry) | `sizeTier` | select | confirmed always-asked | **Corrected 2026-07-23:** always asked directly, never silently inferred |
| Analysis (background, step 3) | `dominantColors`, `paintedFieldColors`, `compositionalNotes`, `orientation`, `movementTags`, `styleTags`, `subjectTags`, `genreTags`, `periodTags`, `visionAnalyses` | various | inferred | Normally fires silently on upload via the automated pipeline. **As of 2026-07-24, this standalone pipeline step is retired** — vision analysis now happens as part of the artwork reasoning session itself. See Part 5, R2. **See Part 9 for the unresolved integration gap this created.** |
| 6. Deep interpretive | `intent` | longText | confirmed | Never inferred from image alone |
| 6. Deep interpretive | `makingNote` | longText | confirmed | Distinct from intent — experience of making |
| 6. Deep interpretive | `directInspiration` | **textarea** | confirmed | **Corrected 2026-07-23:** was `text` — session answers run to full paragraphs, doesn't fit a single-line field |
| 6. Deep interpretive | `intentVsOutcome` | longText | confirmed | Only asked after `intent` is established |
| 6. Deep interpretive | `artHistoricalContext`, `artHistoricalReferences` | longText / array | confirmed | Completed across steps 6 and (if needed) 7. **`artHistoricalReferences` may be staged as a structured array** (RE-RESOLVED 2026-07-27) — prose still rejected; see Part 6 |
| 6. Deep interpretive | `consciousRejections` | longText | confirmed | Never asked directly — synthesized from negative-space answers |
| 6. Deep interpretive | `seriesContext`, `workContext` | longText | confirmed | Where this sits in the series/practice arc. **`workContext` should never carry exhibition history** — see Part 4, events linking |
| 7. Where has this lived | `currentLocation` | **group: `{ category, locationDetail }`** | confirmed | **Corrected 2026-07-23:** nested group. **Updated 2026-07-28:** `category` includes `unknown` for confirmed-unknown / unlocated. **Skip entirely** if `isOriginalTier` edition |
| 7. Where has this lived | `provenanceConfidenceLayer[]` | array of `{claim, evidenceBasis, confidenceLevel}` | confirmed (claim) / inferred (confidenceLevel) | One array entry per discrete claim. **ALLOWED for chat + envelope (2026-07-28)** — see Part 6 |
| 7. Where has this lived | `ownershipHistory[]` | json array | confirmed | **ALLOWED for chat + envelope (2026-07-28)** with the provenance cluster |
| 7. Where has this lived | `provenanceOriginKnown` | boolean | confirmed | **ALLOWED** (stage with provenance cluster when chain is/isn't traceable) |
| 7. Where has this lived | `salesRecord` | **json** (transaction array) | confirmed | **Corrected 2026-07-23:** type is `json`, not `longText` — doc was wrong, not schema. Always private, blocked from chat-envelope writes — see Part 6 |
| 7. Where has this lived | `insuranceValue`, `insuranceValueDate` | number/date | confirmed | Private, blocked from chat-envelope writes — see Part 6 |
| 7. Where has this lived (edition works) | `hasEditions`, plus `ownershipRegistry[]` **or** `dcs.editionTiers[]` **or** `megacities.print.editions[]` | see Part 3 | confirmed 2026-07-24; path corrected 2026-12-14 | Which array depends on series — see Part 3, do not guess |
| 7. Where has this lived (exhibition history) | `events[]` relation | relation, hasMany | confirmed | **Never free-text `workContext`.** See Part 4 |
| 8. Formal re-ask | `secondDescription` | longText | confirmed | Distinct from step 4 — the real comparison happens here |
| 9. Abstract-proposal | `proposedAbstracts[]` → `bio-timeline` or `statement-throughlines` (plural, envelope key) | array | confirmed | Only genuine cross-work patterns, not restatements. See Part 2 for the naming fork on singular vs. plural |
| 10. Session close | `condition`, `conditionNotes`, `framing` | text | confirmed | |
| 11. Confirmation (agent-generated, reviewed not asked) | `descriptionShort`, `descriptionLong`, `conceptualKeywords`, `formalContributionAssessment` | text/longText/array | inferred, artist-reviewed | Agent drafts, shown for edit — never committed unreviewed |
| 11. Confirmation | `reasoningStatus` | select | inferred, guarded | Only set to `complete` after all other writes in the batch succeed — never as a side effect. Guard is partial by design: within one bundled write, not across separate `writes[]` entries — see Part 2 |

---

## Part 2 — Import envelope shapes

Three distinct envelopes. Do not conflate them.

### 2a. Vision analysis envelope (separate from Art/Official sessions)
```json
{
  "slug": "artwork-slug",
  "analyses": [
    { "text": "...", "model": "claude-sonnet-5", "date": "2026-07-23" }
  ]
}
```
- `slug` top-level, one artwork per upload. Array key is `analyses`, NOT `visionAnalyses` (that's the Payload field name, not the import key). Entries accept exactly three fields — no others.

### 2b. Multi-collection session envelope (Art/Official sessions)
```json
{
  "sourceSessionRef": "session-id-or-slug",
  "writes": [
    { "collection": "artworks", "slug": "the-thinker", "operation": "set", "fields": { "...": "..." } },
    { "collection": "bio-timeline", "operation": "append", "entry": { "...": "..." } },
    { "collection": "statement-throughlines", "operation": "append", "entry": { "...": "..." } }
  ]
}
```
- `operation: "set"` — idempotent, safe to re-paste. `operation: "append"` — requires idempotency guard (skip if same `sourceSessionRef` + identical `text` already exists).
- Each `writes[]` entry succeeds/fails independently — **never atomic**.
- `reasoningStatus: complete` is its own guarded final write, never bundled with fields that could fail.
- **Naming fork, resolved 2026-07-23:** envelope `collection` key is `statement-throughlines` (**plural**). The Session record's own field for a single item stays singular (`statement-throughline`). Using singular as a `collection` key silently fails.
- **Validation, resolved 2026-07-23:** `.strict()` Zod validation shipped on vision, `artwork-fields`, and envelope schemas including nested entries — unknown/misspelled keys now reject with a named error instead of silently stripping.
- **`artwork-fields` and the `{ items: [...] }` batch wrapper** — confirmed real 2026-07-23, same `.strict()` validation. Codebase's importer schema files are the authoritative shape reference for these two — not duplicated here, to avoid drift.
- **UI copy, resolved 2026-07-28:** Studio Archive multi-collection panel hint now names all four destinations including `sessions` (was a copy mismatch only — execution already accepted sessions).

### 2c. Sessions collection — RESOLVED 2026-07-24
`"collection": "sessions"` is a valid envelope discriminator. Upsert by `sessionId` with `operation: "set"`. Shape:
```json
{ "collection": "sessions", "operation": "set", "sessionId": "...", "fields": { "sessionType": "artwork", "status": "completed", "primaryArtwork": "...", "mentionedArtworks": [], "firstImpression": "...", "secondDescription": "...", "proposedAbstracts": [], "sessionNotes": "...", "messages": [{ "role": "user", "content": "…" }] } }
```
`sessionType` shorthand: `artwork` → `artwork-cataloguing`, `statement` → `artist-statement`, `event` → `event-enrichment`, `system-design` → `system-design` (live Payload values also accepted). When the same paste includes a dependent `statement-throughlines` / `bio-timeline` write with matching `sourceSessionRef`, **sessions writes run first** regardless of array order. Full task: `cursor-task-sessions-import-bridge.md` (implemented).

---

## Part 3 — Edition / print tier shape

**Confirmed 2026-07-24, corrects `print-data-architecture-reference.md`'s description of tier attachment** (that file is read-only from chat — this section is the authoritative correction until someone applies it to the source doc directly):

| Work type | Path for edition size + copies |
|---|---|
| Non-DCS / non-Megacities (e.g. ACH giclée) | `ownershipRegistry[]` — fully inline, `editionSize` field, no relation to a separate tiers record |
| Digital City Series | `dcs.editionTiers[]` (size field: `totalEditionSize`) |
| Megacities | `megacities.print.editions[]` (size field: `editionSize`; **not** `megacities.editionTiers[]`) |

- Always set top-level `hasEditions: 'none' | 'limited' | 'open'` alongside whichever array is used. On Megacities, `hasEditions` and `printAvailable` are derived on save from `megacities.print.editions[]`.
- DCS/Megacities tiers link to `Series.editionTiers[]` by a `seriesTierKey` string matching that record's `tierKey` — **no direct relationship field** exists between them. Series tiers may set `editionType: open | limited` (default limited); open tiers leave `editionSize` null.
- Size field on DCS tab rows is `totalEditionSize`. Size field on Megacities print rows is `editionSize`. `editionSize` inside `ownershipRegistry[]` is unchanged.
- **No `printedCount` field anywhere.** Printed copies = `copies[].length`. Unprinted is implied by edition size − copies.length for limited tiers, never stored as empty rows.
- `claimStatus` enum: `unclaimed | claimed-pending | claimed-confirmed | artist-held | sold-secondary`.

---

## Part 4 — Events linking from Artwork sessions

- Exhibition history writes to the `events[]` relation on Artworks — **never** to `workContext` free text. (`workContext` free-text exhibition mentions were a known, real bug — caught twice: The Thinker session's "exhibited at Vesuvios," and would have recurred with Herbstsalon im Frühling without the manual catch.)
- `search_events` / `create_event_stub` / `link_artwork_to_event` tools: **RESOLVED 2026-07-24** — wired in Art/Official artwork sessions. Spec: `events-artwork-session-linking-addendum.md`.
- **`coExhibitors` uses `person` relations, not `{ name }` inline objects.** Confirmed 2026-07-24 by Cursor while applying the Herbstsalon im Frühling merge. `events-intake-spec.md` Section 1.3 still describes the stale inline-object shape — **not yet propagated**. **This rule's scope (narrow vs. broad application) was tested and confirmed broad on 2026-07-31 — see Parts 8 and 10.**
- One-off fix script `src/scripts/fix-duplicate-herbstsalon-event.ts` — **committed** as a reusable reference for the Herbstsalon merge.

---

## Part 5 — Session flow process notes

**R1. The two "blind acts" are distinct, and were being conflated.** Confirmed 2026-07-24, flagged directly by the artist after recurring confusion. There are two separate blind acts: the **artist's** pre-upload blind text (`firstImpression`, artist-authored, before seeing the image) and the **agent's** blind vision analysis (spec A-1.0, agent-authored, image-only). The agent repeatedly said "your blind vision" when `firstImpression` was meant. **Not yet propagated** into `session-flow-revision-brief.md` itself — logged here as the correction to make.

**R2. Standalone blind vision-analysis pipeline step is retired**, per artist decision 2026-07-24 ("that was just an idea to populate the art but didn't work"). Vision analysis now happens inside ordinary artwork reasoning sessions instead of a separate automated blind pass. `vision-analysis-prompt-spec.md` (A-1.0) should be marked superseded in its own header — **not yet done**. **This retirement created a real integration gap, surfaced and unresolved as of 2026-07-31 — see Part 9.**

**R3. Retroactive `firstImpression` capture** — if the artist volunteers descriptive material before the formal four-question pre-upload ritual begins, capture it as `firstImpression` retroactively rather than forcing a redundant re-ask. Confirmed as the right handling live, 2026-07-24. **Not yet propagated** into `session-flow-revision-brief.md` Part 2.

---

## Part 6 — Fields blocked from chat-envelope writes, by design

Not a bug — intentional friction for private financial fields. These require the artist's own act in Payload admin, never a session-to-envelope paste:
- `salesRecord`, `askingPrice`, `listingCurrency`
- `insuranceValue`, `insuranceValueDate`

**Policy change 2026-07-27:** `artHistoricalReferences` is **allowed** for chat + Studio envelope writes as a **structured array** only (`[{ name, matchStrategy, relevanceNote? }]`). Prose/string values remain structurally rejected (Brandenburger Tor bug fix). Import fuzzy-matches or creates `ArtHistoricalReferences` records. See `docs/historicalReferences/addendum-art-historical-references-staging-2026-07-27.md`.

**Policy change 2026-07-28:** `ownershipHistory`, `provenanceConfidenceLayer`, and `provenanceOriginKnown` are **allowed** for chat + Studio envelope writes (where-has-this-lived beat). Manual audit later is fine; financial fields stay locked.

Separately, **career-stage gating** means some fields sit dormant/empty until `Artist.careerStage` (`studio | market | institutional`, defaults to `studio`) advances: Market tier unlocks `salesRecord` auction entries, `auctionHouse`, `auctionEstimateHistory`, `resaleDelta`, `consignmentDetails`, `galleryReference`; Institutional tier additionally unlocks `loanHistory` full context, `authenticationRecord`, `institutionalDependencyRecord`, `validationFlowRecord`. A dormant field is not a bug — but if a dormant field is showing up as an agent-asked question at Studio tier, that is a bug (tier filter not applied).

---

## Part 7 — Addendum log, 2026-07-28

Merged from `docs/art-of-additions/art-official-source-of-truth-addendum-2026-07-28.md`. Items marked **needs decision** are left open — do not silently resolve. Same-sitting propagations noted inline.

### 7.1 New session type

- **`system-design`** added to `sessionType` enum (collection, routing, admin UI, kickoff, prompt override, envelope importer). `commitTarget('system-design') → 'no-record-write'` — never stages artwork/bio/statement fields. Used for sessions that design archive infrastructure itself rather than cataloguing a work. Confirmed low-frequency/exceptional — minimal enablement only.

### 7.2 Sessions collection — new fields (confirmed live)

| Field | Type | Notes |
|---|---|---|
| `primaryArtwork` | relation → artworks | The artwork a session is cataloguing. Empty for non-artwork sessions. |
| `mentionedArtworks` | relation → artworks, hasMany | Every other artwork referenced during a session. Deliberately kept **separate** from `primaryArtwork`, not a combined array with a role flag — enables direct queries like "every session that ever mentioned Towers." |
| `secondDescription` | textarea | The formal re-ask response (session-flow step 8), distinct from `firstImpression` (step 2). |
| `proposedAbstracts` | array `{targetCollection, text, status}` | Abstracts proposed during session close, before being written to bio-timeline/statement-throughlines. |
| `sessionNotes` | textarea | **Correct field name** — not `notes`. An earlier manual envelope paste failed on this exact confusion (2026-07-28). |

### 7.3 Multi-collection import envelope (confirmed live behavior)

- One envelope, `writes[]` array, can bundle `artworks` (`set`), `bio-timeline` (`append`), `statement-throughlines` (`append`), and `sessions` (`set`) in a single paste.
- For `sessions` writes: `sessionId` is a **top-level property of the write object**, not nested inside `fields`. (`artworks` writes use `slug` the same way.)
- Writes are independent/non-atomic — one failing write does not block others in the same batch.
- `append` operations are idempotent on `sourceSessionRef` + identical text — re-pasting after fixing one section will not duplicate already-saved appends.
- `reasoningStatus: complete` is a guarded write — confirmed via test (2026-07-28) that it does not apply when a prior field write in the same `set` operation fails.
- **Ordering is real:** `sessions` writes execute before `bio-timeline`/`statement-throughlines` (`orderEnvelopeWrites`), because those appends validate against an existing `sourceSessionRef`. If the `sessions` write fails, dependent appends correctly report "Session not found" — downstream failure, not a separate bug; does not mean sessions must be pasted separately in normal operation.
- **UI copy mismatch — resolved same sitting 2026-07-28:** Studio Archive panel hint now includes `sessions` (was naming only artworks + bio + throughlines).

### 7.4 Field allowlist for Art/Official envelope/chat writes

**As of 2026-07-28 (commit `05d90dc`):**

| Field | Status |
|---|---|
| `currentLocation` | allowed |
| `ownershipHistory` | **allowed** (changed 2026-07-28 — was forbidden) |
| `provenanceConfidenceLayer` | **allowed** (changed 2026-07-28 — was forbidden) |
| `provenanceOriginKnown` | allowed (was never on the forbidden list) |
| `askingPrice`, `listingCurrency`, `salesRecord`, `insuranceValue`, `insuranceValueDate`, `galleryReference`/`galleryText` | forbidden — financial/commerce, admin-only by deliberate policy |
| `artHistoricalReferences` | **allowed** as structured array only (RE-RESOLVED 2026-07-27) — prose/string values still rejected |
| `loanHistory`, `exhibitionHistory` | forbidden as free-text paths — exhibitions go through Events tools instead |

**Open item, needs decision:** whether `loanHistory` specifically (a work going out to an institution temporarily) should be reconsidered separately from `exhibitionHistory` — raised in passing 2026-07-28, not acted on, low priority.

**Known gap:** `reinforcingSessions` (on `statementThroughlines`: `{session, reinforcementNote}`) is **not yet recognized by the envelope importer's validator** — a paste including it fails with "Unrecognized key." Only matters once a second session corroborates an existing throughline; not yet fixed.

### 7.5 Bio & Statement capture layer

**Confirmed already implemented prior to 2026-07-28** (repo scan, not built new this session): `bioTimelineEntries`, `statementThroughlines`, `historicalBios`, `historicalStatements` on Artist singleton; display via `StillBeingWritten`; JSON-LD live (`generateBioJsonLd.ts`, `generateStatementJsonLd.ts`).

**Not yet done:** eval-style review of the "load-bearing abstract" threshold — judgment call on generated content, not unit-testable. No live review yet.

### 7.6 Corpus tier system

- Tier 1 index (`/api/corpus/index`) live with filters: `series`, `yearFrom`/`yearTo`, `status` (`reasoningStatus`), `hasVisionAnalyses`. `similarTo` not yet implemented — future work per originating brief.
- **Correction propagated 2026-07-28:** `corpus-tier-system-brief.md` Part 3 previously said "latest wins" (`visionAnalyses[last]`). Live behavior is **`preferredVisionAnalysis()`** — higher-tier models outrank Moondream regardless of recency. Brief wording corrected to match code (not the reverse).
- CLIP coverage (215/216 claimed) **not runtime-verified** — DB connection unavailable when checked 2026-07-28. Needs a live check.

### 7.6b Corpus API refresh after session-import (standing note, 2026-07-28)

**`/api/corpus` has its own regeneration trigger — it does not piggyback on individual page ISR.**

| Layer | Behavior |
|---|---|
| Corpus JSON APIs (`/api/corpus`, `/api/corpus/index`, `/api/corpus/{slug}`, sessions) | `dynamic = 'force-dynamic'` — always built from live Payload, never a multi-hour ISR snapshot |
| Dedicated trigger | `revalidateCorpusFeed()` — called from artwork afterChange, session afterChange, and Studio `revalidateArtworkPaths` |
| What the trigger does | `revalidateTag('corpus')` + path bust + Cloudflare purge of corpus feed URLs |
| HTML artwork pages (`/{slug}`, vision, record) | Separate ISR path via `revalidateArchive` / page tags — can look “live” even when an old corpus snapshot was stuck; that split was the bug |

No manual corpus rebuild after a successful artworks paste. If an external crawler still sees stale JSON, check CDN (`s-maxage=60`) first; origin should already be current.

### 7.7 Reasoning-text embedding (corpus brief Part 5.1)

- Follow-up brief: `docs/art-of-additions/reasoning-text-embedding-followup-brief.md`.
- Scaffolding landed (schema fields, generate/persist helpers, backfill script, similarity column, precedence tests) with OpenAI-compatible `text-embedding-3-small` / `vector(1536)` as the initial target.
- **Decision changed / paused 2026-07-28:** Bernard wants a self-hosted/local model path (e.g. Ollama) eventually, consistent with CLIP/DINOv2/Moondream. **Ollama swap not implemented.** Column migration (empty `vector(1536)` + metadata columns + enum value) **has been run on prod** — may need revisiting if a different local dimension is chosen later.
- **Explicitly paused:** no backfill; wait until meaningfully more of the 216 artworks have real Art/Official reasoning text.

### 7.8 Timeline multi-marker system

- First pass implemented per `timeline-multi-marker-brief.md` build order (data layer → bio markers → static two-point throughline connectors → historical markers), committed 2026-07-28 (`d5e2098`), **deployed** same day; **visual review with Bernard still pending** — further polish blocked on that review.
- Throughline connectors render **only when exactly 2 linked artworks resolve** in the current timeline (`Timeline.tsx`, strict `length !== 2`) — a 3+-artwork throughline (e.g. The Thinker candidate) renders as nothing, silently. Documented first-pass scope limit, not a bug. Extending to 3+ is a known follow-up trigger.
- Private (`visibility: 'private'`) bio/throughline entries excluded from the public timeline marker feed.

### 7.9 Session-flow revision (A2/A3/A4)

- Prompt-logic changes in `promptBlocks.ts` per `session-flow-revision-brief.md`: light-acknowledgment guard, formal re-ask → `secondDescription`, mandatory where-has-this-lived (Events tools, not `workContext`).
- Eval rubric scaffolding exists (`session-flow-transcript-eval-rubric.md`); **no live admin transcript eval has been run yet.** Biggest open item blocking full confidence in the new flow.

### 7.10 The Thinker (BB-OGP-1993-005) — first artwork under partial new-flow discipline

Session run manually in Claude chat (**not** Payload admin — so this does **not** count as a live A2/A3/A4 prompt eval). Full session shape completed: blind description, acknowledgment, small facts, deep interpretive, where-has-this-lived (including now-allowed ownership/provenance fields), formal re-ask, two abstracts accepted. All four envelope writes (`artworks`, `bio-timeline`, `statement-throughlines`, `sessions`) confirmed **saved** 2026-07-28, `reasoningStatus: complete`.

---

## Part 8 — Events cataloguing: first real test case (Mediamatic 2009 / ArtSpan 2017)

**2026-07-31.** First two Event records run through a live Q1–Q4 dialogue (per `art-official-events-dialogue-spec.md` Part 3.4), conducted in chat rather than through the not-yet-built `/api/art-official/event-chat` route. Full content in `events-mediamatic-artspan-spec.md`. This section logs what the test case surfaced.

**Numbering note (merge 2026-07-31):** Chat-side reading copy (`docs/events/art-official-source-of-truth-MERGED.md`) numbered this block as Part 7. The repo already had **Part 7 = 2026-07-28 addendum** (§7.1–7.10). Events narrative lives here as **Part 8** so that addendum is not overwritten. Cross-refs in the reading copy that said "see Part 7/8" for events/vision map to **Parts 8/9** here.

**Discrepancy found and resolved — `coExhibitors` shape mismatch.** The two Event records were initially drafted using `coExhibitors` as plain `{ name }` inline objects, reverting to the stale shape Part 4 above already flagged as corrected to `person` relations on 2026-07-24. **Resolved same session, 2026-07-31:** Bernard confirmed the `person`-relation treatment should apply broadly — not narrowly to direct collaborators only. Both Event records now use `{ person, role }` throughout, and two new fields were added to accommodate participants who aren't co-exhibitors in the strict sense:
  - `jurors` — for named jury/selection panels (ArtSpan Selections 2017 jury: six named jurors, full list in `events-mediamatic-artspan-spec.md` Part 6.2)
  - `otherParticipants` — for other real, named people present at the event who neither showed work alongside the artist nor judged it (Mediamatic's other Pecha Kucha presenters that night)
  Thirteen `Person` records needed creating (list in `events-mediamatic-artspan-spec.md` Part 6.2) — dedup against existing Person records first per the same cross-reuse principle already governing Tags. **`Ransom & Mitchell` duo modeling — resolved 2026-07-31, see Part 10.3** (two Person records + two `coExhibitors` rows; no new schema).

**Sessions collection extended for event enrichment; first real content.** Two Session records drafted (Part 6 of `events-mediamatic-artspan-spec.md`), same `artistRecord` / `artism:DialogueSelfAudit` split as Artwork sessions. Both run as a single continuous chat dialogue rather than the specced two-phase Phase A (Haiku research) / Phase B (Sonnet reasoning) split — authority-URI lookups happened earlier in the same conversation via ordinary `web_search`/`web_fetch`, then were treated as already-confirmed context going into the Q1–Q4 sequence. Functionally equivalent to a completed Phase A, but not structurally separated as one. Flagged in both records' `dialogueRefinementFlag` as worth a decision once the real route is built: whether the hard phase boundary is worth the added complexity, given this simpler single-pass shape produced clean results.

**FLAG — `sessionType` naming (do not silently resolve):** Spec/dialogue often say `sessionType: 'event'`. Live Payload enum value is **`event-enrichment`**. Envelope shorthand maps `event` → `event-enrichment` (Part 2c). Seeded sessions use `event-enrichment`. Spec files that still say bare `'event'` as the stored value are stale relative to schema.

**Tier 5 corpus access was artwork-only; extended to Events.** Draft in `events-mediamatic-artspan-spec.md` Part 7 proposed `GET /api/corpus/[slug]?tier=5`. **Superseded by the live implementation — see Part 10.1:** real path is `GET /api/corpus/[slug]/sessions`, resolving event slugs against `Events` / `eventRecord`. Same field-split rule (`artistRecord` / `artism:DialogueSelfAudit`, `completed`-only) and same cache-invalidation pattern (`corpus-caching-spec.md`) — scoped to `event-${slug}` instead of `artwork-${slug}`.

**FLAG — chat-session-import-bridge status:** Reading copy said the bridge was still not started and transcripts needed manual paste. **Corpus Part 2c already marks Sessions envelope import RESOLVED 2026-07-24.** Separately, these two event sessions were seeded via `src/scripts/seed-mediamatic-artspan-events.ts` + `src/scripts/data/mediamaticArtspanSessionTranscripts.ts` (verbatim Part 6 text), not via Studio envelope paste. Do not collapse those two facts: envelope target exists; this intake used the seed path.

**`Artist.nameLegal` (not `legalName`).** Full name of record, `Bernard John Bolter IV`, distinct from `name` (`Bernard Bolter`), which stays the sitewide working name. Only the CV page print header reads `nameLegal`; every other page continues reading `name`. Reason: the ArtSpan 2017 gala page itself lists the artist under the full legal name — the CV entry needs a way to acknowledge that without the whole site switching names (ArtSpan CV line also uses the parenthetical `(listed as Bernard John Bolter IV)`). Full addendum in `events-mediamatic-artspan-spec.md` Part 3. **FLAG:** Spec/reading copy often say `Artist.legalName` / "Not yet built." Live field is **`nameLegal`**, confirmed built and used by CV print header. Naming mismatch is flagged, not silently aliased in schema.

---

## Part 9 — Vision analysis: integration gap since the automated pipeline was retired

**2026-07-31, surfaced during the Mediamatic/ArtSpan events work but applies to Artwork cataloguing sessions specifically.**

**The gap:** `art-official-consolidated-session-flow-spec.md` Step 3 still instructs the agent to fire `trigger_image_analysis` "silently in the background" on image upload, to populate `dominantColors`, `paintedFieldColors`, `compositionalNotes`, `orientation`, and the tag fields (`movementTags`/`styleTags`/`subjectTags`/`genreTags`/`periodTags`). That instruction refers to the standalone automated pipeline — **already confirmed retired** by Part 5, R2 above ("vision analysis now happens inside ordinary artwork reasoning sessions instead of a separate automated blind pass"). R2's replacement was never given a mechanical instruction: nothing tells the agent *when*, within an ordinary session, to actually look at the image and generate this content itself. Result, confirmed live in the most recent chat-run cataloguing session: these fields sat unpopulated until the artist had to ask for them at the end, rather than the agent producing them proactively and early, the way the old pipeline used to guarantee.

**Proposed fix, not yet applied to `art-official-consolidated-session-flow-spec.md` itself:** Step 4 (Light acknowledgment) is the natural home for this — it already runs immediately after image upload, before the deep interpretive conversation begins. Add an explicit instruction: at Step 4, in addition to the light acknowledgment text shown to the artist, the agent generates `dominantColors`, `paintedFieldColors`, `compositionalNotes`, `orientation`, and tag-field candidates directly from the image, and writes each via `update_field` (`confidence: 'inferred'`, `source: 'image-analysis'`) — silently, same as the retired pipeline used to, without waiting to be asked. A `visionAnalyses[]` entry gets written the same way, at the same moment.

**Open decision, not resolved here — flagged for Bernard:** `vision-analysis-prompt-spec.md` (A-1.0) requires true blindness (image only, zero other context) to produce a comparable, independent reading. That's now structurally impossible if this generation happens inside the ordinary session flow, which already has Step 1's pre-upload answers loaded by the time the image arrives at Step 3. Two ways to resolve, neither decided yet:
  (a) **Blindness is retired along with the standalone pipeline** — accept that the embedded version is informed by whatever minimal context exists at Step 4, mark A-1.0 fully superseded (not just "should be," as R2 already flagged as outstanding), and write a new, non-blind prompt version for the changelog.
  (b) **Blindness is preserved structurally** — the agent makes the `trigger_image_analysis`-equivalent call in a way that genuinely isolates the image from prior turns (a fresh internal reasoning pass scoped to the image alone, if the tooling supports it), even though it's nominally "inside" the same session.
  This session is not the place to decide between (a) and (b) — it's a real fork, not a formatting detail.

**Not yet propagated:** into `art-official-consolidated-session-flow-spec.md` Step 3/4 text, or into `vision-analysis-prompt-spec.md`'s header. Both need updating once (a) or (b) above is decided.

---

## Part 10 — Cursor implementation confirmations + artwork-linking resolution (2026-07-31)

Follows directly from Parts 8/9 above. Logs what Cursor actually built, and what got resolved after Cursor's pass — per this document's own rule that confirmations are authoritative over stale specs immediately, even before every source file reflects them.

### 10.1 — Schema and code, confirmed built by Cursor

- `jurors` and `otherParticipants` added to Events (`{ person → people, role }`), matching the shape proposed in `events-mediamatic-artspan-spec.md` Part 4.1.
- `coExhibitors` admin visibility expanded to `talk-panel` / `performance` event types (previously exhibition-only).
- Migration script: `src/scripts/add-event-jurors-participants-schema.ts`. Types regenerated. Separate migration: `src/scripts/add-session-is-exemplar-schema.ts` for `Sessions.isExemplar`.
- Seed script: `src/scripts/seed-mediamatic-artspan-events.ts`. Rik seeded as a Person + `coExhibitors` entry (confirmed field name is `coExhibitors`, not `coSpeakers` — an earlier internal naming assumption corrected during implementation). Mediamatic `otherParticipants` seeded: Rory Hyde, Rogier Klomp, Bart-Jan Kazemier. ArtSpan jurors (6) and co-exhibitors seeded with a dedup search against existing Person records first, per Part 4's cross-reuse instruction.
- **`Ransom & Mitchell` — resolved 2026-07-31 (see Part 10.3).** Seed creates two Person records and two `coExhibitors` rows with a shared credit string in `role`.
- **Tier 5 extension, confirmed live:** route is `GET /api/corpus/[slug]/sessions`, resolving event slugs when no artwork slug matches. Slug-collision handling uses `?type=artwork|event`, returning `409` if both a matching artwork and event exist and `type` is omitted — a more precise mechanism than the Part 8 draft anticipated (which proposed `?type=event` only for the ambiguous case; the actual implementation applies the param check whenever both exist, not only when ambiguity is suspected). **Correction to draft route:** the real path is `/api/corpus/[slug]/sessions`, not `/api/corpus/[slug]?tier=5`.
- Cache invalidation confirmed wired via `sessionAfterChange`, using `event-${slug}` tags as specified.
- `Sessions.isExemplar` used for event-enrichment Phase B reference prompts (`src/lib/artOfficial/queryExemplarEventSession.ts`).

### 10.2 — Artwork-linking resolution (post-Cursor, same day)

Cursor's implementation pass correctly declined to link the ArtSpan event to `lombard-street-1922` (the earlier original) rather than conflating it with the 2017 repaint — exactly per the Do NOT instruction it was given. This surfaced a real gap, resolved directly with Bernard rather than guessed at:

- **Both artworks shown at ArtSpan Selections 2017 already exist as real, live records** — no stub needed. `lombard-street-1922-v2` ("Lombard Street . 1922 v2," 2017, `BB-ACH-2017-016`, id **241**) and `baker-beach-1935` ("Baker Beach . 1935," 2016, `BB-ACH-2016-019`, id **49**), both confirmed live, both correctly marked "Record not yet fully catalogued."
- **Year correction:** the artist's own recollection in the session dialogue said "Lombard Street 1925." The live, confirmed title is **1922**. The Sessions transcript (Part 6, `messages`, in `events-mediamatic-artspan-spec.md`) is left exactly as spoken — an accurate record of the dialogue itself — while the Event record's `descriptionLong`/`artistNote`/`artworkPresentationNote` and the `artworks[]` relation use the correct 1922 title. Same principle already governing `firstImpression` elsewhere: the artist's live words aren't retroactively edited; the confirmed downstream record is what stays accurate.
- **Baker Beach's sale:** confirmed 2026-07-31 that Baker Beach did **not** sell at the ArtSpan show itself — it sold later, separately. That sale belongs in Baker Beach's own `salesRecord` (blocked from chat-envelope writes by design, per Part 6 above — a manual Payload admin entry regardless of when it's added) whenever that piece gets its own full cataloguing session. The ArtSpan Event record correctly attributes the $800 sale and commission to Lombard Street only.

**Artwork ↔ Event link — confirmed live 2026-07-31 (do not assume silently):**
- Authority side is **`Events.artworks[]` only**. `Artworks.events` is a Payload **`join`** on `events.artworks` (`src/collections/Artworks.ts`) — reverse read, not a second writable relationship. There is no separate bidirectional write hook to "fire"; population is join semantics against `events_rels`.
- Prod SQL (`events_rels` where `path = 'artworks'`): Event `artspan-selections-2017-heron-arts` → artwork ids **241** (`lombard-street-1922-v2`) and **49** (`baker-beach-1935`).
- Payload Local API: Event `artworks[]` = `[241, 49]`; each artwork's `events.docs` length = **1** (join populated). Verify script: `src/scripts/verify-artspan-artwork-event-join.ts` (use `depth: 1` — at `depth: 0` join docs arrive without `id`/`slug`, which can look like a false negative).

**Sessions transcripts — confirmed live 2026-07-31:**
- `pecha-kucha-amsterdam-vol-9-mediamatic-2009-event-2026-07-31`: `sessionType=event-enrichment`, `status=completed`, **11** message turns, `agentModel=claude-sonnet-5`, `isExemplar=true`.
- `artspan-selections-2017-heron-arts-event-2026-07-31`: same meta, **9** message turns, `isExemplar=true`.
- Source: verbatim Part 6 of `events-mediamatic-artspan-spec.md` via seed data module — not placeholders.

### 10.3 — Open items and resolutions

**Resolved 2026-07-31 — `Ransom & Mitchell` duo credit.** Confirmed via art.ransommitchell.com and independent press: San Francisco creative duo Jason Mitchell (photographer/director) and Stacey Ransom (set designer/digital artist), exhibiting jointly under that name. **Model:** two separate `People` records (`Jason Mitchell`, `Stacey Ransom` — dedup-search first), then **two** `Events.coExhibitors` rows on ArtSpan Selections 2017 — there is no joint-credit / duo object on the array (only `{ person, role }`). Shared credit context lives in each row's `role` string, e.g. `Ransom & Mitchell — photographer / director` and `Ransom & Mitchell — set designer / digital artist`. Do **not** create a single Person named "Ransom & Mitchell". Seed: `src/scripts/seed-mediamatic-artspan-events.ts`.

**Still open, not resolved by this entry:**
- Whether the commission that followed the Lombard Street sale deserves its own Artwork and/or Event record — untracked anywhere currently.
- The vision-analysis integration gap (Part 9) — blindness-requirement fork (a) vs. (b) still undecided.

### 10.4 — Merge notes: reading copy → repo (2026-07-31) — FLAG, do not silently resolve

Merged from `docs/events/art-official-source-of-truth-MERGED.md` into this file. Conflicts where the reading copy was **stale relative to corpus** were **kept on the corpus side** and flagged rather than overwritten:

| Topic | Reading copy (MERGED) | Kept here (corpus / live) |
|---|---|---|
| Part numbering | Events = Part 7; vision = Part 8 | Events = **Part 8**; vision = **Part 9**; Part 7 remains 2026-07-28 addendum |
| `artHistoricalReferences` | Still listed as blocked | **Allowed** as structured array (RE-RESOLVED 2026-07-27); see Parts 1 and 6 |
| Sessions envelope (Part 2c) | IN PROGRESS / not started | **RESOLVED 2026-07-24** |
| Provenance cluster | Older blocked framing for `ownershipHistory` / `provenanceConfidenceLayer` | **Allowed** 2026-07-28 (Part 6 / §7.4) |
| `Artist.legalName` | Named `legalName`, "Not yet built" | Live field **`nameLegal`**, built; CV uses it |
| `sessionType: 'event'` | Spec shorthand as stored value | Live enum **`event-enrichment`** |
| Standing process item 6 | Present in MERGED | Restored below |

Reading copy may remain as a superseded chat handoff; **this file is canonical.**

---

## Part 11 — Frontend `force-dynamic` made public HTML uncacheable (2026-09-17)

**What it was.** `src/app/(frontend)/layout.tsx` set `export const dynamic = 'force-dynamic'`. Next emits `Cache-Control: private, no-cache, no-store` for every route under that layout: `/`, `/{slug}`, `/{slug}/record`, `/{slug}/vision`, `/series/*`. Cloudflare cannot cache `no-store`. Origin re-rendered every hit.

**When it was introduced.** 2026-07-11, commit `39a3c240` (“Allow Vercel builds when Neon is unavailable.”). The layout still called `getLayoutProviderData()` at that time; `force-dynamic` skipped those build-time DB calls in CI. The layout later stopped querying Payload (null artist / empty chrome). The directive stayed.

**What it broke.** Audit item 3.1 (steady-state TTFB 4–6s via CF, 3–4s at origin, all five hits slow) is this, not cold ISR. **The July/August page-weight pass (`page-weight-reduction-spec.md`, measured on `608bddf`) and the homepage-gateway measurement passes were both taken against an uncacheable origin.** Byte counts from those passes remain valid; TTFB / cacheability numbers from the same period do not describe ISR behaviour.

**Fix (Deploy 1, 2026-09-17).** Remove layout `force-dynamic`, restore `revalidate = 3600`, no `generateStaticParams` (on-demand ISR, zero artwork prerender at build). `RouteStructuredData` called `headers()` and would have kept the tree dynamic; JSON-LD moved onto `/`, `/bio`, and `/{slug}`. Studio (`studio/(app)/layout.tsx`) and Payload admin keep their own `force-dynamic`. `/api/corpus/*` untouched.

**Not this deploy.** Extending the Cloudflare Cache Rule (currently `/api/corpus` only) to HTML; origin render time on `/{slug}` (Deploy 2).

**Known gap, not fixed here.** Artwork `afterChange` embeds CLIP on write when `CLIP_EMBEDDING_URL` is set. DINOv2 is backfill-only (`DINOV2_EMBEDDING_URL` exists; no write-path hook). DINOv2 coverage will drift silently the same way CLIP did when the sidecar was down.

---

## Part 12 — Homepage rebuild Phase A (2026-09-19)

**Spec.** `docs/sept-revamp/homepage-rebuild-spec.md`, under `archive-model-revision-brief.md`. Phase A only (rendering). Phase B (select widen) and Phase C (grid grow/dim, ambient colour rules) not in this pass.

**Decided, implemented.**
- Identity fields (title, year, series name, medium, both-unit dimensions) live in each per-work block in the server-rendered HTML. Flip is a CSS state (`.is-flipped`) over both faces from the first commit. `--verso-min-width: 320px` is the size-floor variable; slot width/height stay the physical container so timeline scroll geometry is unchanged. A `rotateY` / `preserve-3d` scene was the first implementation and leaked verso onto the painting in Firefox; see Part 14.
- Series name on Phase A comes from `filterSeries` (already on the client), not from widening `CATALOGUE_ARTWORK_SELECT`.
- Alt text: `primaryImageAltText` → first vision sentence → identity label line (title, year, medium). Not title-only.
- Homepage meta title/description recast as archive framing. Coverage line: `{n} artworks · {n} fully catalogued` (catalogued count is **derived** — see Part 21; no longer a `payload.count` on the stored column).
- Bio-entry paragraph-links removed from the homepage timeline marker layer. Throughline SVG connectors left in place — that removal is Phase 4 of the master brief, not homepage Phase A.
- `drawings` / `performances` / `watercolors` added to `getSeriesColor`. Megacities `#E8453C`, videos `#8B5A2B`. Keep-row hexes are the live helper values, not the spec's screenshot estimates.

**Deferred to Phase B.** Done — see Part 13.

**Deferred to Phase C.** Grid tile grow-by-constant-factor + neighbour dim + fixed card. Ambient: grid unfiltered is neutral. See Part 15.

**Spec vs live, flagged not rewritten.**
- `docs/filters/right-nav-filter-fix-spec.md` still claims drawings/performances/watercolors already had `getSeriesColor` entries. They did not; they do now. That spec is stale.
- `docs/designFiles/design-system.md` still lists megacities as `#FC7753`. Live helper is now `#E8453C`. Not propagated into the design-system doc in this pass.
- Spec screenshot hexes for keep-rows (`#79C7C5` etc.) were eyeballed; live Sass/helper values were kept as the spec itself instructs.
- `photography` is in the live helper and is not in the spec colour table. Left as `#2D4654`.
- Available-status gold stays `#d4af37` (live), not the screenshot `#D9A521`. Filter panel already groups it above a divider; already closed on load.
- `widthWhole` remains unselected on catalogue rows; homepage dimensions still fall through to mm as the spec noted.

**Not this pass.** Phase C grid selection / ambient. `/record` recast. Session fold-in. Nightly corpus build.

---

## Part 13 — Homepage rebuild Phase B (2026-09-19)

**Spec.** `homepage-rebuild-spec.md` Phase B: widen `CATALOGUE_ARTWORK_SELECT`; verso description, throughline/bio-entry links, catalogue-status line, `primaryImageAltText`.

**Decided, implemented.**
- Select allowlist adds `descriptionShort`, `intent`, `primaryImageAltText`, and `series` (name/slug slimmed post-fetch). No denylist. `visionAnalyses` not added — alt still falls through to the identity line when `primaryImageAltText` is empty.
- Verso description: `descriptionShort`, else `intent`, else nothing. Never a sliced vision sentence.
- Catalogue status from completed session `createdAt` on `primaryArtwork` / `artworkRecord`, fetched separately (dates only, no transcripts). Sessions are staff-read in Payload; this layout query uses Local API override so the public verso can state the month. Isolated so a sessions failure does not empty the catalogue.
- Throughline/bio-entry links inverted from existing `timelineMarkers` (`linkedArtworkIds`). Short titles are not on the live throughline/bio schema (Phase 4 writing task). Card labels use the full text only when it is already ≤6 words; paragraph slugs are omitted (absence over fragment), not sliced.
- SSR check on local `/`: 220 “Open the record”; **35** verso descriptions (matches populated `descriptionShort`/`intent`); 187 not yet catalogued / 31 catalogued / 2 last-catalogued. HTML ~851 KB (Phase A was ~768 KB).
- Dev first-paint: root layout no longer waits on the catalogue; `AnimationWrapper` skips the enter fade on first paint so hydration cannot hide the works at `opacity: 0`.

**Deferred to Phase C.** Grid grow/dim/card — see Part 15.

**Spec vs live.**
- Spec says throughline links “by short title.” Live fields are `text` + `slug` only. Flagged; not invented.
- `widthWhole` still unselected; dimensions still fall through to mm.

---

## Part 14 — Homepage flip: no 3D scene (2026-09-19)

**What broke.** Phase A built the verso as a `preserve-3d` / `rotateY` / `backface-visibility` scene on every timeline slot. Firefox still painted the back face over the image (recto). Hiding unflipped verso with `visibility: hidden` stopped the leak and left wall labels hanging below the painting into the year axis, plus a collapsed `details` chip (`line-height: 0` inherited from the image button).

**Decided, implemented.** Flip remains one block / two CSS faces / both in the HTML source. Unflipped verso is not a 3D layer: `.is-flipped` hides the painting and shows the verso card (`visibility` + `opacity`). Wall labels sit inside the physical slot (`bottom` of `.artwork-block`), not below it. Timeline slot width/height unchanged.

**Dev hang (Firefox).** Stacked `GET /` of 90–120s was Fast Refresh wiping the module-level catalogue cache (and `gridRealSize` imports into `layoutData` made caption edits full-reload). See Part 16 for the disk snapshot that replaces re-querying Payload on every refresh.

**Spec vs live.** `homepage-rebuild-spec.md` §3 says “Flip is a CSS transform.” Live is a CSS class state, not `rotateY`, because the transform path failed in Firefox. Flagged; not treated as optional 3D. Spec file not rewritten this pass (`decided, not yet propagated`).

---

## Part 15 — Homepage grid selection (2026-09-19)

**Spec.** `homepage-rebuild-spec.md` §5 / Phase C grid: grow by a constant factor, dim neighbours, fixed verso card. No flip. Clicking another tile dismisses; it does not switch selection. Image is not a direct `/{slug}` link; that route is the verso “Open the record” plus the title on the label.

**Decided, implemented.**
- `GRID_SELECTION_SCALE = 1.35` — transform only, no reflow, physical footprint stays the layout size.
- Verso is the same `ArtworkVerso` markup as the timeline back, CSS-positioned `fixed` top-right when selected (one block, two presentations). Series colour as a left-edge accent on the card.
- Grid unfiltered plus-colour is neutral grey, not a random series. A single active series filter takes that series’ colour.

**Not this pass.** Timeline visual pass. Anchored card positioning if the top-right card fails the bottom-left selection case. Throughline short titles (Phase 4). `/record` recast.

---

## Part 16 — Dev catalogue snapshot (2026-09-19)

**What was wrong.** Local `GET /` was 1–4 minutes because each request rebuilt the homepage from live Payload through the SSH tunnel, even though the catalogue was not changing. An in-memory TTL did not survive Fast Refresh.

**Decided, implemented.** In development, the last successful layout payload is written to gitignored `.cache/catalogue-layout.json` and reused. Production is unchanged (still live Payload). Images remain R2 URLs inside the snapshot.

- Default: read the snapshot when the file exists.
- `pnpm snapshot:catalogue` or `CATALOGUE_SNAPSHOT=refresh` — hit Payload and rewrite.
- `CATALOGUE_SNAPSHOT=live` — always query Payload.

---

## What Cursor should check against this file

1. **Field name/type parity** — for every field in Part 1, confirm the exact name and type match live Payload schema. Flag mismatches, don't silently rename.
2. **Import envelope validation** — confirm the live importer accepts exactly the shapes in Part 2/3/4, rejects anything else with a named error.
3. **Confidence/status guards** — confirm `reasoningStatus: complete` and the Part 6 blocklist are enforced exactly as stated.
4. **Report back, don't silently resolve** — list discrepancies here; this file updates only after Bernard decides which side is correct.

## Do NOT

- Do not add fields to any import envelope without updating this file in the same change.
- Do not rename a live schema field to match this doc without checking whether the doc is the one that's actually wrong.
- Do not treat this file as authoritative over `art-official-dialogue-spec.md` or `artist-archive-schema-final.md` — bridge/index only.
- Do not let a "decided" correction sit undecided-looking in its source spec file — propagate in the same sitting where possible, or mark clearly as "decided, not yet propagated" if not.

---

## Part 17 — Homepage ISR `stale-while-revalidate` was ~1 year (2026-10-09)

**What it was.** Live `/` sent `Cache-Control: s-maxage=300, stale-while-revalidate=31535700`. That is **Next.js ISR**, not middleware, not a Cloudflare Cache Rule, not Caddy. Next’s default `expireTime` is `31536000` (one year); the emitted SWR is `expireTime − s-maxage`. Homepage `s-maxage=300` comes from the shortest data-cache revalidate in the render tree — `getPerson` / `unstable_cache(..., { revalidate: 300 })` in `src/lib/payload/person.ts` — not from `export const revalidate = 3600` on the page.

**What it broke.** After Deploy 1 restored ISR, a CDN (or any cache that honors SWR) could keep serving pre–Phase A HTML for up to a year while traffic kept revalidating in the background. Live still showed Web Portal meta, title-only gateway slots, plain `220 artworks`, and bio-entry markers removed in `a294c84`.

**Fix.** Set `expireTime: 3600` in `next.config.ts`. Homepage header becomes `s-maxage=300, stale-while-revalidate=3300`. Same knob caps SWR on other ISR HTML (`/bio`, `/statement`, `/cv`). Did **not** change `s-maxage` / person `revalidate: 300` in this pass.

**Not this pass.** Putting `/{slug}`, record, vision on a Cloudflare Cache Rule (they still emit `private, no-cache, no-store`). Corpus HTML uses `searchParams` so it stays dynamic/`no-store` at origin.

---

## Part 18 — Venice RSC flight leak + client-boundary slim (2026-10-09)

**What it was.** `/venice-in-the-middle` visible DOM ~36 KB, but the RSC flight carried the full depth-2 Artwork as props into `Layer0Image` (client). That included `creator` → bio/throughline `sourceSessionRef` populated as full Session docs: `messages`, `firstImpression`, `sessionNotes`, `agentDraft*` keys, `fieldUpdateTimeline` (including studio address prose such as “27th Ave studio, San Francisco”). Commerce keys (`askingPrice`, `salesRecord`, `insuranceValue`) and `ownerName` were absent. `ownershipHistory` was present as `[]`; artwork `currentLocation` was `{ category: "artists-studio" }` only. Homepage catalogue client props were still full allowlisted Artwork docs (with descriptionShort/intent for verso), double-shipping identity with SSR HTML.

**Verdict.** Weight **and** privacy leak relative to the anonymous corpus API / privacy pass — sessions and agent-draft scaffolding are staff-side and must not enter the public flight.

**Fix.** (1) `Layer0Image` / `Layer0Video` take slim hero props built on the server (`buildLayer0ImageHeroProps` / `buildLayer0VideoHeroProps`); prose layers stay server components. (2) `ArtworkDimensionsRow` receives only dimension fields, not the full artwork object. (3) `prepareArtworkForPage` deletes `creator` and coerces remaining `sourceSessionRef` to ids. (4) Homepage / series providers pass `CatalogueClientRow[]` (`toCatalogueClientRow`) — identity + verso fields only; SSR HTML unchanged by design.

**Not this pass.** Deploy/measurement after build; Cloudflare purge. Vision page client boundaries left alone.

---

## Part 19 — Artwork page consolidation Phase 2 (2026-10-11)

**What it was.** `/{slug}` was the canonical artwork page but not self-sufficient for a search lander: no corpus ladder, series name plain text (not `/series/{slug}`), no inline primary transcripts, vision sat mid-prose, `/record` was a thin “Tier 4” subset with less than the artwork page, session HTML titles were generic “Session | Bernard Bolter”, `/sessions` row anchors used `sessionId.slice(0,8)`, `/{slug}/sessions` 404’d, and artwork HTML still emitted `Cache-Control: private, no-cache, no-store` (CF `DYNAMIC`) because uncached Payload IO marked the route dynamic.

**Decided, implemented.**
- Corpus ladder on `/{slug}` (Artwork current); Sessions rung → `/{slug}/sessions`. Series name in Layer1 links to `/series/{slug}`.
- Primary completed sessions inlined on `/{slug}` (full transcript SSR, collapsed UI, visible “copy of session record” + link to canonical `/sessions/{id}`); mention-only sessions linked with real titles. Order: record fields → transcripts → mentions → vision last. Private streams never selected (`sessionNotes`, `firstImpression`, `agentDraft*`, `fieldUpdateTimeline`).
- `/{slug}/sessions` path index; `/{slug}/session` → `/{slug}/sessions` (next.config redirect). `/sessions?artwork=` kept.
- Session page + `/sessions` anchors use `formatSessionPageTitle` (“The Thinker — Art/Official session, July 28, 2026”).
- `/record` is a plain-text mirror of the same `ArtworkPage` builder (`variant="plain"`); `rel=canonical` → `/{slug}`; “Tier 4” label dropped.
- Origin: wrap artwork/session/similar/edition fetches in `unstable_cache`. Full `generateStaticParams` for ~220×3 artwork HTML pages was attempted and aborted (build hung / OOM risk; Part 11’s no-GSP stance kept). Middleware sets `Cache-Control: public, s-maxage=3600, stale-while-revalidate=3600` on `/{slug}`, `/record`, `/vision` (bypasses `/admin|/studio|/preview`). Edge: `scripts/ensure-cloudflare-artwork-html-cache-rule.mjs` — Netcup token can purge but not edit Cache Rules; Bernard needs dashboard rule (Eligible for cache + Edge TTL override) so `cf-cache-status` leaves DYNAMIC. `revalidateArchive` / session afterChange also purge `/{slug}/sessions`.

**Privacy carry-over.** Transcripts public; private session streams absent from HTML and flight. Verify with full-document grep.

**Not this pass.** Vision route client-boundary slim; enabling Next `cacheComponents`; widening CF API token for Cache Rules dashboard automation.

---

## Part 21 — Derived reasoningStatus (2026-10-11)

`reasoningStatus` is **derived**, not written for public use. Stored column remains in Payload unread by public surfaces (mid-migration safety).

**Rule**
- **complete** = completed primary session with `messages.length > 0` **and** a why-field (`intent` ∨ `formalContributionAssessment` ∨ `descriptionShort` ∨ `workContext`)
- **partial** = session+messages but no why, **or** why but no such session (report splits these as `session-but-no-why` / `why-but-no-session`)
- **stub** = neither
- Zero-message completed sessions are ghost shells — not cataloguing evidence. Same test gates the verso `formatCatalogueStatus` date list.

**Stopped writes:** session commit blind `complete`, envelope guarded `reasoningStatus` write, Quick Upload `stub`, schema `defaultValue`. Field allowlisted forbidden. Backfill script retired (exits non-zero).

**Consumers updated:** homepage `cataloguedCount`, verso catalogue-status dates, corpus artifact filters + JSON-LD projections, `/corpus` status filter, unreasoned-queue, artwork page overlay via `getArtworkForPage`.

**Importer gap closed going forward:** session envelope schema accepts `fieldUpdateTimeline`. Historical coverage for ~23 envelope sessions is lost (plain `{role,content}` messages only) — no reconstruction attempted; original pastes are the only recovery path.

**Coverage line is a derived figure** — will move as evidence meets the rule (expected first move 29 → 31). Build report `reasoningEvidence` publishes distribution + complete-evidence buckets (live-timeline / envelope-transcript) + ghost-shell session count alongside `reasoningComplete`.

---

## Part 22 — Protocol + contract pages + briefing + validate (2026-10-12)

Implemented `docs/sept-revamp/art-official-protocol-contract-brief.md`.

| Surface | Role |
|---|---|
| `/art-official/protocol` | Hand-written versioned protocol (`protocolDocument.ts`, currently 12 beats = July 11 + revisits) |
| `/art-official/contract` | Generated nightly from importer/allowlist (`buildArtOfficialContract`) |
| `/api/corpus/briefing` | Order: freshness → **protocol** → **contract** → corpus |
| `POST /api/art-official/validate` | Dry-run; accepted / rejected / silentlyDropped; commits nothing |
| `data/corpus/contract.json` + `protocol.txt` | Written with nightly `corpus:build`; uploaded to R2 |

Bernard resolutions locked into protocol: vision A-2.0 non-blind (fork closed); throughlines short slug + 4–6 word title + create/reinforce/extend/weaken; revisits beat; money ask-in-prose never write field; `reasoningStatus` derived (strip paste instruction); coverage from artifact only; pre-upload = four context Qs then blind as its own beat.

Superseded-in-place banners on session-protocol, field-SoT, cursor-followup, duplicate SoT twin, dialogue-spec pointer, and the design brief.

---

## Part 31 — Artwork block peel, grid scan captions, paged verso (2026-10-13)

**1. Peel + icon.** Timeline front text label (“Details for {title}”) removed. Desktop hover peels ≈6° on the existing single-slot `.artwork-block--flip-3d` mount (not on all 220). Touch / `prefers-reduced-motion`: corner `RotateFlipSvg` (44px hit), no peel. Accessible name survives on the flip button (`aria-label="Details for {title}"`); Enter/Space still flip.

**2. Grid captions.** `ArtworkIdentityLabel` gains `fields: 'full' | 'scan'`. Grid mounts `scan` (title + series only). Year / medium / dimensions remain on every timeline verso (SSR path for `/`). Timeline front still has no caption.

**3. Paged verso.** Three SSR pages: (1) identity + description, (2) throughline/bio chips + claim overlay, (3) provenance / exhibitions / catalogue status. Record bar on every page. Dots always; arrows on fine pointer; swipe on touch; ←/→ when flipped and no overlay. Escape still overlay → front (pages do not consume Escape). 10px record-bar dead zone kept. Page nav clicks `stopPropagation` so they never flip.

**Provenance / exhibitions on homepage — measured, do not deploy until Bernard OK.** Reversal of homepage-rebuild-spec §2.3 (“explicitly out of scope”). Catalogue fetch uses `overrideAccess: true` only to project public `versoRecord` (claims without `evidenceBasis`; slim exhibition lines). Coverage today: ~6 works with provenance, ~6 with exhibitions. **HTML `/` delta: ~992 KB → ~1.32–1.35 MB (+≈330–360 KB).** Nearly all of that is paging chrome × 220, not claim text. Content JSON for page 3 is a few KB. Spec gate: report before deploy — **stopped here.**

**4.** `OPEN_THE_RECORD_LABEL` = “Everything about the work →”.


---

## Part 30 — Homepage first-paint: Critical-CH 307 + timeline LCP (2026-10-13)

**307 on `/` (normal path, not query-only).** Not Next redirects, not CF. Payload `withPayload` injects `Accept-CH` + `Critical-CH: Sec-CH-Prefers-Color-Scheme` on `/:path*` (admin theme via `getRequestTheme`). Browsers without the hint 307-retry the same URL before first paint (~200–1000ms). Curl never sees it. **Fix:** `next.config.ts` strips those three headers after `withPayload` (keeps `X-Powered-By`). Admin theme still resolves via cookie/default. Live needs deploy.

**LCP image.** *(Superseded for derivative choice by Part 38, 2026-10-15.)* Original note: Timeline srcSet was `400w 1x, 800w 2x`; srcSet only on LCP; indices 1–5 `loading=lazy`. **Still true:** LCP is the sole eager + `fetchpriority=high` tile so React 19 does not preload a row of srcSets. **Changed in Part 38:** every timeline tile gets width-descriptor srcSet (`400w/800w/1200w`) + `sizes` = display CSS px; default `src` is `800w`.

**Consolidation Part 3 (RSC flight) — attempted, reverted.** Provider flight ≈195KB artworks + ≈39KB throughline/bio markers. A verso registry (server bodies as children of a client item, Map by slug) put claim text into the flight only — **0 claims in HTML body**, breaking the identity SSR rule. Root cause: client `HomepageVersoItem` still serialises server children into the flight even when it returns `null`; timeline never mounted them into body HTML. Correct shape (not this pass): **server-mapped** timeline/grid slots where each `ClientFlipShell` receives `<ServerVerso/>` as in-place children — not a registry Map. Deviations: none vs diagnosis; Part 3 blocked on architecture.

---

## Part 29 — Verso connector chips + claim overlay (2026-10-12)

Connector links are chips (flowing wrap; Throughlines / Biography groups). Chip opens an SSR'd overlay inside the inset card: short title, full claim, related works, link to the connector page. Overlay covers the record bar while open. Dismiss: close control, tap card outside overlay (does not flip), Escape (overlay first, then flip). Claims for every linked work are in the homepage HTML at load — no fetch on click.

---

## Part 28 — Verso registrar card styling (2026-10-12)

Shared `ArtworkVerso`: series-tint wash + inset near-white card (1px radius, soft shadow); body content vertically centred, left-aligned; connector groups labelled **Throughlines** / **Biography** (leading dash, hover underline); record CTA is full-width bottom bar (`OPEN_THE_RECORD_LABEL` = “See the whole painting →”), min 44px, with ~10px dead zone so near-misses neither flip nor navigate. `ArtworkTitle` fully hidden while flipped. Dark `prefers-color-scheme` tokens for card/tint/ink.

---

## Part 27 — Timeline block styling step 1–4 (2026-10-12)

Verso carries full identity via `ArtworkIdentityLabel` (`includeTitle: false` under the verso h2): year, medium, dimensions, series — then description, connectors, status, record link. Timeline front `.artwork-block__label` removed; SSR identity stays on the verso for all 220. Back face matches the painting box (no 320px floor on timeline); overflow scrolls inside. 3D flip (`preserve-3d` / `backface-visibility`) mounts only on the flipped slot (`.artwork-block--flip-3d`). Tap back (except links) returns to front.

---

## Part 26 — Shared ArtworkVerso (2026-10-12)

Timeline (`ArtworkBlock`) and grid (`ArtworkGridImage`) both mount `ArtworkVerso` for verso fields. Block keeps `.artwork-block__face--back` for position/sizing/flip; grid keeps its own card chrome + `data-grid-card`. `OPEN_THE_RECORD_LABEL` is the single CTA string. **Field parity before extract:** both paths already rendered the same five fields (title, description, throughline/bio links, catalogue status, record CTA) — no content-field diff; only structural (`data-grid-card` / className/style on the grid root).

---

## Part 25 — Timeline throughline connector overlay removed (2026-10-12)

Removed the SVG that drew a two-anchor line across the chronological timeline when a throughline resolved to exactly two artwork positions (`throughlineSegments`, `buildArtworkAnchorMap`, `.artworks-timeline__throughline-svg`). Kept: year axis (`artworks-timeline__line` + ticks), historical markers, and `state.timelineMarkers.throughlines` / `mapTimelineMarkers` for verso connector text links. Sequence view stays on the throughline page; the connection remains stated per work on the verso.

---

## Part 24 — Shared ArtworkIdentityLabel (2026-10-12)

Homepage identity fields (title, year, medium, dimensions, series) extracted to `ArtworkIdentityLabel` (`artwork-identity__*`). Mounted by `ArtworkBlock`, `ArtworkGridImage`, and `ArtworkTitle` (chrome kept; fields replaced). Field order normalised to block order. Series colour only when series resolves — no slug-derived fallback dot. Flip/select and CSS namespaces for block/grid wrappers unchanged.

---

## Part 23 — Throughline / bio shortTitle + sticky slugs (2026-10-12)

- `shortTitle` added on `statementThroughlines[]` and `bioTimelineEntries[]`.
- Display order for verso / Related Patterns / list anchors: **shortTitle → claim if ≤6 words → omit**. Slug-humanising retired (`resolveConnectorCardLabel`).
- Throughline own page: `h1` = shortTitle; full claim as body. `/statement` list: short title link + claim below.
- Slugs are **sticky**: once set, claim-text edits never regenerate them. Deliberate rename records a redirect; inbound hops are flattened so old URLs 308 in one hop to the final slug.
- 35 throughlines renamed + titled from `docs/throughlines/throughline-short-titles-draft.md` (2026-10-12).
- 7 bio entries titled/renamed (2026-10-12): Utrecht pair merged — fuller `-2` text kept under `leaving-utrecht`; shorter original + `-2` (+ prior long slugs) 308 to it. No other collision-suffixed (`-2`…`-99`) slugs remain on bio or throughlines.
- Note: `linkedArtworkSlugs` is still empty on throughlines/bios — Related Patterns / verso connectors have nothing to attach until links are populated.


---

## Part 32 — Retire /{slug}/record and /{slug}/sessions (2026-10-13)

**What changed.** Those two per-work HTML surfaces were redundant after Part 19 folded transcripts into `/{slug}` and made `/record` a plain mirror with canonical already pointing at `/{slug}`.

**Decided, implemented.**
- `/{slug}/record` → 308 `/{slug}` (one hop).
- `/{slug}/sessions` and `/{slug}/session` → 308 `/{slug}#sessions` (one hop each; singular no longer chains through plural).
- Redirects live in middleware so the `#sessions` fragment survives (next.config strips hashes).
- Sessions block on `/{slug}` has `id="sessions"`. Keep `/vision`, `/sessions`, `/sessions/{id}`.
- Removed the Corpus / Artwork / Vision / Record / Sessions ladder; `/{slug}` and `/vision` get a plain Corpus back-link (filter query restored).
- Sitemap drops per-work `/record` locs (~220). Per-work `/sessions` were never sitemap’d.
- JSON-LD / urlTemplates `sessionsPage` → `/{slug}#sessions`. Tier 5 map description notes the HTML anchor. `llms.txt` updated (also `artism:` → `art-official:` in that file).

**Not this pass.** Nightly corpus build link-check (still only specified in `archive-model-revision-brief.md` Phase 3 — no script in repo yet). Static audit after this change: no remaining `href`s to `/{slug}/record` or `/{slug}/sessions` in `src`/`tests`/`public` (API `/api/corpus/.../sessions` kept).

---

## Part 33 — Envelope accept/reject alignment (2026-10-13)

**Problem.** Contract page named `reinforcingSessions`, `agentDraft*`, and `DialogueSelfAudit` while Zod `.strict()` rejected the first and the latter two had no honest "not envelope" explanation. Sessions paid for the mismatch.

**Decided.**
- `reinforcingSessions` on `statement-throughlines` append — **ACCEPT**. Schema + apply write `{ sessionId, reinforcementNote? }[]` (resolved to Payload `session` ids). Re-pasting the same claim text **merges** new reinforcing rows onto the existing throughline (Thinker corroboration path). No longer hardcoded `[]`.
- `fieldUpdateTimeline` — already accepted; apply now also derives `fieldsCoveredThisSession` so `/sessions` gloss is not stuck on “0 fields confirmed” after envelope import.
- `agentDraft*` and `DialogueSelfAudit` — **REJECT**. Live admin/chat / Tier 5 projection only. Removed from the accept surface; contract rejections list states why. Dry-run strips them for per-field reporting then Zod-parses the rest (`ok: false` until removed); live import still `.strict()`-fails if they remain.
- Contract **1.1.0** / protocol **1.0.1**. Pages prefer nightly artifact only when version matches live — otherwise fall back to live build so post-deploy contract cannot disagree with the importer.

---

## Part 34 — Briefing under fetch-tool truncation (2026-10-13)

**Problem.** `/api/corpus/briefing` grew past ~100k chars; fetch tools truncate there, so agents never saw the works tail and under-counted the corpus (~150 vs 220).

**Decided.**
- Identity first on the briefing JSON: `totalWorks`, `coverage`, `generatedAt`.
- Cuts to stay under budget (protocol + contract remain inlined): session ledger → count pointer; stub works → slug/title/series/status only; throughline claims → `claimUrl`; bio claims → `entryUrl`; drop per-work `relatedBy*` URL arrays; omit contract worked-example body from the paste.
- Soft budget `BRIEFING_FETCH_CHAR_BUDGET` (95k); build warns if exceeded. Live paste ~93k with all 220 works before the 100k mark.

---

## Part 36 — Timeline scroll verso + connector labels (2026-10-13)

**UI.** Timeline flip uses a single scrollable verso (`layout="scroll"`); grid keeps the three-page click-through (`layout="paged"`). Throughline/bio chips sit on the timeline back face again instead of behind page 2.

**Data mismatch (Part 23).** Live catalogue still has **no `shortTitle`** on any of the 35 throughlines or 8 bio entries, despite Part 23 recording the draft titles as applied. `resolveConnectorCardLabel` previously **omitted** long claims without `shortTitle`, so every verso / Related Patterns chip disappeared. Linked artworks are populated (30/35 throughlines have `linkedArtworkIds`) — the earlier “links empty” note in Part 23 is stale for the current snapshot.

**Decided for now.** Label order is **shortTitle → claim ≤6 words → truncated claim (first 6 words + …)**. Still never humanise a slug. Truncation is scaffolding until `shortTitle` is actually written from `docs/throughlines/throughline-short-titles-draft.md` (and the bio draft equivalents). **decided, not yet propagated** into Part 23’s “omit” line as a formal rewrite of that policy — prefer filling `shortTitle` over relying on truncation.

---

## Part 37 — Grid verso sizing report (2026-10-13)

**Gate.** Measured before building “verso sizes to the cell.” **Do not ship cell-sized paged verso** — headroom fails the verify targets.

**Constants.** `CELL_PAD = 20`, `GRID_SELECTION_SCALE = 1.35`, caption block 80px. Column widths: 258 (xl/5-col), 223 (l/4-col), 294 (mobile/1-col).

**Headroom (desktop xl 1440).** Vertical gain from the cell image-zone is always **+40px** (`2 × CELL_PAD`). Samples:

| Work | Painting | Cell image-zone | Area gain |
|---|---|---|---|
| world-war-two (square xl) | 207×207 | 258×247 | +49% |
| stern-grove-8 (tall xs) | 120×311 | 258×351 | +143% |
| the-end (wide landscape) | 195×70 | 258×110 | +108% |
| euro-train (xs) | 120×76 | 258×116 | +228% |

Mobile (390): same +40px height pattern; WW2 241×241 → 294×281 (+42% area).

**Selection scale.** Only `.artwork-grid__image-wrapper` scales (CSS transform). The cell layout box does **not** grow; neighbours do not reflow. The verso card is a sibling of the wrapper, so it does not inherit the 1.35 scale.

**Verdict.** Cell sizing will not clear WW2’s internal scrollbar / crowded page dots, and short landscapes stay ~110px tall. Worth it for xs/tall width only — not for the stated problem cases.

**CSS debt (when building next).** Two competing `.artwork-grid__image-container.is-selected .artwork-grid__card` rules in `global.css` (older `position: fixed` panel vs later `absolute; inset: 0`). Leftover `min-width: 320px` exceeds a 258px column.

**Decided (2026-10-13).** Fallback **2 — drop pages** in the grid (then superseded 2026-10-14).

**Superseded (2026-10-14).** Grid verso removed entirely. Grid tile is a link to `/{slug}`; caption is title + series (dot on series line); corner open icon uses `(hover: hover)/(pointer: coarse)` not viewport width. `gridSelectedSlug` retired. `ArtworkVerso` is timeline-only (scroll face, chips, overlay) — `scan`/`paged` variants gone.

---

## Part 38 — Timeline image sharpness (2026-10-15)

**What was wrong.** Non-LCP timeline tiles used only the `400w` `src` (srcSet was gated to the LCP candidate to avoid React 19 eager preloads). Slots often render 400–750 CSS px; on 2×/3× that underserves badly. Density `1x/2x` alone also underserved large xl slots.

**Live now.** Timeline `getArtworkImageSources`: default `src` = `800w`; `srcSet` = `400w, 800w, 1200w` width descriptors. `ArtworkImage` always passes that srcSet with `sizes="${displayWidth}px"`. LCP remains the only eager + `fetchpriority=high` tile; siblings stay lazy (no preload stampede). Part 30’s “LCP-only srcSet / 1x·2x” note is superseded for sharpness; LCP preload discipline is unchanged.

---

## Part 39 — Session / vision dialogue layout on `/{slug}` (2026-10-15)

Per `docs/artwork/session-vision-layout-spec.md`.

**Layout (revised 2026-10-15).** Transcript and vision are no longer a separate dialogue grid. Transcript **continues the left prose column**; vision **continues the right record column** and both flow with the existing data columns. Tinted vision panel restored (`artwork-vision-analysis-card`). Earlier sticky 1.6fr/1fr split superseded.

**Voices.** Artist = Source Serif 4 (primary); agent = Barlow (secondary, slightly smaller). Visible `ARTIST` / `ART/OFFICIAL` labels removed; speaker name remains in a visually-hidden span for AT. Long turns capped with `max-width: 38rem` on the left column.

**Field-write markers.** Feasible from stored `toolUses` on assistant messages — field **names** only, attached to the preceding artist turn. Values never rendered.

**Truncation.** Cut after upload turn + first assistant acknowledgment when `I have uploaded` / `[image upload` appears; else round **24**. Summary: “Show the remaining N turns”. Full transcript stays in HTML.

**Vision.** Untinted; conditioning line = `model · date` only (no inventing access notes). Stacking newest first. Recording conditioning going forward needs a schema field (e.g. `accessNote` / enum `image-only | image-and-record`). `world-war-one` still has two identical analyses — flag, not auto-deduped.

---

## Part 40 — Open business brief: money + collector attribution (report only, 2026-10-16)

Per Bernard’s 2026-10-15 brief. **Diagnose/report only — no schema or allowlist changes in this sitting.** Await Bernard before implementation.

### Money fields (inventory)

| Field | Where | Access today | Agent allowlist | Public HTML today |
|---|---|---|---|---|
| `askingPrice`, `listingCurrency` | Artwork top-level | `privateFieldAccess` | **FORBIDDEN** | No (stripped in `omitPrivateArtworkCommerceFields`) |
| `originalAskingPrice`, `priceNotes` | Artwork | private | not in FORBIDDEN set but private read + omit list | No |
| `insuranceValue`, `insuranceValueDate` | Artwork | private | **FORBIDDEN** | No |
| `galleryReference` | Artwork | **public read** / staff write | **FORBIDDEN** (agent) | Yes — “Available via {gallery}” on consignment |
| `galleryText` | Artwork | public read path | **FORBIDDEN** | Wall text when present |
| `salesRecord` | Artwork JSON (legacy ledger) | private | **FORBIDDEN** | No |
| `totalRevenue` | Artwork computed | private | n/a (derived) | No |
| `ownershipHistory[].sale.*` | Same ownership row (`salePrice`, `saleCurrency`, …) | private array | ownershipHistory **allowed** since 2026-07-28; sale subgroup not separately forbidden | Sale amounts **not** projected to HTML |
| Edition registry | `ownershipRegistry` / DCS / Megacities copies | sanitized | n/a | Claim counts (“N of M claimed”); **no list prices** in current public projector |

**What breaks if FORBIDDEN stops for those money paths:** agent/envelope can write them; contract page, Zod dry-run, and `fieldAllowlist` must move together (contract version currently `1.1.0`). Public HTML/JSON still omit them until `PRIVATE_ARTWORK_COMMERCE_FIELDS` + field `access` + any UI are opened — allowlist alone does **not** publish. Briefing privacy scan does **not** currently list `askingPrice`/`salesRecord` as forbidden briefing keys (only draft/session/locationDetail prose keys).

**Structured write route exists:** list price → `askingPrice` + `listingCurrency`; unique-work sale → `ownershipHistory[].sale`; edition/channel ledger → `salesRecord`. Protocol beat 8 today explicitly forbids writing those and routes money into `sessionNotes`/prose — reverse that when implementing.

### Collector attribution (live reality)

- Flag already exists: `collectorVisible` on `ownershipHistory` **and** edition-copy rows. **Default `false` (opt-in)** — opposite of the brief’s opt-out default.
- **HTML** honours `collectorVisible === true` for holder line + timeline + edition claimed rows (`artworkProvenancePublic` / `ownershipRegistryPublic`).
- **Anonymous JSON / nightly corpus artifact** omit `ownershipHistory` entirely (`omitPrivateArtworkProvenanceFields` when `!overrideAccess`). SSR page fetch uses `overrideAccess` then projects a sanitized ownership array for HTML. **HTML vs JSON disagree** — confirmed: `/the-thinker` shows `[private], Marin County, CA`; `/api/corpus/the-thinker` has no `ownershipHistory`.

**Recommended anonymised form when flag is false:** `Private collection` + best available place — prefer `place.country`, else `place.city`, else omit place. Do not invent a country from thin air. Keep claim dates out of the anonymised headline unless useful for provenance without identifying the person.

**Currently exposed (`collectorVisible = true`) — live DB 2026-10-16:**

| Surface | Slug | Public label shown |
|---|---|---|
| ownershipHistory | `the-thinker` | [private] · Marin County, CA |
| ownershipHistory | `__fixture-basel-dcs` | Private collection, Zurich (fixture) |
| ownership_registry copies | `__fixture-gates-iii` | S. Hartmann; T. Lehmann; several “Private collection, {city}” rows |
| dcs edition copies | `__fixture-basel-dcs` | K. Müller + Private collection, {city} rows |
| megacities copies | — | none |

Production HTML sample: only `the-thinker` among a spot-check of non-fixture works showed a named collector. Ownership history total: **2 visible / 4 hidden / 6 rows**.

**Opt-out propagation:** artwork `afterChange` already calls `revalidateArchive` + `revalidateCorpusFeed` + Cloudflare purge — HTML ~minutes (CDN ~5 min). Tier-4 `/api/corpus/{slug}`, `/api/corpus/all`, index, briefing are served from the **nightly artifact** — names stay until the next artifact rebuild (or emergency rebuild), not just purge. **Arweave annual snapshot is immutable** — a name frozen there cannot be withdrawn.

**Implement later (not this sitting):** flip default to public (rename or invert `collectorVisible` → brief’s `holderPublic`), project the same public/anonymised shape into corpus JSON + artifact, open money allowlist + publish path, reverse beat 8, bump contract, extend prose-marker check to `agentDraft*` for currency/names (flag, don’t strip).

Inventory helper left at `src/scripts/listVisibleOwnershipAttribution.ts` (SQL was used for this report because the Payload select hung).

---

## Part 41 — Structured data + self-description (2026-10-17)

**Medium:** Wall label used `resolveWallLabelMedium` (style tag → “Seamless collage”); JSON-LD used `resolveMediumLabel` (medium field → “Photo collage”). Object-record Medium row already showed Photo collage. **Correct value is Photo collage** (medium vocabulary). Style tags stay chips/keywords. Fixed by making the wall label call `resolveMediumLabel`.

**Page JSON-LD additions:** throughlines as CreativeWork `@id`/name/url; primary session as CreativeWork; `offers` + editionTierSpec from the same registry as HTML; `subjectOf` expanded to ExhibitionEvent with name/dates/location; artist `sameAs` (Wikidata, Instagram URL, ULAN when present).

**Vision asymmetry (report only, not fixed):** structured data still carries the full vision analysis text; truncated HTML lead is artist-first and never reaches vision. Options for Bernard: (a) trim vision in LD to a short excerpt + `url` to `/{slug}/vision`, (b) leave full text in LD. Decide before changing.

**llms.txt:** now generated (`src/lib/seo/llmsTxt.ts` → `/llms.txt` route). HTML-first corpus/work/throughline. `public/llms.txt` removed; `docs/home/llms.txt` retired. `tierMap` descriptions rewritten (addresses unchanged).

**/ns/:** term catalog in `src/lib/artOfficial/namespace/terms.ts`; sync via `pnpm sync:art-official-ns` into `art-official/web/art-official-org` (Pages Function + `static/ns.jsonld` + ns.html table). **Deploy art-official.org separately** for live content negotiation / `.jsonld`.

---

## Part 42 — R2 custom image domain (2026-12-10)

**Decision:** public media host is `https://images.bernardbolter.com` (Cloudflare R2 custom domain on the bernardbolter.com zone). Provider `pub-*.r2.dev` stays resolvable for old snapshots; it is no longer the live `NEXT_PUBLIC_IMAGE_DOMAIN`.

**Done this sitting:**
- Connected R2 custom domain (verified 200 + matching bytes for `venice-in-the-middle-800w.jpg`).
- Set `NEXT_PUBLIC_IMAGE_DOMAIN=https://images.bernardbolter.com` on local `.env` and Netcup `/home/bernard/apps/bernardbolter/.env` (server backup ` .env.backup-images-domain-20261210T114023Z`).
- Rewrote absolute URL cells via `src/scripts/migrateImageDomainHost.ts --apply`: `media.url` 345, `media.sizes_thumbnail_url` 343, `artworks.ar_model_url` 1, `artworks.ar_model_glb_url` 1, `field_notes_keyframes.image_url` 8. Object keys unchanged.
- **Did not** rewrite `sessions.messages` (1 row still contains `r2.dev`) — raw transcript rule.
- Rebuilt Netcup Next app (staging swap) so `NEXT_PUBLIC_*` is in the client bundle; restarted `bernardbolter` + `bernardbolter-worker` with `--update-env`.
- Ran `npm run corpus:build` on Netcup — Tier 4 artifact was still serving old hosts until rebuild (live Media alone is not enough; index/record are artifact-backed).

**Verify (live):** homepage img hosts → `images.bernardbolter.com` only; `/api/corpus/venice-in-the-middle` `image` → `https://images.bernardbolter.com/Venice-in-the-Middle.jpg`.

**Still open after Part 42:** slug naming (→ Part 43); derivative gaps; sizing/format; §4.2 ImageObject. §4.1 domain done.

**Deviation from older resize spec:** that doc hardcoded `pub-*.r2.dev` in examples — live code already used `NEXT_PUBLIC_IMAGE_DOMAIN`; examples are stale, not the runtime.

---

## Part 43 — Slug-canonical image object keys (2026-12-10)

**Convention (live):** primary original = `{slug}.jpg` (mime-native ext if not JPEG). Derivatives unchanged: `{slug}-400w.jpg` / `-800w.jpg` / `-1200w.jpg`. Public host = `images.bernardbolter.com`. Legacy source keys kept in R2 (not deleted).

**Done:** `src/scripts/migrateArtworkImageSlugNames.ts` (+ `copyR2Object` in `r2Object.ts`).
- Migrated **128** primary images (R2 copy + `media.filename`/`media.url` update); **88** already canonical before run; probe `the-end` first.
- **4 filename-index collisions** resolved: `golden-gate-bridge-1935` (retry after sibling freed the name); `emperor-norton-1818-1880`, `sfmoma-drawing`, `telegraph-hill-1868` switched `primary_image_id` to unused media rows that already owned the canonical filename.
- Corpus artifact rebuilt on Netcup after migration.

**Held for Bernard (shared media — do not auto-split):**
1. media **#313** `brandenburg-gate-1961-2020.jpg` → used by both `berlin-wall-1961-2020` and `brandenburg-gate-1857-1984` (likely wrong image for one or both).
2. media **#31** `powell-street-1895.jpg` → used by both `powell-street-1895` and `powell-street-1895-v1` (need a distinct file + media row for v1).

**Visually spot-check** the three orphan-pointer switches (year-named orphans vs previous wrong-year filenames). Naming migration does not prove the linked file is the correct artwork.

**Still open:** held shared pairs; missing derivatives (Venice `1200w`); sizing/format pass; §4.2 ImageObject.

---

## Part 44 — Remake versions: one record, max vN is current (2026-12-10)

**Decision (Bernard):** Remakes of the **same** work share **one** artwork record. A different painting/photo = a new record (e.g. Berlin Wall ≠ Brandenburg Gate).

**Model B:**
- Canonical slug stays (e.g. `powell-street-1895`, `lombard-street-1922`). Sister `-v1`/`-v2` URLs redirect later; do not keep three live records for one subject.
- `remakeVersions[]` on the artwork: `localId` (`v1`…`vN`), image, yearCompleted, prior catalogueNumber, per-version provenance/ownership/location/notes/dimensions as needed.
- **Current version = always max `localId` (max vN).** No manual `isCurrent` flag. Hero / `primaryImage` / grid / corpus image derive from that row (sync on write).
- Record UI: non-current versions as thumbnails in the record column; click opens Layer0-style magnify + nav with **that version’s** metadata (not the hero’s).
- First catalogue entry needs no `-v1` in the slug; when a remake appears, add `v2` (etc.) on the same record and promote by vN ordering.

**Merges executed (2026-12-10)** via `npx tsx src/scripts/mergeRemakeVersionRecords.ts --apply`:
- **Powell** → `powell-street-1895`: v1=`BB-ACH-2014-017` (media #31), v2=`BB-ACH-2014-018` (#31 shared — held until distinct file), v3=`BB-ACH-2018-009` (#300 = primaryImage). Sisters `-v1`/`-v2` → `draft`; catalogueNumbers freed as `…~merged`.
- **Lombard** → `lombard-street-1922`: v1=`BB-ACH-2014-022` (#33), v2=`BB-ACH-2017-016` (#341 = primaryImage). Sister `-v2` → `draft`.
- **ArtSpan** `artspan-selections-2017-heron-arts` artworks `[241, 49]` → `[22, 49]`.
- **Redirects** (source `manual`): `/{sister}` and `/{sister}/vision` → canonical. Artwork `[slug]` + vision pages call `maybePermanentRedirect` on miss (middleware still sessions/throughlines/bio only — avoids per-artwork resolve tax).
- Berlin Wall image still missing — defer.

**Schema propagated (2026-12-10):** Payload fields + `beforeChange` max-vN→`primaryImage` sync; live tables `rmk_vers` / `rmk_own` via `addRemakeVersionsSchema.ts`.

**Record UI (2026-12-10):** `RemakeVersionsRail` in the record column — non-current remakes as thumbs; click opens Layer0 `MagnifyOverlay` with that version’s caption (year / medium / catalogue / size) and prev/next across remakeVersions. Hero Layer0 stays on max vN.

**Corpus projection (2026-12-10):** Tier 4 / page JSON-LD emitted remakeVersions as schema.org `hasPart`. **Superseded 11 Dec 2026 (D7):** remakes use `workExample` / `exampleOfWork` with `#vN` `@id`, `version`, `position` (highest = current). `hasPart` stays reserved for triptych components (and CollectionPage membership on the homepage). No new `art-official:` term. Parent `image` remains max-vN primaryImage. Rebuild corpus artifact after deploy.

---

## Part 45 — Megacities schema + series edition tiers (2026-12-14)

**Schema (Payload migration `20261214_221600_megacities_schema_and_tiers`):**
- Series.editionTiers gained `editionType: limited | open` (default limited); `editionSize` nullable for open.
- Megacities tab additions: `identity` (nativeTitle, nativeTitleLang, localized translatedTitles), `geo` (geoType, isoCodes[{code}], globeLayer), `composition.locations[].nativeName`, `print.firstRunCount`, admin-only `importReview`.
- `completionStatus` gained `first_edition` (“first edition finished, not yet full size”).
- Path correction logged + propagated: live Megacities editions are `megacities.print.editions[]` + `editionSize`, **not** `megacities.editionTiers[]` / `totalEditionSize`.

**Series megacities tier data after migrate:**
- full-size: limited 3+1AP, original, **143×200 cm** (corrected from 150), aluminum-mount / digital-c-print (process TBD from lab invoice)
- a0: limited 10+1AP, 84.1×118.9 cm, paper / giclée, signed+numbered+certificate
- a1: **open**, no editionSize, 59.4×84.1 cm, paper / **poster-print** (Penguin Druck Berlin) — not giclée

**Consistency:** `hasEditions` / `printAvailable` derived on save from print.editions[]; full-size rows forced `isOriginalTier=true`; `turkiye-sehri.seriesType=composite_country`.

**Follow-up 2026-12-14 (migration `20261214_230500_megacities_tier_availability_fixes`):** a1 available only on deutsche-stadt / america-city / skate-city; a0+full-size available=false everywhere; Skate City full-size copies 1–2 = `artist-held`. No Herbstsalon **2023** event exists (2022 Pallasseum Herbstsalon does — not auto-linked for the banner note).

**Backup:** `backups/bernardbolter-pre-megacities-schema-20261214T211518Z.dump`; tier-fix backup `backups/bernardbolter-pre-megacities-tier-fixes-20261214T220418Z.dump`

---

## Part 46 — Megacities bulk import script + derivative basename (2026-12-14)

**Import:** `src/scripts/import-megacities.ts` — Payload local API; dry-run default; `--apply` takes a remote `pg_dump` via `netcup-postgres` first. Sources: megacities repo `megacities.json` + `~/Desktop/megacities/assets/small_comps/<slug>.jpg` (ignores `turkiya-sehri.jpg`). Existing published 6: fill-empty only (never status/year/catalogue/images); also archive `{slug}--first-edition.jpg` without changing primary. Creates: draft + `{slug}--first-edition.jpg` primary + `stateVersions` First edition entry; print rows full-size/a0/a1 all `available=false` except `misto-ukrayina` a1=true. **Applied 2026-12-14/15** (28 works).

**Oddities flagged:** `bhaarat-shahar` year missing → placeholder year + `YEAR UNKNOWN — set before publishing` atop importReview.notes; `yugograd` source geo=group but live `seriesType=composite_country` left alone; `skate-city` 80 spots imported into locations (no lat/lng/spotType in source; city→`locations.country`); ghana/iraq/afghanistan empty cities; published 6 keep primary `{slug}.jpg` and archive `{slug}--first-edition.jpg` via stateVersions.

**Apply corrections (same day):** only `misto-ukrayina` gets `completed_full_size` on create (`zhongguo-shi` = `first_edition`). Payload rejects `coordinates: null` — omit the group when unknown. Backup: `backups/bernardbolter-pre-megacities-import-20261214T225600Z.dump`.

**Skate-city location fix (2026-12-15):** Backup `backups/bernardbolter-pre-skate-city-locations-20261214T231022Z.dump`. `skateWorld.json` is legacy globe country MultiPolygon only — **no spot lat/lng** (leave empty). Locations schema has **no city field**.

**Skate-city location rewrite v2 (2026-12-15):** Backup `backups/bernardbolter-pre-skate-city-locations-v2-20261214T233212Z.dump`. Source `megacities.json` skate-city.spots (no `allMegacities.json` in repo). 80/80 matched. `region` = `"<city>, <state>"`; `country` = `United States`; `videoUrl` + `videoType=skate`; `videoNote` = `"<title> — <skaters>"`; lat/lng left empty.

**Derivatives:** resize job / URL helpers now name `{primaryImageBasename}-400w/-800w/-1200w`. When primary is `{slug}.jpg`, names stay identical to the old slug-canonical keys.

---

## Part 47 — Photo record v2 join and photo 3 (2026-12-21)

**Join:** Payload can resolve `on: 'ach.sourcePhotoLinks.photo'`, but a join copies `hasMany` from that single relationship and cannot return the array-row `role`. Phase 2b therefore queries artworks by `ach.sourcePhotoLinks.photo` and attaches role in `linkedArtworks`. See `docs/addendum-photo-record-v2-dec2026.md`.

**Neighbours:** `@turf` is not in the repo. Touch/overlap uses `src/lib/sourcePhotos/geo.ts`. After the first Berlin recompute ran for ~30 minutes without writing, neighbour tests were limited to the same level, bbox-prefiltered at ~0.0005°, and run on simplified copies. City records get no neighbours. Original geometry is never stored simplified.

**Photo 3 (live 2026-12-21):** Kept. Year parsers now ignore Commons `QS:` remnants and Wikidata `P`/`Q` ids. Approved writes set `approximateDate = "c. 1860"`, `approximateDateYear = 1860`, `dateFrom = 1860`, `dateTo = 1860`, `datePrecision = circa`, `sourceType = commons`. Status hook left `status = available`. The beforeChange hook also rebuilt `credit` from the new date text. `phash` is now `5c786c3776b591f8`. Object pin is still empty, so Photo 3 has no neighbourhood.

**Schema (live 2026-12-21):** `src/scripts/add-photo-record-v2-schema.ts` ran on production. See `docs/addendum-photo-record-v2-live-dec2026.md`.

**Berlin boundaries (live 2026-12-21):** Imported unpublished: city `berlin`, 12 districts with `bezirk-` slugs, 97 Ortsteile with plain name slugs. Neighbours recomputed in 8410 ms. Photo reassignment updated 0 photos because Photo 3 still has no object pin. The neighbour-algorithm fix was committed as `1fff8f1` and deployed. Studio recompute for Berlin then returned 110 records in 209715 ms.

---

## Part 48 — Photo card pins and painting links (2026-12-21)

**Photo card keys.** `parseSourcePhotoCard` already accepted `objectPin`, `viewpointPin`, `bearing`, `bearingLocked`, `streetView`, and `depicts` (Wikidata `Q` ids). Flat `objectLat`, `objectLng`, `viewpointLat`, and `viewpointLng` were not accepted; they are now. Shareable list: `docs/photo-card-keys.md`.

**Unknown keys.** Before this branch an unknown key and a bad value were both issues, and neither blocked the rest of the card. Unknown keys are now warnings and are skipped. A bad value (`datePrecision`, latitude, `depicts`, and the like) sets `ok` false and blocks the whole card.

**Pin apply.** Applying pins uses the same point-in-polygon neighbourhood assignment as the map (`findSmallestContainingBoundaryId`) unless override is already on or the card sets `neighbourhood`. Bearing is computed from viewpoint → object unless locked (`bearingAfterCard`), matching `sourcePhotosBeforeChange`.

**Painting fields, read only.** On `/studio/paintings/[id]`: `ach.location.keyHistoricalDates` year, event, and `wikiLink` are editable (the date row has no `wikipediaUrl`; `ach.location.wikipediaUrl` is Payload admin only). `colorfulFact` is editable when column `artworks_locales.ach_location_colorful_fact` exists. `olderStory` and `newerStory` exist as localized rich text and are Payload admin only. `ach.sourcePhotoLinks` is the link store for both the painting page and the photo page. No new field on `source-photos`.

**Links.** One main photo per painting. Adding a second main returns 409 until the editor replaces it; the previous main becomes secondary. Studio add, remove, and reorder write `artworks_ach_source_photo_links` directly, then call `recomputeSourcePhotoStatus`. A Local API artwork update was not used: on this database an unscoped artwork read stays in `ClientRead` and does not return. `linkedArtworksForPhoto` reads that link table and the few artwork columns status needs, for the same reason. Payload admin saves of the array still go through artwork `afterChange`, which calls the same recompute inside the save transaction.

---

## Part 49 — Street View display fallback (2026-12-21)

**Display only.** A stored `streetView.panoId` is still saved. The Studio Match today pane is the only Street View surface in this repo. Its embed URL now sends the viewpoint location together with the pano id. Google uses that location only when it cannot find the panorama. When a keyless thumbnail probe answers 400, the pane drops the pano id from the iframe and shows “stored panorama unavailable — showing nearest”. The Street View metadata API is not enabled on the embed key, so it is not used for this check. A network failure or any other response leaves the stored pano in the iframe.

---

## Part 50 — Depicts Add 401 and Studio notices (2026-12-22)

**Cause.** Depicts “Add” posts to `/api/studio/subjects/search`. That route returned 401 `{ "error": "Unauthorized" }` from `requireStudio` before it looked up or created the subject. Search GET uses the same helper and succeeded when the cookie was present, so the hits and the Add button still appeared. The Add fetch did not set `credentials: 'include'`. `requireStudio` read `next/headers()` rather than the route `Request`; that can omit the cookie on a client POST. The photo save route used the same helper and the same 401 JSON. Commit `1ed0809` did not drop Add’s `onClick` or `type="button"`. Production CSRF allowlist length is 0, so an Origin mismatch is not the live cause.

**Fix.** `requireStudio(request)` prefers the incoming request headers, and every studio route passes `request`. Studio writes send the session cookie through `studioFetch` (or `credentials: 'include'`). A 401 shows “Your Studio login has expired — log in again” under the studio header, with a button to `/studio/login?from=<current page>`. If the photo form is dirty, that button asks before leaving. Errors sit next to the control that caused them and in a top-right toast that stays until dismissed. Success toasts fade. `401` / `Unauthorized` reads “Your login has expired”. `409` `main-exists` reads “This painting already has a main photo”.

---

## Part 51 — Photo page linked paintings and repainting (2026-12-22)

**Linked paintings.** On `/studio/photos/[id]` each linked painting is shown at 240px wide, `object-fit: contain`, with title, year, and role beside the image. Search hits stay small. The painting page photo roster is unchanged.

**Status reason.** `computeSourcePhotoStatus` now says `painted — Hallesches Tor 1894` (year appended when it is not already in the title), `open for repainting — …`, and `held until YYYY-MM-DD` (or `held until further notice` when the hold has no date). The badge uses that sentence. Linking, unlinking, saving, and the repainting toggle return the recomputed reason and update the badge without a reload.

**Revisited subject.** `ach.neighborhoodCommission.revisitedSubjectAvailable` is the “open for repainting” flag. Studio writes that column directly (`POST /api/studio/paintings/[id]/revisited`) and then recomputes every photo linked to the painting. A Local API artwork update is not used. The toggle is on `/studio/paintings/[id]` and beside each linked painting on the photo page. The limited artwork select used when the colorful-fact column is absent now includes this checkbox.

---

## Part 52 — Link role default (2026-12-22)

**Default.** Linking a photo to a painting uses Main when that painting has no main photo yet, otherwise Secondary. The photo page reads `mainPhotoId` from the painting search. The painting page uses whether its own linked photos already include a main. Link? chips say “Link as main?” or “Link as secondary?”. Changing the Role dropdown overrides that default for the next add.

**In place.** Each linked painting on the photo page has a role dropdown. Changing it writes the same link again. Choosing Main when another main photo exists shows the same Replace main choice as a new link. The painting page already had that dropdown.

---

## Part 53 — Studio file Browse (2026-12-22)

**Cause.** On `/studio/photos/new` the “Browse” control was the browser’s own file-input button. That input sits under `.studio-photo-create input`, which sets `font: inherit` and padding, and Tailwind’s preflight restyles `::-webkit-file-upload-button`. Safari then does not open the picker from that button. There was no separate button calling `.click()`. Field-note Choose file and Use camera did call `.click()`, but the inputs used the `hidden` attribute (`display: none`), which Safari also refuses to open. Episode, beat, and cover inputs inherited the same form-field padding and font. Archive import has no file input; it pastes JSON.

**Fix.** Studio file fields use a visible button and an input that stays in the document without `display: none`. Drag-and-drop on the photo page is unchanged. The styled rules skip `.studio-file-input__control`.

---

## Part 54 — Browse still closed after fe35121 (2026-12-22)

**Live check.** `fe35121` is on the server. The CDN serves `StudioFileInput`, and the click handler is synchronous: the button calls `input.click()`. The input is not disabled. The photo drop zone has no covering fieldset. The remaining fault is the input itself: it is clipped to 1×1 with `clip: rect(0, 0, 0, 0)`. Chrome 150 still opens a file chooser from that programmatic click. Safari treats a clipped file input as unavailable, so Browse still does nothing.

**Fix.** The transparent file input now covers the visible button at full size. The click lands on the input. Drag-and-drop on the photo page is unchanged.

---

## Part 55 — Content fields for History, Is, Neighborhoods (2026-12-23)

**Branch only.** `content-fields`. Production was read, not written. Schema script `src/scripts/add-content-fields-schema.ts` was written and not run. Full report: `docs/addendum-content-fields-dec2026.md`.

**Reused.** `ach.location.colorfulFact`, `keyHistoricalDates.year` / `event` / `wikiLink`, `neighbourhoods.intro`, `neighbourhoods.video`. `Lines` is not `now-lines`.

**Added.** colorfulFact sources; date-row `kind`, `sourceUrl`, `sourceName`, `sourceType`, `singleSource`; collection `now-lines`; city `timeZone`; neighbourhood `videoPoster` and `videoCaptions`; collection `stories`; private artwork `interview[]`; `ach.revealSlider.photoRect`. `storyNotes` and `notes` on source-photos are private.

**Readers.** Empty `sourceUrl` falls back to `wikiLink`. Old rows on `brandenburger-tor-1899` and `cliff-house-1863` were not migrated.

**Public painter text.** Archive page finished text stays `makingNote`. Raw interview stays private.

**photoRect.** `ach.hero.heroFields.photoRect` remains the homepage hero JSON. `ach.revealSlider.photoRect` is the structured AR placement. They do not sync.

**Stories create.** Art/Official still cannot create related `stories` records. Left out.

**Neighbourhood path.** `GET /api/artworks?where[slug][equals]=hallesches-tor-1894&depth=1&limit=1` returns main photo 4 with `neighbourhood` 23. The neighbourhood document is unpublished, so anonymous reads do not populate it.

## Part 56 — ACH protocol and import check (2026-12-23)

**Branch only.** `ach-protocol-and-import-check`. Production was read, not written. Full report: `docs/addendum-ach-protocol-and-import-check-dec2026.md`.

**Import.** Artwork keys are checked against the live Artworks collection config. Unknown names reject the whole paste. `/api/art-official/validate` and the real import use the same check. The forbidden list is unchanged. After a write, a sent field that did not arrive is FAILED.

**August records.** `baker-beach-1935`, `cliff-house-1902`, and `oranienburger-tor-1867` have completed sessions and empty `ach.location` date and fact fields. Those sessions have no `fieldUpdateTimeline`.

**Protocol.** Version 1.1.0. Beat 8b is the ACH place step. `promptBlocks.ts` uses the same text.

**Mismatches.** Protocol now matches the envelope: no dates on `proposedAbstracts`, no slug/title on throughline appends, vision analyses are `text` / `model` / `date` only. `shortTitle`, proposed-abstract dates, and vision conditioning are not importable.

**Locale.** Import writes the default locale `en`. German is not sent.

**Briefing.** Estimated size with protocol 1.1.0 is 97,763 characters: under 100k, over the 95k soft budget.

## Part 57 — Public page payloads (2026-12-23)

**Cause.** `/statement` fetched the artist at depth 3. Throughline `linkedArtworkSlugs` populated as full artwork documents (1,547 nested artworks). The loader was 376 MB / 407 MB cached-item warning. Next refused to cache items over 2 MB, so each throughline render rebuilt that payload, filled the pool of 10, and delayed artwork pages. `/bio`, `/cv`, and `/contact` fetched the same artist at depth 2 (~11–12.5 MB) for the same nested-artwork reason. Artwork pages at depth 2 populated `creator` with that throughlines graph (~5.6 MB of a ~5.7 MB document). `/sessions` at depth 1 populated full artworks (6.06 MB). Artwork-page sessions for `the-thinker` were 2.01 MB.

**Fix.** Public artist pages select only shown fields at depth 0, then hydrate media, slim artwork cards, bio-photo events, and public session glosses. Payload `select: true` on `statementThroughlines` / `bioTimelineEntries` drops nested `linkedArtworkSlugs`; those arrays need nested select. Artwork pages use `ARTWORK_PAGE_DEPTH = 1` and hydrate `series.parentSeries` separately. No denylist select. Pool size stays 10. `/api/corpus/*` unchanged.

**After sizes.** Statement 153 KB, bio 152 KB, CV artist 1.8 KB, contact 5.1 KB, artwork page cache ~13–38 KB, sessions index 314 KB, `the-thinker` sessions 179 KB. Event `megacities-2020` remains 988 KB (under 2 MB). Sitemap 156 KB.

**Payload quirk.** `select: { arrayField: true }` is not equivalent to selecting the array’s nested relationship fields.

## Part 58 — Briefing size (2026-12-23)

**Briefing.** `seriesContext` is omitted from briefing works. It stays on `/api/corpus/{slug}`. The deeper-fields note says so and tells the session to open that page for the painting it is working on.

**Hard limit.** A new briefing over 100,000 characters is not written. The previous `briefing.json` stays. The build reports an error and skips the R2 upload.

**Deploy.** After the health check, `deploy-netcup.sh` runs `corpus:build` when the live protocol version differs from the artifact. A failed corpus build is reported and does not roll back the deploy.

## Part 59 — Studio tab Is (2026-12-23)

**Branch only.** `studio-is-tab`. Production was read, not written. Schema script `src/scripts/add-studio-is-schema.ts` was rehearsed on local `studio_is_test` and not run on production. Full report: `docs/addendum-studio-is-tab-dec2026.md`.

**Empty now-lines.** Production `now-lines` has 0 rows, so `timeOfDay` and `season` may be dropped. The script still refuses the drop if the table is not empty.

**Holidays.** One local file. Liberation Day only in lustrum years. US federal holidays use observed weekend dates. Season starts are astronomical.

**Place names.** `{place}` strips trailing years from the title. Overrides belong in `ach.location.placeName`. Several Berlin titles are missing umlauts or have typos; those need overrides if the opening sentence should use the real spelling.

**CORS.** Live `/api/artworks` with Origin `https://acolorfulhistory.com` did not return `Access-Control-Allow-Origin`. `/api/is` uses the same `/api/*` middleware. Recheck after deploy.

**Restore stop (2026-12-23).** Fresh production backup `/home/bernard/backups/bernardbolter-20261223-1909.sql.gz`. Restore into `studio_is_test` reported `ERROR: schema "pgboss" already exists` in addition to the allowed vector-owner error. Spec: any restore error other than vector is not ignored. Part 1 stopped. Production was not written. `studio_is_test` was not dropped.

**Restore accepted (2026-12-24).** Bernard: the `pgboss` schema error is fine; the schema was only there early, and the row counts match. Keep the restored copy. Do not restore again. Tables, indexes, enums and foreign keys on `studio_is_test` matched production: 236 tables, 867 indexes, 185 enums, 376 foreign keys. Nothing was connected to it.

**Empty fixed sentences (2026-12-24).** The schema script seeded the `is_sentences` row without locale values. Payload then returned `{}` for each template, and `/api/is` emitted empty opening, years and status strings. Defaults in `DEFAULT_IS_SENTENCES` now fill an empty template, and the schema script writes the English and German defaults when those locale rows are missing. This is the built-in wording, not a now-line.

**Private owner names in public artwork fields (2026-12-24).** Backup `/home/bernard/backups/bernardbolter-20261224-1555.sql.gz`. Public artwork fields that named a private owner now say `private collection`. Prices and other wording were left as they were. Changed: `baker-beach-1935` `descriptionLong`; `the-thinker` `ownershipHistory.displayName`; `the-thinker` `provenanceConfidenceLayer` claim. Session `private` flags were left as they were. Public Tier 5 now sends only an allowlist; `agentDraftDescriptionLong` stays stored and is omitted.

**Protocol 1.2.0 (2026-12-24).** Protocol 1.2.0 wins. `sessionNotes` holds protocol version, session length, and skipped steps. Prices, buyers, insurance, private addresses, and names of owners who haven't agreed stay out of the export and go in the PRIVATE NOTE. Import accept/block behaviour is unchanged. Contract wording moved with the protocol: `sessionNotes` notes, worked example, money-field rejection why, and financial forbidden-path note.

---

## Part 61 — Protocol 1.3.0 and map/tour feeds (2026-12-25)

**Protocol 1.3.0 live (2026-12-25).** Published from the Studio protocol flow after backup `/home/bernard/backups/bernardbolter-20261225-1420.sql.gz`. `/art-official/protocol` and `/api/corpus/briefing` report 1.3.0, including step 8c. 1.2.0 is marked old. Production code is still `c20978f`.

**Part 2 branch only (2026-12-25).** `map-and-tour-feeds`, from `main` at `c20978f`. Feeds: `/api/map/paintings`, `/api/map/photographs`, `/api/map/outlines?city=`, `/api/neighbourhood-page/{city}/{slug}`, `/api/tour/{slug}`. Not merged, pushed, or deployed. Production still 404s those addresses. Tours 0. Published neighbourhoods 0. Streets not written. Full report: `docs/addendum-map-and-tour-feeds-dec2026.md`.

**Kotbusser Tor 2018 pin (open).** The spec says this painting uses `ach.mapAndTour.lat/lng` because the photograph is lost. The live record has neither a linked photograph nor a painting pin, so the feed returns no place. Cataloguing still needs to fill the pin.

**Gates count.** Protocol 1.3.0 names 16 gates. Fourteen published paintings are series `gates-of-perception`. Brandenburger Tor 1899 and Hallesches Tor 1901 are `a-colorful-history`. The paintings feed includes all three series, so all 16 appear.

## Part 60 — Tour and map fields (2026-12-25)

**Live (2026-12-25).** Part 1 is on production at `c20978f`. Backup `/home/bernard/backups/bernardbolter-20261225-1350.sql.gz`. Schema script COMMITTED on database `bernardbolter`. Outline fill wrote 404 records, 403 non-null; boundary snapshot md5 `ea70ee620e49545681e98e600ee3d1b6` unchanged. Tours rows 0. Published neighbourhoods 0. Part 2 feeds were not started. Signed-in Studio photo page and tour admin were not opened: both redirect to login, and no live session was available.

**Branch only (superseded by the live entry above).** `tour-and-map-feeds`, from `main` at `cc6e80d`. Production was read, not written. Schema script `src/scripts/add-tour-and-map-schema.ts` was rehearsed twice on local `tour_and_map_test` and not run on production. Full report: `docs/addendum-tour-and-map-fields-dec2026.md`. Part 2 feeds were not started.

**`timelineDate` (resolved 2026-12-25).** The public homepage timeline uses it for layout (`getArtworkDate` / `generateTimeline`). Published `sortIndex` is empty, and 28 published works have a `timelineDate`. Removing it would move those works on the strip, which hard rule 7 forbids. Left in the catalogue answer. The field note now says it is a computed layout date, sent publicly by `/api/catalogue` for the homepage timeline.

**`captureNote`.** New localized public text on `source-photos`. Not the DCS photo field of the same name.

**Tours.** Collection `tours`. Order lives on `stops[]`, not on `ach.mapAndTour.tourSequence`. `tourSequence` stays, marked unused. `tourStopCopy` note now says the text is written in the session from Bernard’s answers and approved by him. No tour row on production. Payload’s own public route is `/api/tours`. The Part 2 website feed is `/api/tour/{slug}`.

**Outlines.** `outline` is a simplified copy of `boundary`. Shared borders are simplified once. On the throwaway copy, all Berlin outlines are 111,852 bytes (`JSON.stringify`), under 200 KB. Kreuzberg stays recognisable (about 86 m maximum deviation). The San Francisco city record has no boundary, so it has no outline. `boundary` is unchanged.

**Neighbourhood privacy.** `hidden`, `releaseState`, `externalId`, and `importedAt` use `privateFieldAccess` (artist or admin). Studio lists and the import script still read them. The pool still filters `hidden` with access override. Anonymous reads omit the four fields.

---

## Standing process

1. Any chat session that finds a spec/reality mismatch, or makes a flow-level decision (retiring a mechanism, resolving an edge case), logs it here **the same session** — not left in chat scrollback for someone to rediscover later.
2. Cursor's confirmations are authoritative over stale specs immediately, even before the underlying spec file is corrected — this doc can run ahead of the specs temporarily; the specs should not be trusted over this doc when they conflict.
3. Bernard is final arbiter on genuine spec-vs-schema intent disagreements.
4. Periodic audits (like 2026-07-23's) sweep this whole file — table parity, open items, and whether "not yet propagated" corrections have actually been propagated — not just schema field names.
5. When this file itself grows unwieldy, split by clear domain boundary (not by "which chat wrote it," which is what caused today's fragmentation) — and merge back here if that split turns out to just move the problem again.
6. **Chat is where reasoning and new entries originate; the file Cursor edits in the repo is canonical.** Draft dated addenda in project-knowledge chat, same format as every existing entry. Hand to Cursor, who merges the addendum into the real file *and*, in the same pass, appends anything discovered while actually touching the schema (confirmations, discrepancies, corrections) — this is already rule 2 above, just stated here as an explicit sequencing step. Cursor's merged version is the one authoritative copy. Refresh the project-knowledge mirror from that canonical version before the next chat session that reasons about this document — don't reason against a copy that's already one Cursor-pass stale.

---
*Source of truth · unified 2026-07-24 · Part 7 addendum 2026-07-28 · Parts 8–10 events + merge from MERGED reading copy + join/session confirmations 2026-07-31 · update whenever the dialogue spec, schema, or session flow changes*
