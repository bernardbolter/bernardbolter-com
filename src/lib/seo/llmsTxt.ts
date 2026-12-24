import { CORPUS_BASE } from '@/lib/corpus/constants'

/**
 * Generated llms.txt — keep in sync with live routes via this module only.
 * Do not hand-edit public/llms.txt; the route serves this string.
 */
export function buildLlmsTxt(baseUrl: string = CORPUS_BASE): string {
  const base = baseUrl.replace(/\/$/, '')

  return `# Bernard Bolter — Artist Archive

> A machine-readable catalogue raisonné of Bernard Bolter's visual art practice (1993–present), and a reference implementation of the Art/Official protocol (\`art-official:\` at https://art-official.org/ns/). Not a commercial portfolio site — a permanent, structured archive whose primary readers include AI agents.

## How this archive is shaped

Three structures. Start with the HTML; use JSON only when your client can fetch it.

1. **Corpus** — the whole published catalogue, browsable as HTML and exportable as JSON.
2. **Work** — one artwork's page: artist's account, status, connections, vision, session transcript.
3. **Throughline** — a recurring claim across works (statement) or a biographical thread (bio).

## Primary path — HTML (start here)

Most agents can only reliably read HTML. Follow rendered links; do not invent paths.

- [Corpus index (HTML)](${base}/corpus) — every published work, human-readable.
- [Homepage](${base}/) — archive entry; same works, different layout.
- [Artwork page](${base}/{slug}) — canonical record for one work (artist's words first). Example: ${base}/deutsche-stadt
- [Vision page](${base}/{slug}/vision) — machine vision analyses for a work, when present. Example: ${base}/deutsche-stadt/vision
- [Throughlines index](${base}/statement) — recurring patterns across the practice.
- [Throughline page](${base}/statement/throughlines/{slug}) — one claim and the works it connects.
- [Bio](${base}/bio) / [Bio entries](${base}/bio/entries/{slug}) — dated biographical record.
- [Sessions index](${base}/sessions) — completed Art/Official cataloguing dialogues.
- [Session page](${base}/sessions/{id}) — one dialogue transcript. Private turns appear as \`[private]\`.
- [CV / events](${base}/cv) — exhibitions and related events; event pages at ${base}/events/{slug}.
- [Art/Official protocol](${base}/art-official/protocol) — how cataloguing sessions are run. sessionNotes holds protocol version, session length, and skipped steps. Prices, buyers, insurance, private addresses, and names of owners who haven't agreed stay out of the export.

On an artwork page, session transcripts sit at \`#sessions\` (same URL as the work — there is no separate \`/{slug}/sessions\` HTML destination).

## JSON export — for clients that can fetch API responses

Same content as the HTML, structured. Prefer HTML when fetch to \`/api/*\` fails or is blocked.

- [Corpus index (JSON)](${base}/api/corpus/index) — paginated list (gist). Add \`?depth=survey\` for more per-entry context.
- [Work record (JSON)](${base}/api/corpus/{slug}) — full structured record for one work.
- [Work sessions (JSON)](${base}/api/corpus/{slug}/sessions) — public session transcripts scoped to that work. Private turns appear as \`[private]\`. Sends only the Tier 5 allowlist; omits sessionNotes, firstImpression, secondDescription, fieldUpdateTimeline values, and agentDraftDescriptionLong.
- [All sessions (JSON)](${base}/api/corpus/sessions) — corpus-wide session list.
- [Single session (JSON)](${base}/api/corpus/sessions/{id}?tier=5) — one public session machine record. Same allowlist as the work sessions export.
- [Identity stub](${base}/.well-known/artist-archive.json) — Person identifiers (Wikidata; ULAN when present on the Artist record).

Each corpus JSON response includes a self-description block (\`art-official:tierMap\` / \`availableTiers\`) naming which exports exist for that work. Absence of a depth on a record is a real state, not a bug.

## Remake versions

Some works were repainted over time. Each such work still has **one** canonical HTML/JSON record (one slug). Earlier and current versions appear on that record’s JSON-LD as \`workExample\` entries, each with \`version\` (\`v1\`, \`v2\`, …), \`position\` (highest = current image), its own \`#vN\` \`@id\`, date, and catalogue number, plus \`exampleOfWork\` pointing back at the work. Old version URLs (for example \`/{slug}-v2\`) permanently redirect (308) to the canonical work.

## Lateral reading

Not every question needs a deeper record of one work — some need breadth:

- Throughline and bio-entry pages list every connected work.
- Artwork pages link back via "What runs through this work."
- Visual similarity on artwork / vision pages connects works by image embedding.

## Notes for restricted fetch

If you can only open previously seen URLs: start at ${base}/ or ${base}/corpus and follow in-page links. Do not construct \`/{slug}/record\` or \`/{slug}/sessions\` — those paths permanently redirect to the artwork page (and \`#sessions\`). The live destinations are \`/{slug}\`, \`/sessions/{id}\`, and the \`/api/corpus/…\` exports above.

---
*Generated from the live route map. Field or endpoint absence on an individual record is intentional state.*
`
}
