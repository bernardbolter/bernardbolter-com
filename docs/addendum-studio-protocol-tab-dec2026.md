# Addendum — Studio tab “Protocol” (2026-12-24)

Branch: `studio-protocol-tab`, from `main` at `342554a`. Protocol 1.2.0 was already live. Production database was read only. Schema script written and rehearsed on a local throwaway copy of production. Nothing merged, pushed, or deployed. Waiting for go.

Payload types were regenerated (`pnpm generate:types`).

## What was built

Bernard can edit the cataloguing protocol in Studio, publish it, and every reader follows the live database version. The protocol prose is no longer in the code.

### Data

| Piece | Where |
|---|---|
| Collection `protocol-versions`: `version`, markdown `text`, `status` draft \| live \| old, `changeNote`, `publishedAt` | `src/collections/ProtocolVersions.ts` |
| Collection `protocol-notes`: `note`, `date`, optional `artwork`, `status` open \| used \| dropped | `src/collections/ProtocolNotes.ts` |
| Schema script, one transaction | `src/scripts/add-studio-protocol-schema.ts` |

Only one version is live, and only one draft exists. A live or old version cannot be edited or deleted. The stored text holds `{version}` wherever the number appears. It is filled when shown.

The first live row is 1.2.0, taken word for word from the code that was live at `342554a`. After `{version}` is filled, that text matches `tests/fixtures/protocol-1.2.0-filled.txt` character for character (10,181 characters). The fixture is the before-and-after check, not a second live copy.

### Readers

`/art-official/protocol`, the corpus files, the briefing, and the admin assistant (`promptBlocks.ts` via `buildSystemPrompt.ts`) all use `loadLiveProtocol()`. If the database cannot be read, they use the protocol from the last corpus build. They never fall back to older text in the code.

Session exports still record the version in `sessionNotes`. Import accepts any version that has been live. If that version is not the current one, validate and import say so. A version that has never been live is refused.

### The tab

`/studio/protocol`, menu label **Protocol**, signed-in Studio only.

1. Live version and date, and the protocol the live briefing actually contains. If they differ, the tab says so and offers Rebuild.
2. Draft: markdown editor with preview beside it, below it on a phone. Start a new draft copies the live version. Autosave. Leaving with unsaved text warns first.
3. Diff of draft against live, additions and removals marked.
4. Checks while editing. Stops: unknown field path, invalid select value, blocked field told to be sent, briefing over 100,000 characters, empty text. Warns: field no longer mentioned, missing main section, briefing over 90,000. Field names and select values come from the artwork import schema, Sessions fields, and the vision/envelope import schemas. “Never ask for” lines may name fields.
5. Notes: quick add, open notes beside the draft, tick as used.
6. Versions: old ones readable, with change notes. “Use this as a new draft” copies one into a new draft.

### Publishing

Publish asks for the change note and suggests 1.2.1 for small wording or 1.3.0 for a changed or new step. The server rechecks, then a background job on the existing worker builds the new briefing and corpus beside the current files, checks version, full text, length, work count, and last work, and only then makes the draft live, marks the old live version old, swaps the files, uploads to R2, and clears cache. It reads the public protocol page and briefing back. On failure the old version stays live and the draft is kept.

The job uses the same corpus-build lock as `pnpm corpus:build`, so a publish cannot run beside the nightly build or a second publish. The tab shows progress.

### Deploy

`scripts/deploy-netcup.sh` now reads the live version from the database, or from the last corpus build if the database cannot be read. It no longer reads `ART_OFFICIAL_PROTOCOL_VERSION` from the code.

## Files that still hold an older protocol or session flow

Not deleted.

- `docs/sessions/art-official-session-protocol.md` — superseded July 2026 protocol, marked superseded 2026-10-12
- `docs/sessions/session-flow-revision-brief.md`
- `docs/art-of-additions/session-flow-revision-brief.md`
- `docs/art-of-additions/session-flow-revision-implementation-checklist.md`
- `docs/art-of-additions/session-flow-transcript-eval-rubric.md`
- `docs/sept-revamp/art-official-protocol-contract-brief.md`
- `docs/art-official-dialogue-spec.SUPERSEDED.md`
- `docs/art-official-dialogue-spec.md.rtf`
- `docs/events/art-official-events-dialogue-spec.md`
- `docs/art-official-admin-implementation-plan.md`
- `docs/corpus/art-official-source-of-truth.md` — still names `protocolDocument.ts` as the hand-written source
- `docs/art-official-source-of-truth/art-official-source-of-truth.md`
- `docs/events/art-official-source-of-truth-MERGED.md`
- `docs/addendum-ach-protocol-and-import-check-dec2026.md` — records protocol 1.1.0
- `docs/sessions/sessions-collection-and-importer-brief.md`
- `docs/art-of-additions/sessions-collection-and-importer-brief.md`
- `docs/corpus/cursor-task-sessions-import-bridge.md`
- `src/lib/artOfficial/promptBlocks.ts` — still holds session-flow blocks beside the live protocol text
- `data/corpus/protocol.txt` — local untracked copy of protocol 1.1.0. Production’s last corpus build is 1.2.0. This local file is not the live source.
- `data/corpus/briefing.json` — local copy still contains protocol 1.1.0. Production’s live briefing is 1.2.0.
- `data/corpus/contract.json` — local copy still records protocol 1.1.0.

`tests/fixtures/protocol-1.2.0-filled.txt` is the 1.2.0 snapshot used to seed and to prove the move, not an older protocol.

## Screenshots

Taken against local throwaway database `studio_protocol_test`, signed in. Local `data/corpus/briefing.json` is still protocol 1.1.0, so the tab correctly shows a mismatch and Rebuild. Production’s live briefing is 1.2.0.

- 1280 px: `docs/studio-protocol-tab/protocol-1280.png` (1280×1976) — editor beside preview, open notes beside the draft
- 390 px: `docs/studio-protocol-tab/protocol-390.png` (390×2820) — preview below the editor, notes below the draft

## Tests

`pnpm typecheck`: pass.

`tests/unit/studioProtocolTab.spec.ts`: 8 tests, pass.

- 1.2.0 text same before and after the move, character for character
- unknown field stops publishing
- previously live protocol version accepted; import says when it is not current
- never-ask-for field names allowed
- second draft refused; anonymous users cannot read drafts or notes
- database down uses last corpus build
- two builds at once refused, including publish during nightly build
- failed build leaves the old version live

Related unit files also pass: `artworkImportSchemaCheck`, `buildBriefing`, `buildSystemPrompt`, `contentFields`, `reflectiveWeave`, `applyEnvelopeImport`.

`pnpm test:int`: the failures already known on main remain:

- `tests/unit/middleware.spec.ts` — missing `@/lib/cors`
- `tests/unit/getGridItemContainerSize.spec.ts` — 2 tests
- `tests/unit/mediaPublicUrl.spec.ts`
- `tests/unit/pgboss.spec.ts` — `boss.on`
- `tests/unit/stagedMedia.spec.ts` — `sourcePhotograph` vs `sourcePhotographs`

`tests/int/access-control.int.spec.ts` and `tests/int/api.int.spec.ts` timed out on the first full run and passed on retry.

## Schema rehearsal

Local Postgres 16 `studio_protocol_test`, restored from a production dump. `pg_dump` 18 was used because the production server is 17. Restore warning: `transaction_timeout` is unknown on Postgres 16; ignored. Same warning as the Is tab rehearsal.

`npx tsx src/scripts/add-studio-protocol-schema.ts` against `studio_protocol_test`:

1. First run: COMMITTED. Created `protocol_versions` and `protocol_notes`, locked-document columns, and live 1.2.0.
2. Second run: COMMITTED, idempotent.

Filled live text matched the 1.2.0 fixture character for character.

Production `bernardbolter` still has neither `protocol_versions` nor `protocol_notes`. Production was not written.

## Production steps, after go

Empty test database Bernard needs to create: **`studio_protocol_test`**.

1. Create empty `studio_protocol_test` if a server throwaway is wanted. The app user could not create a database for the Is tab; local rehearsal already COMMITTED twice.
2. If a throwaway copy of production can be restored there, run the schema script against it first. Point Payload at that database with `MIGRATION_DATABASE_URL`; the script loads `.env` and would otherwise use production.
3. Run the same script against production, in one transaction. It prints the database name and COMMITTED or ROLLED BACK.
4. Merge, push, deploy. Restart the worker so `publish-protocol` is registered (`--with-worker` if that is the deploy flag in use).
5. Confirm `curl` of `https://bernardbolter.com/art-official/protocol` still shows protocol 1.2.0, character for character with the current live text. Confirm `/api/corpus/briefing` still reports protocol 1.2.0.
6. Confirm `/studio/protocol` shows live 1.2.0 and the live briefing contents.

## Decisions and mismatches

- The schema script seeds 1.2.0 from `tests/fixtures/protocol-1.2.0-filled.txt`, with `1.2.0` stored as `{version}`. After that, readers use the database.
- `ART_OFFICIAL_PROTOCOL_VERSION` remains `'1.2.0'` only as the seed label and as a contract-builder default. Live readers do not take protocol text from it.
- Import version check reads `sessionNotes` for `protocol X.Y.Z`. A paste with no recorded version is still accepted, as before.
- Checks treat hyphenated tokens such as `a-colorful-history` as series values, not field names. `seriesSlug` is accepted because artwork commit already accepts it.
- Local `data/corpus/briefing.json` and untracked `data/corpus/protocol.txt` are still 1.1.0. The Protocol tab on the throwaway server therefore showed a mismatch. That is the local files, not production.
- Browser automation of Studio POST from the Cursor browser returned 401 while GET succeeded. Playwright login and the Protocol tab load succeeded. Screenshots used Playwright. The draft and note on the throwaway database were written with a local seed so the screenshots could show the editor.

Report of other spec deviations: none.
