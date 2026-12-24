import type { CollectionConfig } from 'payload'

import { authenticatedReadStaffWrite } from '@/access/staffAccess'
import { sessionAfterChange } from '@/hooks/sessionAfterChange'
import { sessionPublicPath } from '@/lib/redirects/paths'
import { recordSlugRedirect } from '@/lib/redirects/recordSlugRedirect'
import {
  allocateSessionId,
  buildSessionIdBase,
  readArtworkSlug,
} from '@/lib/sessions/sessionId'

export const Sessions: CollectionConfig = {
  slug: 'sessions',
  labels: { singular: 'Session', plural: 'Sessions' },
  admin: {
    useAsTitle: 'sessionId',
    defaultColumns: [
      'sessionType',
      'status',
      'artworkRecord',
      'dialogueRefinementFlag',
      'createdAt',
    ],
    description:
      'Art/Official session transcripts. Direct collection access is staff-only; completed sessions are exposed via the public Tier 5 corpus API (`/api/corpus/[slug]/sessions`).',
  },
  access: authenticatedReadStaffWrite,
  fields: [
    {
      name: 'sessionId',
      type: 'text',
      unique: true,
      index: true,
      admin: { readOnly: true },
    },
    {
      name: 'sessionType',
      type: 'select',
      required: true,
      options: [
        { label: 'Artwork cataloguing', value: 'artwork-cataloguing' },
        { label: 'Triptych cataloguing', value: 'triptych-cataloguing' },
        { label: 'Connected reading', value: 'connected-reading' },
        { label: 'Artist statement', value: 'artist-statement' },
        { label: 'Biography', value: 'biography' },
        { label: 'Onboarding', value: 'onboarding' },
        { label: 'Annual snapshot', value: 'annual-snapshot' },
        { label: 'Sequencing', value: 'sequencing' },
        { label: 'Episode storyboard', value: 'episode-storyboard' },
        { label: 'Episode assembly', value: 'episode-assembly' },
        { label: 'Event enrichment', value: 'event-enrichment' },
        { label: 'Corpus revisit', value: 'corpus-revisit' },
        { label: 'System design', value: 'system-design' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'revisitOf',
      type: 'relationship',
      relationTo: 'sessions',
      admin: {
        position: 'sidebar',
        description:
          'Set only when sessionType is corpus-revisit. Points to the original session being reopened in light of new corpus context.',
        condition: (data) => data?.sessionType === 'corpus-revisit',
      },
    },
    {
      name: 'linchpinFlag',
      type: 'group',
      admin: {
        description:
          'Set when a session is doing double duty — cataloguing one artwork while surfacing a structural pattern across the corpus. Signals the dialogue agent to pace more slowly and not default to wrap-up once standard fields are checked off.',
      },
      fields: [
        {
          name: 'isLinchpin',
          type: 'checkbox',
          defaultValue: false,
        },
        {
          name: 'note',
          type: 'textarea',
          admin: {
            description: 'What corpus-level pattern this session surfaced, briefly.',
            condition: (_, siblingData) => siblingData?.isLinchpin === true,
          },
        },
      ],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'in-progress',
      options: [
        { label: 'In progress', value: 'in-progress' },
        { label: 'Completed', value: 'completed' },
        { label: 'Abandoned', value: 'abandoned' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'isExemplar',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description:
          'Mark as a reference example for future event-enrichment Phase B prompts (see art-official-events-dialogue-spec.md). Prefer one strong completed event session.',
        condition: (data) => data?.sessionType === 'event-enrichment',
      },
    },
    {
      name: 'artistId',
      type: 'relationship',
      relationTo: 'artists',
      admin: { position: 'sidebar' },
    },
    {
      name: 'primaryArtwork',
      type: 'relationship',
      relationTo: 'artworks',
      admin: {
        position: 'sidebar',
        description:
          'The single artwork this session was cataloguing, if any. Empty for biography/statement-only sessions. Kept in sync with artworkRecord.',
      },
    },
    {
      name: 'mentionedArtworks',
      type: 'relationship',
      relationTo: 'artworks',
      hasMany: true,
      admin: {
        position: 'sidebar',
        description:
          'Every other artwork referenced during the session — comparisons, corpus connections, related works. Queryable independently from primaryArtwork.',
      },
    },
    {
      name: 'artworkRecord',
      type: 'relationship',
      relationTo: 'artworks',
      admin: {
        position: 'sidebar',
        description:
          'Legacy alias for primaryArtwork. Prefer primaryArtwork for new code; both stay in sync.',
      },
    },
    {
      name: 'triptychRecord',
      type: 'relationship',
      relationTo: 'triptychs',
      admin: {
        position: 'sidebar',
        description: 'Optional — link when refining an existing triptych corpus.',
      },
    },
    {
      name: 'episodeRecord',
      type: 'relationship',
      relationTo: 'episodes' as never,
      admin: {
        position: 'sidebar',
        description: 'MoP episode for storyboard or assembly sessions.',
      },
    },
    {
      name: 'eventRecord',
      type: 'relationship',
      relationTo: 'events',
      admin: {
        position: 'sidebar',
        description: 'Event stub being enriched — also used for completed event-enrichment sessions exposed at Tier 5.',
      },
    },
    {
      name: 'eventDialoguePhase',
      type: 'select',
      defaultValue: 'phase-a-research',
      options: [
        { label: 'Phase A — Research (Haiku)', value: 'phase-a-research' },
        { label: 'Phase B — Reasoning (Sonnet)', value: 'phase-b-reasoning' },
      ],
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => data.sessionType === 'event-enrichment',
        description:
          'Two-phase event dialogue. Phase A: authority lookup. Phase B: reflective questions.',
      },
    },
    {
      name: 'eventAuthorityProposals',
      type: 'json',
      admin: {
        description:
          'Pending Phase A authority URI proposals awaiting artist confirmation.',
      },
    },
    {
      name: 'lines',
      type: 'relationship',
      relationTo: 'lines',
      hasMany: true,
      admin: {
        position: 'sidebar',
        description: 'Active Lines this session contributes to.',
      },
    },
    {
      name: 'completedAt',
      type: 'date',
      admin: { position: 'sidebar' },
    },
    {
      name: 'messages',
      type: 'json',
      admin: { description: 'Full Anthropic message array (opaque).' },
    },
    {
      name: 'currentPhase',
      type: 'select',
      options: [
        { label: 'Pre-upload', value: 'pre-upload' },
        { label: 'First sight', value: 'vision' },
        { label: 'Identity', value: 'identity' },
        { label: 'Physical', value: 'physical' },
        { label: 'Classification', value: 'classification' },
        { label: 'Intent', value: 'intent' },
        { label: 'Art historical', value: 'art-historical' },
        { label: 'Late', value: 'late' },
        { label: 'Confirmation', value: 'confirmation' },
      ],
      admin: {
        position: 'sidebar',
        description:
          'Art/Official dialogue phase (model tiering). Updated by set_phase or manual advance.',
      },
    },
    {
      name: 'tokenLog',
      type: 'json',
      admin: {
        description:
          'Per-turn Anthropic usage (input/output/cache). Staff-only; not exposed on public APIs.',
      },
    },
    {
      name: 'preUploadStep',
      type: 'number',
      min: 1,
      max: 4,
      admin: {
        description:
          'Current pre-upload question (1–4). Updated by Art/Official as the dialogue advances.',
      },
    },
    { name: 'firstImpression', type: 'textarea' },
    { name: 'secondDescription', type: 'textarea' },
    {
      name: 'proposedAbstracts',
      type: 'array',
      labels: { singular: 'Proposed abstract', plural: 'Proposed abstracts' },
      admin: {
        description:
          'Abstracts proposed during the session-close abstract-proposal beat, before they are written to the Artist singleton.',
      },
      fields: [
        {
          name: 'targetCollection',
          type: 'select',
          required: true,
          options: [
            { label: 'Bio timeline', value: 'bio-timeline' },
            { label: 'Statement throughline', value: 'statement-throughline' },
          ],
        },
        { name: 'text', type: 'textarea', required: true },
        {
          name: 'status',
          type: 'select',
          defaultValue: 'proposed',
          options: [
            { label: 'Proposed', value: 'proposed' },
            { label: 'Accepted', value: 'accepted' },
            { label: 'Edited', value: 'edited' },
            { label: 'Rejected', value: 'rejected' },
          ],
        },
        {
          name: 'eventDate',
          type: 'text',
          admin: {
            description: 'Bio-timeline only: when the life-event happened (e.g. "1993").',
            condition: (_, siblingData) => siblingData?.targetCollection === 'bio-timeline',
          },
        },
        {
          name: 'dateRecognized',
          type: 'date',
          admin: {
            description: 'Statement-throughline only: when the pattern was named.',
            condition: (_, siblingData) =>
              siblingData?.targetCollection === 'statement-throughline',
          },
        },
        {
          name: 'linkedArtworks',
          type: 'relationship',
          relationTo: 'artworks',
          hasMany: true,
        },
      ],
    },
    {
      name: 'highlightedMediaSlot',
      type: 'text',
      admin: {
        description:
          'Art/Official: slot id highlighted in the Media uploads panel (set by the agent).',
      },
    },
    {
      name: 'stagedMedia',
      type: 'json',
      admin: {
        description:
          'Art/Official staged media attachments (images, videos, URLs) before commit.',
      },
    },
    {
      name: 'stagedEventMedia',
      type: 'json',
      admin: {
        description:
          'Event enrichment: linked artworks and installation photos pending commit.',
      },
    },
    {
      name: 'fieldUpdateTimeline',
      type: 'json',
      admin: {
        description: 'Array of { field, value, confidence, source, timestamp }.',
      },
    },
    {
      name: 'fieldsCoveredThisSession',
      type: 'array',
      admin: {
        description:
          'Auto-populated at commit: deduplicated field names written during this session (from fieldUpdateTimeline).',
        readOnly: true,
      },
      fields: [{ name: 'field', type: 'text' }],
    },
    {
      name: 'priorFieldConflicts',
      type: 'array',
      admin: {
        description:
          'Auto-populated when an automatic (image-analysis / knowledge-base) field would overwrite a different committed value from a prior session.',
      },
      fields: [
        { name: 'field', type: 'text', required: true },
        { name: 'priorValue', type: 'json' },
        {
          name: 'priorSessionRef',
          type: 'relationship',
          relationTo: 'sessions',
        },
        { name: 'newValue', type: 'json' },
        {
          name: 'resolution',
          type: 'select',
          defaultValue: 'unresolved',
          options: [
            { label: 'Kept prior', value: 'kept-prior' },
            { label: 'Replaced', value: 'replaced' },
            { label: 'Merged', value: 'merged' },
            { label: 'Unresolved', value: 'unresolved' },
          ],
        },
      ],
    },
    {
      name: 'sessionStruggleFlag',
      type: 'group',
      admin: {
        description:
          'Mechanical tooling/schema struggle detection — distinct from dialogueRefinementFlag (artist judgment).',
      },
      fields: [
        { name: 'hasStruggle', type: 'checkbox', defaultValue: false },
        {
          name: 'struggleTypes',
          type: 'select',
          hasMany: true,
          options: [
            { label: 'Commit error', value: 'commit-error' },
            { label: 'Description/upload mismatch', value: 'description-upload-mismatch' },
            { label: 'Blank turn density', value: 'blank-turn-density' },
            { label: 'Unresolved lookup failure', value: 'unresolved-lookup-failure' },
            { label: 'Other', value: 'other' },
          ],
        },
        { name: 'note', type: 'textarea' },
      ],
    },
    { name: 'agentDraftDescriptionShort', type: 'text' },
    { name: 'agentDraftDescriptionLong', type: 'textarea' },
    {
      name: 'agentDraftConceptualKeywords',
      type: 'array',
      labels: { singular: 'Keyword', plural: 'Agent draft keywords' },
      fields: [{ name: 'keyword', type: 'text', required: true }],
    },
    { name: 'agentDraftFormalContributionAssessment', type: 'textarea' },
    {
      name: 'agentModel',
      type: 'text',
      admin: {
        position: 'sidebar',
        description:
          'Model string captured at session start (e.g. claude-sonnet-4-6). Required on public art-official:DialogueSelfAudit nodes.',
      },
    },
    {
      name: 'sessionNotes',
      type: 'textarea',
      admin: {
        description:
          'Protocol version, session length, and skipped steps. No prices, buyers, insurance, private addresses, or names of owners who haven\'t agreed.',
      },
    },
    {
      name: 'weakPhases',
      type: 'select',
      hasMany: true,
      options: [
        { label: 'Pre-upload', value: 'pre-upload' },
        { label: 'First sight', value: 'vision' },
        { label: 'Identity', value: 'identity' },
        { label: 'Physical', value: 'physical' },
        { label: 'Intent', value: 'intent' },
        { label: 'Art historical', value: 'art-historical' },
        { label: 'Classification', value: 'classification' },
        { label: 'Late', value: 'late' },
        { label: 'Confirmation', value: 'confirmation' },
      ],
    },
    { name: 'blindDescriptionUseful', type: 'checkbox' },
    {
      name: 'formalContributionAccuracy',
      type: 'select',
      options: [
        { label: 'Accurate', value: 'accurate' },
        { label: 'Partial', value: 'partial' },
        { label: 'Missed', value: 'missed' },
      ],
    },
    {
      name: 'dialogueRefinementFlag',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Flag for follow-up refinement pass.',
      },
    },
    { name: 'refinementNotes', type: 'textarea' },
    {
      name: 'sequencingSeries',
      type: 'relationship',
      relationTo: 'series',
      admin: {
        description: 'For sequencing sessions — the series being ordered.',
      },
    },
    {
      name: 'legacyRecordId',
      type: 'number',
      admin: {
        description:
          'WordPress databaseId cross-checked during cataloguing (legacy lookup). Read-only reference.',
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        // Keep primaryArtwork and legacy artworkRecord in sync.
        if (data.primaryArtwork != null && data.artworkRecord == null) {
          data.artworkRecord = data.primaryArtwork
        } else if (data.artworkRecord != null && data.primaryArtwork == null) {
          data.primaryArtwork = data.artworkRecord
        }

        // Public URL key: {artwork-slug}-{YYYY-MM-DD} (or session-{date}).
        // Envelope imports may still supply an explicit sessionId.
        if (operation === 'create' && !data.sessionId) {
          let artworkSlug: string | null = null
          const primaryRef = data.primaryArtwork ?? data.artworkRecord
          if (typeof primaryRef === 'object' && primaryRef && 'slug' in primaryRef) {
            artworkSlug = readArtworkSlug(primaryRef as { slug?: string | null })
          } else if (typeof primaryRef === 'number' || typeof primaryRef === 'string') {
            try {
              const art = await req.payload.findByID({
                collection: 'artworks',
                id: primaryRef,
                depth: 0,
                overrideAccess: true,
                req,
              })
              artworkSlug = readArtworkSlug(art)
            } catch {
              artworkSlug = null
            }
          }

          const base = buildSessionIdBase({
            artworkSlug,
            completedAt:
              typeof data.completedAt === 'string' ? data.completedAt : null,
            createdAt: new Date().toISOString(),
          })

          const existing = await req.payload.find({
            collection: 'sessions',
            where: { sessionId: { like: `${base}%` } },
            limit: 100,
            depth: 0,
            overrideAccess: true,
            req,
          })
          const used = new Set(
            existing.docs
              .map((doc) => (typeof doc.sessionId === 'string' ? doc.sessionId : ''))
              .filter(Boolean),
          )
          data.sessionId = allocateSessionId(base, used)
        }

        // Auto-record redirect when sessionId changes (Stage 2 renames + future edits).
        if (operation === 'update') {
          const prev = typeof originalDoc?.sessionId === 'string' ? originalDoc.sessionId.trim() : ''
          const next = typeof data.sessionId === 'string' ? data.sessionId.trim() : prev
          if (prev && next && prev !== next) {
            await recordSlugRedirect(req.payload, {
              fromPath: sessionPublicPath(prev),
              toPath: sessionPublicPath(next),
              source: 'session',
              req,
            })
          }
        }
        return data
      },
    ],
    afterChange: [sessionAfterChange],
  },
}
