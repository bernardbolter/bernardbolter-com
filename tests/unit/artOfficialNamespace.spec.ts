import { describe, expect, it } from 'vitest'

import {
  ART_OFFICIAL_ALL_TERMS,
  artOfficialTermNames,
  buildArtOfficialNsDocument,
} from '@/lib/artOfficial/namespace/terms'
import { buildTierMap } from '@/lib/corpus/tierMap'
import { buildArtworkJsonLd } from '@/utilities/buildArtworkJsonLd'
import { buildLlmsTxt } from '@/lib/seo/llmsTxt'
import type { Artist, Artwork } from '@/payload-types'

function collectArtOfficialTerms(value: unknown, found: Set<string>) {
  if (Array.isArray(value)) {
    for (const entry of value) collectArtOfficialTerms(entry, found)
    return
  }
  if (!value || typeof value !== 'object') return
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (key.startsWith('art-official:')) found.add(key.slice('art-official:'.length))
    if (key === '@type') {
      const types = Array.isArray(nested) ? nested : [nested]
      for (const type of types) {
        if (typeof type === 'string' && type.startsWith('art-official:')) {
          found.add(type.slice('art-official:'.length))
        }
      }
    }
    if (key === 'propertyID' && typeof nested === 'string' && nested.startsWith('art-official:')) {
      found.add(nested.slice('art-official:'.length))
    }
    collectArtOfficialTerms(nested, found)
  }
}

describe('art-official namespace catalog', () => {
  it('defines every term emitted by a sample artwork + tierMap document', () => {
    const defined = new Set(artOfficialTermNames())
    const artwork = {
      id: 1,
      title: 'Deutsche Stadt',
      slug: 'deutsche-stadt',
      yearCreated: 2020,
      status: 'published',
      medium: 'photo-collage',
      intent: 'Intent text',
      makingNote: 'Making',
      formalContributionAssessment: 'Contribution',
      reasoningStatus: 'complete',
      catalogueNumber: 'BB-1',
      sizeTier: 'xl',
      orientation: 'portrait',
      visionAnalyses: [
        { id: '1', text: 'A reading.', model: 'claude-fable-5', date: '2026-07-10' },
      ],
      embeddings: [
        {
          model: 'clip-vit-large-patch14',
          dimensions: 768,
          pgVectorColumn: 'clip_embedding',
          specUrl: 'https://example.com',
          shortDescription: 'CLIP',
          generatedDate: '2026-06-18',
        },
      ],
      updatedAt: '2024-01-01T00:00:00.000Z',
      createdAt: '2024-01-01T00:00:00.000Z',
    } as Artwork

    const artist = {
      id: 1,
      name: 'Bernard Bolter',
      wikidataUri: 'https://www.wikidata.org/entity/Q140782973',
      socialChannels: { instagram: 'https://www.instagram.com/bernardbolter/' },
      statementThroughlines: [
        {
          text: 'A throughline claim.',
          slug: 'throughline-a',
          visibility: 'public',
          linkedArtworkSlugs: [1],
        },
      ],
      bioTimelineEntries: [],
    } as Artist

    const doc = buildArtworkJsonLd(artwork, artist, {
      baseUrl: 'https://bernardbolter.com',
      includeTraversalLinks: true,
      primarySession: {
        sessionId: 'deutsche-stadt-2026-06-02',
        date: '2026-06-02T12:00:00.000Z',
      },
    })
    doc['art-official:tierMap'] = buildTierMap('https://bernardbolter.com')

    const emitted = new Set<string>()
    collectArtOfficialTerms(doc, emitted)
    collectArtOfficialTerms(buildArtOfficialNsDocument(), emitted)

    const missing = [...emitted].filter((name) => !defined.has(name)).sort()
    expect(missing).toEqual([])
    expect(ART_OFFICIAL_ALL_TERMS.length).toBeGreaterThan(30)
  })

  it('builds a JSON-LD context document with @graph entries', () => {
    const doc = buildArtOfficialNsDocument()
    expect(doc['@context']).toMatchObject({ 'art-official': 'https://art-official.org/ns/' })
    expect(Array.isArray(doc['@graph'])).toBe(true)
    expect((doc['@graph'] as unknown[]).length).toBe(ART_OFFICIAL_ALL_TERMS.length)
  })
})

describe('llms.txt generator', () => {
  it('leads with HTML corpus/work/throughline and omits retired destinations as links', () => {
    const text = buildLlmsTxt('https://bernardbolter.com')
    expect(text).toContain('## How this archive is shaped')
    expect(text).toContain('**Corpus**')
    expect(text).toContain('**Work**')
    expect(text).toContain('**Throughline**')
    expect(text).toContain('## Primary path — HTML')
    expect(text).toContain('https://bernardbolter.com/corpus')
    expect(text).toContain('https://bernardbolter.com/{slug}')
    expect(text).toContain('https://bernardbolter.com/statement/throughlines/{slug}')
    expect(text).toContain('## JSON export')
    expect(text).not.toMatch(/\]\(https:\/\/bernardbolter\.com\/\{slug\}\/record\)/)
    expect(text).not.toMatch(/\]\(https:\/\/bernardbolter\.com\/\{slug\}\/sessions\)/)
    expect(text).toContain('Do not construct `/{slug}/record` or `/{slug}/sessions`')
    expect(text).toContain('[private]')
    expect(text).toContain('Tier 5 allowlist')
    expect(text).toContain('agentDraftDescriptionLong')
  })
})
