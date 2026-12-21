import { describe, expect, it } from 'vitest'
import sharp from 'sharp'

import { parsePhotoDatePrecision } from '@/lib/sourcePhotos/dates'
import {
  findSmallestContainingBoundaryId,
  neighbourIdsForCity,
} from '@/lib/sourcePhotos/geo'
import { dHashFromBytes, hammingDistance } from '@/lib/sourcePhotos/phash'
import { groupPoolPhotos } from '@/lib/sourcePhotos/pool'
import { computeSourcePhotoStatus } from '@/lib/sourcePhotos/status'

const city = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [13.0, 52.0],
      [14.0, 52.0],
      [14.0, 53.0],
      [13.0, 53.0],
      [13.0, 52.0],
    ],
  ],
}

const district = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [13.2, 52.3],
      [13.6, 52.3],
      [13.6, 52.7],
      [13.2, 52.7],
      [13.2, 52.3],
    ],
  ],
}

const neighbourhood = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [13.3, 52.4],
      [13.5, 52.4],
      [13.5, 52.6],
      [13.3, 52.6],
      [13.3, 52.4],
    ],
  ],
}

const neighbourPoly = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [13.5, 52.4],
      [13.7, 52.4],
      [13.7, 52.6],
      [13.5, 52.6],
      [13.5, 52.4],
    ],
  ],
}

const distantPoly = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [13.85, 52.75],
      [13.95, 52.75],
      [13.95, 52.85],
      [13.85, 52.85],
      [13.85, 52.75],
    ],
  ],
}

const distantPolyB = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [13.05, 52.05],
      [13.15, 52.05],
      [13.15, 52.15],
      [13.05, 52.15],
      [13.05, 52.05],
    ],
  ],
}

describe('computeSourcePhotoStatus', () => {
  it('prefers commissioned over a painted main link', () => {
    const result = computeSourcePhotoStatus({
      holdState: 'commissioned',
      linked: [{ id: 1, title: 'Brandenburger Tor 1899', role: 'main' }],
    })
    expect(result.status).toBe('commissioned')
  })

  it('treats an expired hold as no longer held', () => {
    const result = computeSourcePhotoStatus({
      holdState: 'held',
      holdUntil: '2020-01-01',
      linked: [],
      now: new Date('2026-12-21'),
    })
    expect(result.status).toBe('available')
  })

  it('keeps a future hold as held until that date', () => {
    const result = computeSourcePhotoStatus({
      holdState: 'held',
      holdUntil: '2027-01-01',
      linked: [{ id: 1, title: 'Work', role: 'main' }],
      now: new Date('2026-12-21'),
    })
    expect(result.status).toBe('held')
    expect(result.reason).toBe('held until 2027-01-01')
  })

  it('names the painting and year on a painted photo', () => {
    const result = computeSourcePhotoStatus({
      holdState: 'none',
      linked: [{ id: 4, title: 'Hallesches Tor', year: 1894, role: 'main' }],
    })
    expect(result).toEqual({
      status: 'painted',
      reason: 'painted — Hallesches Tor 1894',
    })
  })

  it('opens for repainting when a main painting is revisited', () => {
    const result = computeSourcePhotoStatus({
      holdState: 'none',
      linked: [
        {
          id: 9,
          title: 'Brandenburger Tor 1899',
          role: 'main',
          revisitedSubjectAvailable: true,
        },
      ],
    })
    expect(result.status).toBe('open-for-repainting')
    expect(result.reason).toBe('open for repainting — Brandenburger Tor 1899')
  })

  it('adds the year when the title does not already include it', () => {
    const result = computeSourcePhotoStatus({
      holdState: 'none',
      linked: [
        {
          id: 3,
          title: 'Hallesches Tor',
          year: 1894,
          role: 'main',
          revisitedSubjectAvailable: true,
        },
      ],
    })
    expect(result.reason).toBe('open for repainting — Hallesches Tor 1894')
  })
})

describe('parsePhotoDatePrecision', () => {
  it('reads circa, range, decade, and exact year', () => {
    expect(parsePhotoDatePrecision('c. 1860')).toEqual({
      dateFrom: 1860,
      dateTo: 1860,
      datePrecision: 'circa',
    })
    expect(parsePhotoDatePrecision('1895–1900')).toEqual({
      dateFrom: 1895,
      dateTo: 1900,
      datePrecision: 'range',
    })
    expect(parsePhotoDatePrecision('1860s')).toEqual({
      dateFrom: 1860,
      dateTo: 1869,
      datePrecision: 'decade',
    })
    expect(parsePhotoDatePrecision('1860')).toEqual({
      dateFrom: 1860,
      dateTo: 1860,
      datePrecision: 'exact-year',
    })
    expect(
      parsePhotoDatePrecision('circa 1860 date QS:P,+1860-00-00T00:00:00Z/9,P1480,Q5727902'),
    ).toEqual({
      dateFrom: 1860,
      dateTo: 1860,
      datePrecision: 'circa',
    })
    expect(parsePhotoDatePrecision('c. 1860 P1480 P585 QS:P,+1860-00-00T00:00:00Z/9')).toEqual({
      dateFrom: 1860,
      dateTo: 1860,
      datePrecision: 'circa',
    })
    expect(parsePhotoDatePrecision('P1480')).toEqual({
      dateFrom: null,
      dateTo: null,
      datePrecision: null,
    })
  })
})

describe('phash distance', () => {
  it('returns 0 for identical hashes and counts bit differences', () => {
    expect(hammingDistance('ffffffffffffffff', 'ffffffffffffffff')).toBe(0)
    expect(hammingDistance('0000000000000000', '0000000000000001')).toBe(1)
  })

  it('hashes two solid images to a stable hex string', async () => {
    const a = await sharp({
      create: { width: 32, height: 32, channels: 3, background: { r: 10, g: 10, b: 10 } },
    })
      .jpeg()
      .toBuffer()
    const hash = await dHashFromBytes(a)
    expect(hash).toMatch(/^[0-9a-f]{16}$/)
    expect(hammingDistance(hash, hash)).toBe(0)
  })
})

describe('nested point-in-polygon', () => {
  it('picks the neighbourhood inside district and city', () => {
    const id = findSmallestContainingBoundaryId(52.5, 13.4, [
      { id: 1, boundary: city, city: 'berlin', level: 'city' },
      { id: 2, boundary: district, city: 'berlin', level: 'district' },
      { id: 3, boundary: neighbourhood, city: 'berlin', level: 'neighbourhood' },
    ])
    expect(id).toBe(3)
  })
})

describe('neighbour computation', () => {
  it('marks polygons that share an edge as neighbours', () => {
    const map = neighbourIdsForCity(
      [
        { id: 1, city: 'berlin', level: 'neighbourhood', boundary: neighbourhood },
        { id: 2, city: 'berlin', level: 'neighbourhood', boundary: neighbourPoly },
        { id: 3, city: 'berlin', level: 'city', boundary: city },
      ],
      'berlin',
    )
    expect(map.get(1)).toContain(2)
    expect(map.get(2)).toContain(1)
    expect(map.get(1)).not.toContain(3)
    expect(map.get(3)).toEqual([])
  })

  it('pairs two touching polygons and ignores two distant ones', () => {
    const started = Date.now()
    const map = neighbourIdsForCity(
      [
        { id: 1, city: 'berlin', level: 'neighbourhood', boundary: neighbourhood },
        { id: 2, city: 'berlin', level: 'neighbourhood', boundary: neighbourPoly },
        { id: 3, city: 'berlin', level: 'neighbourhood', boundary: distantPoly },
        { id: 4, city: 'berlin', level: 'neighbourhood', boundary: distantPolyB },
        { id: 5, city: 'berlin', level: 'district', boundary: district },
      ],
      'berlin',
    )
    const elapsedMs = Date.now() - started
    console.log(`[neighbours] unit test run time ${elapsedMs}ms`)
    expect(map.get(1)).toEqual([2])
    expect(map.get(2)).toEqual([1])
    expect(map.get(3)).toEqual([])
    expect(map.get(4)).toEqual([])
    expect(map.get(5)).toEqual([])
  })
})

describe('pool ordering', () => {
  it('lists own neighbourhood, then neighbours, then the rest of the city', () => {
    const groups = groupPoolPhotos({
      originNeighbourhoodId: 1,
      originPoint: { lat: 52.5, lng: 13.4 },
      city: 'berlin',
      limit: 10,
      neighbourhoods: [
        {
          id: 1,
          slug: 'mitte',
          name: 'Mitte',
          city: 'berlin',
          centroidLat: 52.5,
          centroidLng: 13.4,
          neighbourIds: [2],
        },
        {
          id: 2,
          slug: 'tiergarten',
          name: 'Tiergarten',
          city: 'berlin',
          centroidLat: 52.51,
          centroidLng: 13.35,
          neighbourIds: [1],
        },
        {
          id: 3,
          slug: 'kreuzberg',
          name: 'Kreuzberg',
          city: 'berlin',
          centroidLat: 52.49,
          centroidLng: 13.4,
          neighbourIds: [],
        },
      ],
      photos: [
        {
          id: 30,
          title: 'Far',
          year: '1900',
          webImage: { url: null, w400: null, w800: null, w1200: null },
          fitsA4: true,
          fitsA3: false,
          status: 'available',
          depicts: [],
          neighbourhoodId: 3,
        },
        {
          id: 10,
          title: 'Own',
          year: '1860',
          webImage: { url: null, w400: null, w800: null, w1200: null },
          fitsA4: true,
          fitsA3: true,
          status: 'available',
          depicts: ['Schloss'],
          neighbourhoodId: 1,
        },
        {
          id: 20,
          title: 'Near',
          year: '1890',
          webImage: { url: null, w400: null, w800: null, w1200: null },
          fitsA4: false,
          fitsA3: false,
          status: 'open-for-repainting',
          depicts: [],
          neighbourhoodId: 2,
        },
      ],
    })
    expect(groups.map((group) => group.neighbourhood?.slug)).toEqual([
      'mitte',
      'tiergarten',
      'kreuzberg',
    ])
  })
})
