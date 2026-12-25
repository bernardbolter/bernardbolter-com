import { describe, expect, it } from 'vitest'

import { photoCanBePainted } from '@/lib/mapFeeds/canBePainted'
import { photoImageSizes } from '@/lib/mapFeeds/images'
import { parseFeedLocale } from '@/lib/mapFeeds/locale'
import { ARTWORK_FEED_SELECT, MAP_SERIES, PHOTO_FEED_SELECT } from '@/lib/mapFeeds/load'
import {
  neighbourhoodForPainting,
  paintingPlace,
  publicNeighbourhoodRef,
  type PlaceNeighbourhood,
} from '@/lib/mapFeeds/place'
import { duplicateStopArtworkIds } from '@/lib/tours/stops'

const kreuzberg: PlaceNeighbourhood = {
  id: 1,
  slug: 'kreuzberg',
  name: 'Kreuzberg',
  citySlug: 'berlin',
  cityName: 'Berlin',
  cityId: 10,
  level: 'neighbourhood',
  hidden: false,
  published: true,
  boundary: {
    type: 'Polygon',
    coordinates: [
      [
        [13.38, 52.48],
        [13.45, 52.48],
        [13.45, 52.51],
        [13.38, 52.51],
        [13.38, 52.48],
      ],
    ],
  },
}

describe('map feeds', () => {
  it('uses the photograph pin before the painting pin', () => {
    expect(
      paintingPlace(
        { id: 19, objectLat: 52.516, objectLng: 13.378 },
        { lat: 52.5, lng: 13.4 },
      ),
    ).toEqual({ lat: 52.516, lng: 13.378 })
  })

  it('uses the painting pin when there is no photograph', () => {
    expect(paintingPlace(null, { lat: 52.499, lng: 13.418 })).toEqual({
      lat: 52.499,
      lng: 13.418,
    })
  })

  it('has no place when neither pin exists', () => {
    expect(paintingPlace(null, { lat: null, lng: null })).toBeNull()
    expect(paintingPlace({ id: 1, objectLat: null, objectLng: null }, {})).toBeNull()
  })

  it('takes the neighbourhood from the photograph, otherwise from the painting point', () => {
    expect(
      neighbourhoodForPainting({
        photo: { id: 19, neighbourhood: 1 },
        painting: { lat: 0, lng: 0 },
        neighbourhoods: [kreuzberg],
      })?.slug,
    ).toBe('kreuzberg')

    expect(
      neighbourhoodForPainting({
        photo: null,
        painting: { lat: 52.499, lng: 13.418 },
        neighbourhoods: [kreuzberg],
      })?.slug,
    ).toBe('kreuzberg')
  })

  it('does not send an unpublished neighbourhood on a painting', () => {
    expect(publicNeighbourhoodRef({ ...kreuzberg, published: false })).toBeNull()
  })

  it('uses the pool rule for canBePainted', () => {
    expect(
      photoCanBePainted({
        published: true,
        use: 'paintable',
        status: 'available',
        sourceType: 'commons',
      }),
    ).toBe(true)
    expect(
      photoCanBePainted({
        published: true,
        use: 'paintable',
        status: 'available',
        sourceType: 'client',
      }),
    ).toBe(false)
    expect(
      photoCanBePainted({
        published: false,
        use: 'paintable',
        status: 'available',
        sourceType: 'own',
      }),
    ).toBe(false)
  })

  it('still refuses a duplicate tour stop', () => {
    expect(duplicateStopArtworkIds([{ artwork: 1 }, { artwork: 1 }])).toEqual([1])
  })

  it('falls back to English unless locale=de', () => {
    expect(parseFeedLocale(new URL('https://example.test/api/map/paintings'))).toBe('en')
    expect(parseFeedLocale(new URL('https://example.test/api/map/paintings?locale=fr'))).toBe('en')
    expect(parseFeedLocale(new URL('https://example.test/api/map/paintings?locale=de'))).toBe('de')
  })

  it('includes the three map series, including the gates', () => {
    expect(MAP_SERIES).toEqual([
      'a-colorful-history',
      'gates-of-perception',
      'mediums-of-perception',
    ])
  })

  it('selects painting city and country, and photograph fit flags', () => {
    expect(ARTWORK_FEED_SELECT.city).toBe(true)
    expect(ARTWORK_FEED_SELECT.country).toBe(true)
    expect(PHOTO_FEED_SELECT.fitsA4).toBe(true)
    expect(PHOTO_FEED_SELECT.fitsA3).toBe(true)
  })

  it('builds 400, 800 and 1200 pixel photograph images', () => {
    expect(
      photoImageSizes({
        id: 19,
        webImage: { url: 'https://images.bernardbolter.com/source-photo-19-web.jpg' },
      }),
    ).toEqual({
      image: 'https://images.bernardbolter.com/source-photo-19-web-400w.jpg',
      image800: 'https://images.bernardbolter.com/source-photo-19-web-800w.jpg',
      image1200: 'https://images.bernardbolter.com/source-photo-19-web-1200w.jpg',
    })
  })
})
