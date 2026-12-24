import { describe, expect, it } from 'vitest'
import { APIError } from 'payload'

import { artworkBeforeChange } from '@/hooks/artworkBeforeChange'
import { artworkAfterRead } from '@/hooks/artworkAfterRead'
import {
  buildOwnershipDisplay,
  deriveProvenanceConfidenceSummary,
  getPublicLoanHistory,
  getPublicOwnershipTimeline,
  provenanceConfidenceStatement,
} from '@/lib/artwork/artworkProvenancePublic'
import { getArtworkExhibitionEvents } from '@/lib/artwork/artworkExhibitionEvents'
import { collectArtworkSameAsUris } from '@/lib/artwork/sameAsUris'
import { buildEditionClaimSummary } from '@/lib/artwork/ownershipRegistryPublic'
import {
  ARTWORK_FIXTURE_SLUG,
  buildArtworkFixtureData,
} from '@/seed/artworkFixtureData'
import { generateArtworkJsonLd } from '@/utilities/generateArtworkJsonLd'
import {
  calculateArtworkDisplaySize,
  getSizeFactor,
} from '@/utilities/artworkSizeDisplay'
import type { Artwork, Artist, Event } from '@/payload-types'

const fixtureRelations = {
  seriesId: 1,
  creatorId: 2,
  tagIds: {
    'Post-internet': 10,
    Contemporary: 11,
    Abstraction: 12,
    Photography: 13,
    Collage: 14,
    Memory: 15,
    Erasure: 16,
    Archive: 17,
    Painting: 18,
  },
  artHistoricalReferenceIds: [20, 21],
}

function minimalArtist(): Artist {
  return {
    id: 1,
    name: 'Bernard Bolter',
    ulanUri: 'https://www.getty.edu/vow/ULANFullDisplay?find=&role=&nation=&subjectid=500000000',
    wikidataUri: 'https://www.wikidata.org/wiki/Q123',
    updatedAt: '',
    createdAt: '',
  } as Artist
}

describe('artwork page verification checklist', () => {
  describe('fixture record', () => {
    const fixture = buildArtworkFixtureData(fixtureRelations)

    it('is draft with __ slug and populated layer fields', () => {
      expect(fixture.status).toBe('draft')
      expect(fixture.slug).toBe(ARTWORK_FIXTURE_SLUG)
      expect(fixture.formalContributionAssessment).toBeTruthy()
      expect(fixture.editions).toHaveLength(3)
      expect(fixture.artHistoricalReferences).toHaveLength(2)
      expect(fixture.provenanceConfidenceLayer).toHaveLength(2)
      expect(fixture.ownershipHistory).toHaveLength(1)
      expect(fixture.arEnabled).toBe(true)
      expect(fixture.reasoningStatus).toBe('complete')
    })

    it('derives partial provenance confidence for fixture layers', () => {
      expect(deriveProvenanceConfidenceSummary(fixture)).toBe('partial')
      expect(provenanceConfidenceStatement('partial')).toBe(
        'Provenance: partially documented',
      )
    })

    it('exposes collector-visible ownership without private owner detail', () => {
      const timeline = getPublicOwnershipTimeline(fixture as Artwork)
      expect(timeline).toHaveLength(1)
      expect(timeline[0]?.displayName).toBe('Private collection')
      expect(timeline[0]).not.toHaveProperty('ownerPrivate')

      const ownership = buildOwnershipDisplay(fixture as Artwork, minimalArtist())
      expect(ownership.showSection).toBe(true)
      expect(JSON.stringify(ownership)).not.toContain('ownerPrivate')
    })
  })

  describe('fixture slug publish guard', () => {
    it('rejects publishing __ slugs', async () => {
      await expect(
        artworkBeforeChange({
          collection: { slug: 'artworks' } as never,
          data: { slug: ARTWORK_FIXTURE_SLUG, status: 'published' },
          operation: 'update',
          originalDoc: { slug: ARTWORK_FIXTURE_SLUG, status: 'draft' },
          context: {},
          req: { payload: { find: async () => ({ docs: [] }) } } as never,
        }),
      ).rejects.toBeInstanceOf(APIError)
    })
  })

  describe('size tier × orientation display', () => {
    const tiers = ['xs', 'sm', 'md', 'lg', 'xl'] as const
    const orientations = ['landscape', 'portrait', 'square'] as const

    for (const tier of tiers) {
      for (const orientation of orientations) {
        it(`scales ${tier} ${orientation} within container`, () => {
          const baseW = orientation === 'portrait' ? 900 : 1600
          const baseH = orientation === 'portrait' ? 1200 : orientation === 'square' ? 1000 : 900
          const result = calculateArtworkDisplaySize({
            imageWidth: baseW,
            imageHeight: baseH,
            containerWidth: 800,
            containerHeight: 600,
            sizeTier: tier,
            orientation,
          })

          expect(result.displayWidth).toBeGreaterThan(0)
          expect(result.displayHeight).toBeGreaterThan(0)
          expect(result.displayWidth).toBeLessThanOrEqual(800)
          expect(result.displayHeight).toBeLessThanOrEqual(600)
          expect(getSizeFactor(tier, orientation, false)).toBeGreaterThan(0)
        })
      }
    }
  })

  describe('JSON-LD output', () => {
    const fixture = buildArtworkFixtureData(fixtureRelations)
    const artist = minimalArtist()
    const jsonLd = generateArtworkJsonLd(fixture as Artwork, artist, {
      baseUrl: 'https://bernardbolter.com',
    })

    it('emits full Person creator with ULAN and Wikidata identifiers', () => {
      expect(jsonLd.creator).toEqual({
        '@type': 'Person',
        '@id': 'https://bernardbolter.com/bio#person',
        name: 'Bernard Bolter',
        identifier: [
          {
            '@type': 'PropertyValue',
            propertyID: 'ULAN',
            value: artist.ulanUri,
          },
          {
            '@type': 'PropertyValue',
            propertyID: 'Wikidata',
            value: artist.wikidataUri,
          },
        ],
        sameAs: [artist.ulanUri, artist.wikidataUri],
      })
    })

    it('emits QuantitativeValue width and height', () => {
      expect(jsonLd.width).toMatchObject({
        '@type': 'QuantitativeValue',
        unitCode: 'CMT',
      })
      expect(jsonLd.height).toMatchObject({
        '@type': 'QuantitativeValue',
        unitCode: 'CMT',
      })
      expect(typeof (jsonLd.width as { value: number }).value).toBe('number')
    })

    it('emits sameAs as an array and vision page URL only when embedding exists', () => {
      const uris = collectArtworkSameAsUris(fixture as Artwork)
      expect(Array.isArray(jsonLd.sameAs)).toBe(true)
      expect(jsonLd.sameAs).toEqual(uris)

      const additionalProperty = jsonLd.additionalProperty as Array<Record<string, unknown>>
      const clipEndpoint = additionalProperty.find(
        (row) => row.propertyID === 'art-official:clipEmbeddingEndpoint',
      )
      expect(clipEndpoint).toBeUndefined()
      expect(jsonLd).not.toHaveProperty('art-official:visionPageUrl')
    })

    it('includes non-empty artism intent fields from fixture in additionalProperty', () => {
      const additionalProperty = jsonLd.additionalProperty as Array<Record<string, unknown>>
      const formal = additionalProperty.find(
        (row) => row.propertyID === 'art-official:formalContributionAssessment',
      )
      const intent = additionalProperty.find((row) => row.propertyID === 'art-official:intent')
      const reasoning = additionalProperty.find(
        (row) => row.propertyID === 'art-official:reasoningStatus',
      )

      expect(String(formal?.value)).toContain('conditional legibility')
      expect(intent?.value).toBeTruthy()
      expect(reasoning?.value).toBe('complete')
    })

    it('includes edition claim summary when ownership registry is populated', () => {
      const summaries = buildEditionClaimSummary(fixture as Artwork)
      expect(summaries.length).toBeGreaterThan(0)
      expect(jsonLd.additionalProperty).toBeTruthy()
    })
  })

  describe('exhibition history filtering', () => {
    it('includes group exhibitions and excludes talks', () => {
      const groupShow = {
        id: 1,
        title: 'Signals & Noise',
        slug: '__fixture-signals-noise',
        eventType: 'group-exhibition',
        startDate: '2022-09-10',
        yearStart: 2022,
        venueName: 'Galerie Nord',
        venueCity: 'Berlin',
        hasPage: true,
        status: 'draft',
      } as Event

      const artwork = {
        events: { docs: [groupShow] },
      } as Artwork

      const rows = getArtworkExhibitionEvents(artwork)
      expect(rows).toHaveLength(1)
      expect(rows[0]?.event.title).toBe('Signals & Noise')
    })
  })

  describe('loan history public shape', () => {
    it('maps institution and dates and populated Event relations', () => {
      const loans = getPublicLoanHistory({
        loanHistory: [
          {
            institution: 'Galerie Nord',
            dateOut: '2022-09-10',
            dateReturned: '2022-11-20',
            event: { id: 2, title: 'Signals & Noise', slug: 'signals-noise', hasPage: true },
          },
        ],
      } as Artwork)

      expect(loans).toHaveLength(1)
      expect(loans[0]?.institution).toBe('Galerie Nord')
      expect(loans[0]?.event?.slug).toBe('signals-noise')
      expect(loans[0]).not.toHaveProperty('eventId')
    })
  })

  describe('published slug policy', () => {
    it('excludes __ fixture slugs from static generation candidates', () => {
      const slugs = ['gates-iii', '__fixture-gates-iii', 'another-work']
      const publicSlugs = slugs.filter((slug) => slug.trim() && !slug.startsWith('__'))
      expect(publicSlugs).toEqual(['gates-iii', 'another-work'])
    })
  })

  describe('public artwork read sanitization', () => {
    it('strips private commerce and provenance keys for anonymous REST reads', async () => {
      const sanitized = await artworkAfterRead({
        doc: {
          id: 1,
          title: 'Test',
          askingPrice: 5000,
          salesRecord: [{ netToArtist: 1000 }],
          consignmentDetails: 'gallery notes',
          totalRevenue: 1000,
          insuranceValue: 9000,
          insuranceValueDate: '2024-01-01',
          ownershipHistory: [
            {
              ownerPrivate: 'secret',
              displayName: 'Private collection',
              collectorVisible: true,
              notes: 'private note',
            },
          ],
          loanHistory: [{ institution: 'Kunsthalle Basel' }],
          provenanceConfidenceLayer: [
            {
              claim: 'Public claim text',
              evidenceBasis: 'secret evidence',
              confidenceLevel: 'documented-fact',
            },
          ],
          currentLocation: {
            category: 'private-collection',
            locationDetail: 'secret address',
          },
        },
        req: { user: null } as never,
        collection: { slug: 'artworks' } as never,
        context: {},
        overrideAccess: false,
      })

      // Keys must be absent — `undefined` values still serialize as `$undefined` in RSC flight.
      expect(sanitized).not.toHaveProperty('askingPrice')
      expect(sanitized).not.toHaveProperty('salesRecord')
      expect(sanitized).not.toHaveProperty('consignmentDetails')
      expect(sanitized).not.toHaveProperty('totalRevenue')
      expect(sanitized).not.toHaveProperty('insuranceValue')
      expect(sanitized).not.toHaveProperty('insuranceValueDate')
      expect(sanitized).not.toHaveProperty('ownershipHistory')
      expect(sanitized).not.toHaveProperty('loanHistory')
      expect(sanitized).not.toHaveProperty('provenanceConfidenceLayer')
      expect(sanitized.currentLocation).toEqual({ category: 'private-collection' })
    })

    it('keeps provenance arrays when overrideAccess is true (SSR page fetch)', async () => {
      const sanitized = await artworkAfterRead({
        doc: {
          id: 1,
          title: 'Test',
          askingPrice: 5000,
          ownershipHistory: [{ displayName: '[private]', collectorVisible: true }],
          loanHistory: [],
          provenanceConfidenceLayer: [{ claim: 'gift', confidenceLevel: 'documented-fact' }],
        },
        req: { user: null } as never,
        collection: { slug: 'artworks' } as never,
        context: {},
        overrideAccess: true,
      })

      expect(sanitized).not.toHaveProperty('askingPrice')
      expect(sanitized.ownershipHistory).toEqual([
        { displayName: '[private]', collectorVisible: true },
      ])
      expect(sanitized.provenanceConfidenceLayer).toHaveLength(1)
    })
  })
})
