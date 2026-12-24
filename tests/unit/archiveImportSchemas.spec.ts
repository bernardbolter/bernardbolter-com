import { describe, expect, it } from 'vitest'

import {
  artworkFieldsImportSchema,
  envelopeImportSchema,
  mapEnvelopeSessionType,
  orderEnvelopeWrites,
  visionAnalysisImportSchema,
} from '@/lib/studio/archiveImportSchemas'

describe('archiveImportSchemas strict validation', () => {
  it('accepts a valid vision single payload', () => {
    const parsed = visionAnalysisImportSchema.safeParse({
      slug: 'gates-iii',
      analyses: [{ text: 'Seen.', model: 'claude-sonnet-4-6', date: '2026-07-23' }],
    })
    expect(parsed.success).toBe(true)
  })

  it('rejects unknown keys on vision analysis entries', () => {
    const parsed = visionAnalysisImportSchema.safeParse({
      slug: 'gates-iii',
      analyses: [
        {
          text: 'Seen.',
          model: 'claude-sonnet-4-6',
          date: '2026-07-23',
          confidence: 0.9,
        },
      ],
    })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      expect(parsed.error.message).toMatch(/Unrecognized key/i)
    }
  })

  it('rejects unknown top-level keys on vision single payloads', () => {
    const parsed = visionAnalysisImportSchema.safeParse({
      slug: 'gates-iii',
      analyses: [{ text: 'Seen.', model: 'claude-sonnet-4-6', date: '2026-07-23' }],
      visionAnalyses: [],
    })
    expect(parsed.success).toBe(false)
  })

  it('accepts vision batch items wrapper', () => {
    const parsed = visionAnalysisImportSchema.safeParse({
      items: [
        {
          slug: 'gates-iii',
          analyses: [{ text: 'A', model: 'gpt-4o', date: '2026-07-23' }],
        },
      ],
    })
    expect(parsed.success).toBe(true)
  })

  it('rejects unknown keys on envelope writes and entries', () => {
    const parsed = envelopeImportSchema.safeParse({
      writes: [
        {
          collection: 'bio-timeline',
          operation: 'append',
          entry: {
            text: 'A life fact.',
            typoField: true,
          },
        },
      ],
    })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      expect(parsed.error.message).toMatch(/Unrecognized key/i)
    }
  })

  it('rejects unknown top-level envelope keys', () => {
    const parsed = envelopeImportSchema.safeParse({
      sourceSessionRef: 'abc',
      writes: [
        {
          collection: 'artworks',
          slug: 'gates-iii',
          fields: { intent: '…' },
        },
      ],
      dryRun: true,
    })
    expect(parsed.success).toBe(false)
  })

  it('accepts artwork-fields single and batch shapes', () => {
    expect(
      artworkFieldsImportSchema.safeParse({
        slug: 'gates-iii',
        fields: { intent: '…' },
      }).success,
    ).toBe(true)

    expect(
      artworkFieldsImportSchema.safeParse({
        items: [{ slug: 'gates-iii', fields: { reasoningStatus: 'complete' } }],
      }).success,
    ).toBe(true)
  })

  it('rejects unknown keys on artwork-fields payloads', () => {
    const parsed = artworkFieldsImportSchema.safeParse({
      slug: 'gates-iii',
      fields: { intent: '…' },
      extra: true,
    })
    expect(parsed.success).toBe(false)
  })

  it('accepts sessions as a collection discriminator', () => {
    const parsed = envelopeImportSchema.safeParse({
      writes: [
        {
          collection: 'sessions',
          operation: 'set',
          sessionId: 'venice-biennale-2007-chat',
          fields: {
            sessionType: 'artwork',
            status: 'completed',
            primaryArtwork: 'venice-in-the-middle',
            messages: [
              { role: 'user', content: 'Blind description…' },
              { role: 'assistant', content: '…' },
            ],
          },
        },
      ],
    })
    expect(parsed.success).toBe(true)
  })

  it('accepts fieldUpdateTimeline on session envelope writes', () => {
    const parsed = envelopeImportSchema.safeParse({
      writes: [
        {
          collection: 'sessions',
          operation: 'set',
          sessionId: 'coverage-session',
          fields: {
            sessionType: 'artwork',
            status: 'completed',
            primaryArtwork: 'gates-iii',
            messages: [{ role: 'user', content: '…' }],
            fieldUpdateTimeline: [
              {
                field: 'intent',
                source: 'conversation',
                timestamp: '2026-07-15T12:00:00.000Z',
                value: '…',
              },
            ],
          },
        },
      ],
    })
    expect(parsed.success).toBe(true)
  })

  it('accepts reinforcingSessions on statement-throughlines append', () => {
    const parsed = envelopeImportSchema.safeParse({
      writes: [
        {
          collection: 'statement-throughlines',
          operation: 'append',
          entry: {
            text: 'Inside/outside as a standing position.',
            linkedArtworkSlugs: ['the-thinker'],
            reinforcingSessions: [
              {
                sessionId: 'basel-switzerland-2026-08-12',
                reinforcementNote: 'Same language unprompted.',
              },
            ],
          },
        },
      ],
    })
    expect(parsed.success).toBe(true)
  })

  it('rejects agentDraft* and DialogueSelfAudit on session fields (.strict)', () => {
    const draft = envelopeImportSchema.safeParse({
      writes: [
        {
          collection: 'sessions',
          operation: 'set',
          sessionId: 'x',
          fields: {
            sessionType: 'artwork',
            status: 'completed',
            messages: [{ role: 'user', content: 'hi' }],
            agentDraftDescriptionShort: 'nope',
          },
        },
      ],
    })
    expect(draft.success).toBe(false)

    const audit = envelopeImportSchema.safeParse({
      writes: [
        {
          collection: 'sessions',
          operation: 'set',
          sessionId: 'x',
          fields: {
            sessionType: 'artwork',
            status: 'completed',
            messages: [{ role: 'user', content: 'hi' }],
            DialogueSelfAudit: { agentModel: 'claude' },
          },
        },
      ],
    })
    expect(audit.success).toBe(false)
  })

  it('accepts sessions fields for mentioned artworks and second description', () => {
    const parsed = envelopeImportSchema.safeParse({
      writes: [
        {
          collection: 'sessions',
          operation: 'set',
          sessionId: 'session-with-mentions',
          fields: {
            sessionType: 'artwork',
            status: 'in-progress',
            primaryArtwork: 'the-thinker',
            mentionedArtworks: ['towers', 'shrine'],
            firstImpression: 'Dense and vertical.',
            secondDescription: 'A slower structural read with axis notes.',
            sessionNotes: 'Resume from this state later.',
            messages: [
              { role: 'user', content: 'First pass' },
              { role: 'assistant', content: 'What structure stands out?', private: true },
            ],
          },
        },
      ],
    })
    expect(parsed.success).toBe(true)
  })

  it('accepts sessions proposedAbstracts with strict row shape', () => {
    const parsed = envelopeImportSchema.safeParse({
      writes: [
        {
          collection: 'sessions',
          operation: 'set',
          sessionId: 'session-with-abstracts',
          fields: {
            sessionType: 'statement',
            status: 'completed',
            messages: [{ role: 'user', content: 'wrap-up' }],
            proposedAbstracts: [
              {
                targetCollection: 'bio-timeline',
                text: 'Early recurring concern with density.',
                status: 'proposed',
              },
              {
                targetCollection: 'statement-throughline',
                text: 'Material restraint as ethical method.',
                status: 'edited',
              },
            ],
          },
        },
      ],
    })
    expect(parsed.success).toBe(true)
  })

  it('rejects unknown keys inside sessions proposedAbstract rows', () => {
    const parsed = envelopeImportSchema.safeParse({
      writes: [
        {
          collection: 'sessions',
          operation: 'set',
          sessionId: 'session-with-bad-abstract',
          fields: {
            sessionType: 'event',
            status: 'completed',
            messages: [{ role: 'assistant', content: 'noted' }],
            proposedAbstracts: [
              {
                targetCollection: 'bio-timeline',
                text: 'A note',
                status: 'accepted',
                typoField: 'unexpected',
              },
            ],
          },
        },
      ],
    })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      expect(parsed.error.message).toMatch(/Unrecognized key/i)
    }
  })

  it('rejects unknown keys on sessions writes', () => {
    const parsed = envelopeImportSchema.safeParse({
      writes: [
        {
          collection: 'sessions',
          operation: 'set',
          sessionId: 'x',
          fields: {
            sessionType: 'artwork',
            status: 'completed',
            messages: [],
            typoField: true,
          },
        },
      ],
    })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      expect(parsed.error.message).toMatch(/Unrecognized key/i)
    }
  })

  it('maps envelope sessionType shorthand to Payload values', () => {
    expect(mapEnvelopeSessionType('artwork')).toBe('artwork-cataloguing')
    expect(mapEnvelopeSessionType('statement')).toBe('artist-statement')
    expect(mapEnvelopeSessionType('event')).toBe('event-enrichment')
    expect(mapEnvelopeSessionType('system-design')).toBe('system-design')
    expect(mapEnvelopeSessionType('artwork-cataloguing')).toBe('artwork-cataloguing')
  })

  it('orders sessions writes before dependent collections', () => {
    const ordered = orderEnvelopeWrites([
      { collection: 'statement-throughlines' as const },
      { collection: 'artworks' as const },
      { collection: 'sessions' as const },
      { collection: 'bio-timeline' as const },
      { collection: 'sessions' as const },
    ])
    expect(ordered.map((w) => w.collection)).toEqual([
      'sessions',
      'sessions',
      'statement-throughlines',
      'artworks',
      'bio-timeline',
    ])
  })
})
