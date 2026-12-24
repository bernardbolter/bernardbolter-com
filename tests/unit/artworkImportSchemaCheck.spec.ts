import { describe, expect, it, vi } from 'vitest'

import { missingArtworkImportFields } from '@/lib/artOfficial/compareArtworkImportSaved'
import { validateEnvelopeDryRun } from '@/lib/artOfficial/contract/validateEnvelopeDryRun'
import { getArtOfficialProtocolDocument } from '@/lib/artOfficial/protocol/protocolDocument'
import { getAchBeat8bText } from '@/lib/artOfficial/protocol/achBeat8b'
import { buildAchSessionBlock } from '@/lib/artOfficial/promptBlocks'
import {
  buildArtworkPatchFromTimeline,
  mergeArtworkPatches,
} from '@/lib/artOfficial/buildArtworkPatch'
import { validateArtworkImportFields } from '@/lib/artOfficial/validateArtworkImportFields'
import { ART_OFFICIAL_PROTOCOL_VERSION } from '@/lib/artOfficial/contract/versions'
import { applyEnvelopeImport } from '@/lib/studio/applyEnvelopeImport'

const halleschesAchPaste = {
  sourceSessionRef: 'hallesches-tor-1894-validate-only',
  writes: [
    {
      collection: 'artworks' as const,
      slug: 'hallesches-tor-1894',
      operation: 'set' as const,
      fields: {
        'ach.location.keyHistoricalDates': [
          {
            year: 1738,
            event: 'Hallesches Tor stands as a southern gate of Berlin.',
            kind: 'event',
            sourceUrl: 'https://en.wikipedia.org/wiki/Hallesches_Tor',
            sourceName: 'Wikipedia',
            sourceType: 'article',
            singleSource: false,
          },
          {
            year: 1894,
            event: 'The source photograph records the gate.',
            kind: 'photograph',
            sourceUrl: 'https://example.org/hallesches-tor-1894-photo',
            sourceName: 'Source photograph record',
            sourceType: 'source-photograph',
            singleSource: false,
          },
          {
            year: 2015,
            event: 'Bernard Bolter paints Hallesches Tor.',
            kind: 'painting',
            sourceUrl: 'https://bernardbolter.com/hallesches-tor-1894',
            sourceName: 'bernardbolter.com',
            sourceType: 'artist-archive',
            singleSource: false,
          },
        ],
        'ach.location.colorfulFact':
          'Hallesches Tor was named for the road south toward Halle.',
        'ach.location.colorfulFactSourceUrl':
          'https://en.wikipedia.org/wiki/Hallesches_Tor',
        'ach.location.colorfulFactSourceName': 'Wikipedia',
      },
    },
  ],
}

describe('artwork import schema check', () => {
  it('rejects an invented artwork field and names it', () => {
    const result = validateEnvelopeDryRun({
      writes: [
        {
          collection: 'artworks',
          slug: 'hallesches-tor-1894',
          operation: 'set',
          fields: { inventedAchAnswer: 'lost' },
        },
      ],
    })
    expect(result.ok).toBe(false)
    expect(result.wholePasteRejected).toBe(true)
    expect(result.rejected.some((row) => /inventedAchAnswer is not a field/.test(row.reason))).toBe(
      true,
    )
  })

  it('rejects a missing ach. prefix and suggests the real path', () => {
    const result = validateEnvelopeDryRun({
      writes: [
        {
          collection: 'artworks',
          slug: 'hallesches-tor-1894',
          operation: 'set',
          fields: { keyHistoricalDates: [] },
        },
      ],
    })
    expect(result.wholePasteRejected).toBe(true)
    expect(
      result.rejected.some((row) =>
        row.reason.includes(
          'keyHistoricalDates is not a field. Did you mean ach.location.keyHistoricalDates?',
        ),
      ),
    ).toBe(true)
  })

  it('rejects a wrong keyHistoricalDates row key', () => {
    const check = validateArtworkImportFields({
      'ach.location.keyHistoricalDates': [
        { year: 1894, event: 'Gate photographed.', wikipediaUrl: 'https://example.org' },
      ],
    })
    expect(check.ok).toBe(false)
    expect(check.issues.some((issue) => /wikipediaUrl is not a field/.test(issue.reason))).toBe(
      true,
    )
  })

  it('rejects a wrong select value', () => {
    const check = validateArtworkImportFields({
      'ach.location.keyHistoricalDates': [
        { year: 1894, event: 'Gate photographed.', kind: 'wiki' },
      ],
    })
    expect(check.ok).toBe(false)
    expect(check.issues.some((issue) => /kind/.test(issue.path) && /not allowed/.test(issue.reason))).toBe(
      true,
    )
  })

  it('accepts a correct full ACH paste for hallesches-tor-1894 without importing', () => {
    const result = validateEnvelopeDryRun(halleschesAchPaste)
    expect(result.ok).toBe(true)
    expect(result.wholePasteRejected).toBe(false)
    expect(result.rejected).toHaveLength(0)
  })

  it('keeps money fields on the forbidden list without treating them as unknown', () => {
    const result = validateEnvelopeDryRun({
      writes: [
        {
          collection: 'artworks',
          slug: 'hallesches-tor-1894',
          operation: 'set',
          fields: { askingPrice: 1200 },
        },
      ],
    })
    expect(result.ok).toBe(false)
    expect(result.wholePasteRejected).toBe(false)
    expect(result.rejected.some((row) => /FORBIDDEN/.test(row.reason))).toBe(true)
  })
})

describe('artwork import merge, arrays, and locale', () => {
  it('builds a dotted colorfulFact patch that does not mention sibling ach keys', () => {
    const patch = buildArtworkPatchFromTimeline([
      {
        targetCollection: 'artworks',
        field: 'ach.location.colorfulFact',
        value: 'One sentence.',
      },
    ])
    expect(patch).toEqual({ ach: { location: { colorfulFact: 'One sentence.' } } })
    expect(JSON.stringify(patch)).not.toContain('keyHistoricalDates')
    expect(JSON.stringify(patch)).not.toContain('wikipediaUrl')
  })

  it('replaces arrays when merging patches', () => {
    const merged = mergeArtworkPatches(
      { ach: { location: { keyHistoricalDates: [{ year: 1863, event: 'old' }] } } },
      { ach: { location: { keyHistoricalDates: [{ year: 1902, event: 'new' }] } } },
    )
    expect(merged).toEqual({
      ach: { location: { keyHistoricalDates: [{ year: 1902, event: 'new' }] } },
    })
  })

  it('rejects a localized {en, de} map on import fields', () => {
    const check = validateArtworkImportFields({
      'ach.location.colorfulFact': { en: 'English sentence.', de: 'Deutscher Satz.' },
    })
    expect(check.ok).toBe(false)
    expect(check.issues[0]?.reason).toMatch(/locale "de"/)
  })

  it('reports a sent field that is missing after save as FAILED', () => {
    const missing = missingArtworkImportFields(
      { 'ach.location.colorfulFact': 'One sentence.' },
      { ach: { location: {} } },
    )
    expect(missing).toContain('ach.location.colorfulFact')
  })
})

describe('ACH protocol 1.2.0', () => {
  it('raises the protocol version and includes step 8b from the shared source', () => {
    expect(ART_OFFICIAL_PROTOCOL_VERSION).toBe('1.2.0')
    const protocol = getArtOfficialProtocolDocument()
    expect(protocol.version).toBe('1.2.0')
    expect(protocol.text).toContain('## FIVE RULES, ALWAYS')
    expect(protocol.text).toContain("unless he says they're happy to be named")
    expect(protocol.text).toContain('### 8b. The place (A Colorful History)')
    expect(protocol.text).toContain(getAchBeat8bText())
    expect(protocol.text.indexOf('### 8. Where has this lived')).toBeLessThan(
      protocol.text.indexOf('### 8b. The place'),
    )
    expect(protocol.text.indexOf('### 8b. The place')).toBeLessThan(
      protocol.text.indexOf('### 9. Describe it again'),
    )
    expect(protocol.text).not.toContain('DRAFT')
    expect(protocol.text).not.toContain('Draft by Claude')
    expect(buildAchSessionBlock()).toBe(getAchBeat8bText())
  })
})

describe('envelope import uses the same artwork schema check', () => {
  it('fails the whole paste before writing when an artwork field is invented', async () => {
    const payload = {
      find: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
    }
    const results = await applyEnvelopeImport(payload as never, { id: 1 } as never, {
      writes: [
        {
          collection: 'sessions',
          operation: 'set',
          sessionId: 'should-not-write',
          fields: {
            sessionType: 'artwork',
            status: 'completed',
            messages: [{ role: 'user', content: 'hi' }],
          },
        },
        {
          collection: 'artworks',
          slug: 'hallesches-tor-1894',
          operation: 'set',
          fields: { inventedAchAnswer: 'lost' },
        },
      ],
    })
    expect(results.every((row) => row.status === 'failed')).toBe(true)
    expect(payload.find).not.toHaveBeenCalled()
    expect(payload.update).not.toHaveBeenCalled()
    expect(payload.create).not.toHaveBeenCalled()
  })
})
