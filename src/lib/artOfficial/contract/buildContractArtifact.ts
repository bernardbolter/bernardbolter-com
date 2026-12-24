import { listForbiddenFieldPaths } from '@/lib/artOfficial/fieldAllowlist'
import {
  ART_OFFICIAL_CONTRACT_TITLE,
  ART_OFFICIAL_CONTRACT_VERSION,
  ART_OFFICIAL_PROTOCOL_VERSION,
} from '@/lib/artOfficial/contract/versions'
import type { ArtOfficialContract, ContractFieldRow } from '@/lib/artOfficial/contract/types'
import { CORPUS_BASE } from '@/lib/corpus/constants'

function field(
  name: string,
  type: string,
  opts: Partial<Omit<ContractFieldRow, 'name' | 'type'>> & { notes?: string } = {},
): ContractFieldRow {
  return {
    name,
    type,
    required: opts.required ?? false,
    enumValues: opts.enumValues ?? null,
    readOnly: opts.readOnly ?? false,
    agentWritable: opts.agentWritable ?? true,
    notes: opts.notes ?? '',
  }
}

/**
 * Emit the import contract from live code surfaces — never hand-written field lists.
 * Call from the nightly corpus build (and emergency rebuild).
 */
export function buildArtOfficialContract(
  generatedAt: string = new Date().toISOString(),
  protocolVersion: string = ART_OFFICIAL_PROTOCOL_VERSION,
): ArtOfficialContract {
  const forbidden = listForbiddenFieldPaths()

  const workedExampleEnvelope = {
    sourceSessionRef: 'the-thinker-2026-07-15',
    writes: [
      {
        collection: 'sessions',
        operation: 'set',
        sessionId: 'the-thinker-2026-07-15',
        fields: {
          sessionType: 'artwork',
          status: 'completed',
          primaryArtwork: 'the-thinker',
          mentionedArtworks: [],
          firstImpression: 'Artist blind description before upload…',
          secondDescription: 'Formal re-ask response…',
          sessionNotes: `protocol ${protocolVersion}; short`,
          messages: [
            { role: 'user', content: '…' },
            { role: 'assistant', content: '…' },
          ],
          fieldUpdateTimeline: [
            {
              field: 'intent',
              source: 'conversation',
              timestamp: '2026-07-15T14:00:00.000Z',
            },
          ],
          proposedAbstracts: [
            {
              targetCollection: 'statement-throughline',
              text: 'Cross-work pattern text…',
              status: 'accepted',
            },
          ],
        },
      },
      {
        collection: 'artworks',
        slug: 'the-thinker',
        operation: 'set',
        fields: {
          intent: '…',
          formalContributionAssessment: '…',
          makingNote: '…',
          currentLocation: {
            category: 'artists-studio',
            locationDetail: 'Studio detail…',
          },
        },
      },
      {
        collection: 'bio-timeline',
        operation: 'append',
        entry: {
          eventDate: '1993',
          text: '…',
          sourceSessionRef: 'the-thinker-2026-07-15',
          linkedArtworkSlugs: ['the-thinker'],
        },
      },
      {
        collection: 'statement-throughlines',
        operation: 'append',
        entry: {
          dateRecognized: '2026-07-15',
          text: '…',
          sourceSessionRef: 'the-thinker-2026-07-15',
          linkedArtworkSlugs: ['the-thinker'],
          reinforcingSessions: [
            {
              sessionId: 'basel-switzerland-2026-08-12',
              reinforcementNote:
                'Same inside/outside language used unprompted on the Basel revisit.',
            },
          ],
        },
      },
    ],
  }

  return {
    'art-official:contractVersion': ART_OFFICIAL_CONTRACT_VERSION,
    'art-official:protocolVersion': protocolVersion,
    'art-official:generatedAt': generatedAt,
    'art-official:supersedesNote':
      'This contract is generated from the live importer and allowlist. Live endpoints and this file supersede hand-written field lists in older docs.',
    title: ART_OFFICIAL_CONTRACT_TITLE,
    endpoints: [
      {
        method: 'POST',
        path: `${CORPUS_BASE}/api/studio/archive/envelope`,
        role: 'Commit multi-collection envelope (studio auth)',
      },
      {
        method: 'POST',
        path: `${CORPUS_BASE}/api/studio/archive/artwork-fields`,
        role: 'Artwork fields only (studio auth)',
      },
      {
        method: 'POST',
        path: `${CORPUS_BASE}/api/studio/archive/vision-analyses`,
        role: 'Vision analyses import (studio auth); key is analyses, not visionAnalyses',
      },
      {
        method: 'POST',
        path: `${CORPUS_BASE}/api/art-official/validate`,
        role: 'Dry-run validate — accepted / rejected / silently dropped; commits nothing',
      },
      {
        method: 'GET',
        path: `${CORPUS_BASE}/api/corpus/briefing`,
        role: 'Nightly briefing (protocol + contract + corpus)',
      },
      {
        method: 'GET',
        path: `${CORPUS_BASE}/api/corpus/index`,
        role: 'Tier 1 index; ?depth=survey for Tier 2',
      },
      {
        method: 'GET',
        path: `${CORPUS_BASE}/api/corpus/{slug}`,
        role: 'Tier 4 full record',
      },
      {
        method: 'GET',
        path: `${CORPUS_BASE}/api/corpus/{slug}/sessions`,
        role: 'Tier 5 public sessions (allowlist only; private turns as [private]; omits sessionNotes, firstImpression, secondDescription, timeline values, agentDraftDescriptionLong)',
      },
      {
        method: 'GET',
        path: `${CORPUS_BASE}/art-official/contract`,
        role: 'Human-readable contract (this document)',
      },
      {
        method: 'GET',
        path: `${CORPUS_BASE}/art-official/protocol`,
        role: 'Human-readable protocol',
      },
    ],
    envelope: {
      topLevel: [
        field('sourceSessionRef', 'string | number', {
          notes: 'Optional default for append sourceSessionRef',
        }),
        field('writes', 'array', {
          required: true,
          notes: 'Min 1. Sessions writes run before bio/throughline appends.',
        }),
      ],
      collections: [
        {
          collection: 'sessions',
          operation: 'set',
          topLevelKeys: [
            field('collection', "'sessions'", { required: true }),
            field('operation', "'set'", { required: true }),
            field('sessionId', 'string', {
              required: true,
              notes: 'Top-level — not inside fields',
            }),
            field('fields', 'object', { required: true }),
          ],
          fields: [
            field('sessionType', 'enum', {
              required: true,
              enumValues: [
                'artwork',
                'statement',
                'event',
                'system-design',
                'artwork-cataloguing',
                'artist-statement',
                'event-enrichment',
              ],
              notes: 'Shorthand mapped to live Payload sessionType',
            }),
            field('status', 'enum', {
              required: true,
              enumValues: ['in-progress', 'completed'],
              notes: 'abandoned exists on Sessions but is rejected by envelope Zod',
            }),
            field('messages', '{role,content,private?}[]', {
              required: true,
              enumValues: null,
              notes:
                'role: user | assistant. Optional private:true hides that turn on every public surface as [private]. Re-import keeps existing private flags by index, or refuses if a flagged turn would be dropped.',
            }),
            field('primaryArtwork', 'string slug', {}),
            field('mentionedArtworks', 'string[]', {}),
            field('firstImpression', 'string', {
              notes:
                'Artist pre-upload blind text — private. Stored on the session; omitted from public Tier 5 and HTML.',
            }),
            field('secondDescription', 'string', {
              notes:
                'Formal re-ask response. Stored on the session; omitted from public Tier 5 and HTML.',
            }),
            field('sessionNotes', 'string', {
              notes:
                'Not notes. Protocol version, session length, and skipped steps. No prices, buyers, insurance, private addresses, or names of owners who haven\'t agreed. Stored on the session; omitted from public Tier 5 and HTML.',
            }),
            field('proposedAbstracts', 'array', {
              notes:
                'targetCollection: bio-timeline | statement-throughline (singular); status proposed|accepted|edited|rejected',
            }),
            field('fieldUpdateTimeline', 'array', {
              notes:
                'Optional coverage. Entries passthrough; field name required. Public Tier 5 omits timeline values.',
            }),
          ],
        },
        {
          collection: 'artworks',
          operation: 'set',
          topLevelKeys: [
            field('collection', "'artworks'", { required: true }),
            field('slug', 'string', {
              required: true,
              notes: 'Top-level — not inside fields',
            }),
            field('operation', "'set'", { notes: 'Optional; defaults to set' }),
            field('fields', 'Record<string, unknown>', { required: true }),
          ],
          fields: [
            field('(any artwork path that exists on the Artworks schema and is not forbidden)', 'varies', {
              notes:
                'Artwork keys are checked against the live Artworks collection config, including dotted paths, nested groups, and array-row keys. Unknown names reject the whole paste. Forbidden paths stay on the denylist.',
            }),
          ],
        },
        {
          collection: 'bio-timeline',
          operation: 'append',
          topLevelKeys: [
            field('collection', "'bio-timeline'", { required: true }),
            field('operation', "'append'", { required: true }),
            field('entry', 'object', { required: true }),
          ],
          fields: [
            field('text', 'string', { required: true }),
            field('eventDate', 'string', {}),
            field('sourceSessionRef', 'string | number', {}),
            field('linkedArtworkSlugs', 'string[]', {}),
            field('visibility', 'public | private', {}),
          ],
        },
        {
          collection: 'statement-throughlines',
          operation: 'append',
          topLevelKeys: [
            field('collection', "'statement-throughlines'", {
              required: true,
              notes: 'Plural. Singular statement-throughline fails Zod.',
            }),
            field('operation', "'append'", { required: true }),
            field('entry', 'object', { required: true }),
          ],
          fields: [
            field('text', 'string', { required: true }),
            field('dateRecognized', 'string', {}),
            field('sourceSessionRef', 'string | number', {}),
            field('linkedArtworkSlugs', 'string[]', {}),
            field('reinforcingSessions', '{sessionId, reinforcementNote?}[]', {
              notes:
                'Sessions that independently corroborate this throughline. sessionId is Sessions.sessionId (resolved on apply). Re-pasting the same claim text merges new rows onto the existing throughline.',
            }),
            field('visibility', 'public | private', {}),
          ],
        },
      ],
      sessionTypeMap: {
        artwork: 'artwork-cataloguing',
        statement: 'artist-statement',
        event: 'event-enrichment',
        'system-design': 'system-design',
        'artwork-cataloguing': 'artwork-cataloguing',
        'artist-statement': 'artist-statement',
        'event-enrichment': 'event-enrichment',
      },
    },
    visionImport: {
      key: 'analyses',
      notKey: 'visionAnalyses',
      entryFields: ['text', 'model', 'date'],
    },
    artworkForbidden: forbidden.filter((p) => p.startsWith('artworks.')),
    artworkForbiddenNotes: [
      'Leave these out of the export completely. They go in the separate PRIVATE NOTE, and Bernard enters them in the admin.',
      'loanHistory and exhibitionHistory are forbidden as free-text — use Events tools.',
      'reasoningStatus is derived from session messages + why-fields — never paste it.',
      'Unknown artwork names reject the whole paste. Paths listed here stay forbidden even when they exist on the schema.',
    ],
    artworkAllowedProvenance: [
      'ownershipHistory',
      'provenanceConfidenceLayer',
      'provenanceOriginKnown',
      'currentLocation',
    ],
    artHistoricalReferencesShape:
      '[{ name, matchStrategy: "fuzzy-match-or-create", relevanceNote? }] — prose strings rejected',
    rejections: [
      {
        keyOrField: 'unknown envelope / entry keys',
        where: 'archiveImportSchemas.ts .strict()',
        why: 'Zod rejects the whole paste for one misspelled key',
        behaviour: 'hard-reject',
      },
      {
        keyOrField: 'visionAnalyses (import key)',
        where: 'visionAnalysisImportSchema',
        why: 'Import key is analyses; Payload storage field remains visionAnalyses',
        behaviour: 'hard-reject',
      },
      {
        keyOrField: 'statement-throughline (collection)',
        where: 'envelopeWriteSchema',
        why: 'Collection key must be plural statement-throughlines',
        behaviour: 'hard-reject',
      },
      {
        keyOrField: 'notes (session)',
        where: 'sessionFieldsSchema',
        why: 'Field is sessionNotes',
        behaviour: 'hard-reject',
      },
      {
        keyOrField: 'agentDraft* (session fields)',
        where: 'sessionFieldsSchema .strict()',
        why: 'Process-layer drafts live on the admin/chat commit path only — never in the multi-collection envelope. Do not paste agentDraftDescriptionShort/Long, agentDraftConceptualKeywords, or agentDraftFormalContributionAssessment.',
        behaviour: 'hard-reject',
      },
      {
        keyOrField: 'DialogueSelfAudit / art-official:DialogueSelfAudit',
        where: 'sessionFieldsSchema .strict()',
        why: 'Process-integrity node is projected from live session fields at Tier 5 read time. It is not an envelope write key — admin/chat owns those fields.',
        behaviour: 'hard-reject',
      },
      {
        keyOrField: 'reasoningStatus',
        where: 'applyEnvelopeImport + fieldAllowlist',
        why: 'Derived; stripped with warning if pasted',
        behaviour: 'strip-with-warning',
      },
      {
        keyOrField: 'salesRecord / askingPrice / insurance* / gallery*',
        where: 'fieldAllowlist FORBIDDEN',
        why: 'Leave these out of the export completely. They go in the separate PRIVATE NOTE, and Bernard enters them in the admin.',
        behaviour: 'hard-reject',
      },
      {
        keyOrField: 'loanHistory / exhibitionHistory',
        where: 'fieldAllowlist FORBIDDEN',
        why: 'Free-text blocked — route through Events',
        behaviour: 'hard-reject',
      },
      {
        keyOrField: 'artHistoricalReferences (prose)',
        where: 'validateArtHistoricalReferencesValue',
        why: 'Structured array only',
        behaviour: 'hard-reject',
      },
      {
        keyOrField: 'bad relationship shapes / unknown tags',
        where: 'buildArtworkPatch sanitize / resolveArtworkCommitReferences',
        why: 'Invalid relationship values removed from patch; post-import compare then reports FAILED if the sent field did not arrive',
        behaviour: 'silent-drop',
      },
      {
        keyOrField: 'unknown artwork field name',
        where: 'validateArtworkImportFields (validate + import)',
        why: 'Key is not on the live Artworks collection config',
        behaviour: 'hard-reject',
      },
      {
        keyOrField: 'status: abandoned (envelope)',
        where: 'sessionFieldsSchema',
        why: 'Envelope only accepts in-progress | completed',
        behaviour: 'hard-reject',
      },
    ],
    workedExampleEnvelope,
    reasoningStatusNote:
      'reasoningStatus is derived at build/read time from (completed primary session with messages.length > 0) AND a why-field (intent | formalContributionAssessment | descriptionShort | workContext). Do not paste it. Coverage counts come from the nightly artifact.',
    coverageNote:
      'Catalogued counts and status filters are emitted from the corpus artifact (art-official:coverage). Never hard-code coverage numbers into protocol prose.',
  }
}
