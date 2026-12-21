import { describe, expect, it } from 'vitest'

import { largestOverlapParentId, neighbourIdsForCity } from '@/lib/sourcePhotos/geo'
import { prepareDutchCity } from '@/lib/sourcePhotos/neighbourhoodImport'
import {
  displayBearing,
  resolveAssignedNeighbourhood,
  slugUniqueInCity,
} from '@/lib/sourcePhotos/neighbourhoodAssign'

const west = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
      [0, 0],
    ],
  ],
}

const east = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [2, 0],
      [4, 0],
      [4, 2],
      [2, 2],
      [2, 0],
    ],
  ],
}

const childMostlyWest = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [0.2, 0.2],
      [2.4, 0.2],
      [2.4, 1.8],
      [0.2, 1.8],
      [0.2, 0.2],
    ],
  ],
}

describe('per-city slug uniqueness', () => {
  it('allows the same slug in two cities and rejects a repeat in one city', () => {
    const existing = [
      { id: 1, slug: 'centrum', cityId: 10 },
      { id: 2, slug: 'centrum', cityId: 20 },
    ]
    expect(slugUniqueInCity('centrum', 30, existing)).toBe(true)
    expect(slugUniqueInCity('centrum', 10, existing)).toBe(false)
    expect(slugUniqueInCity('centrum', 10, existing, 1)).toBe(true)
  })
})

describe('largest-overlap parent', () => {
  it('assigns the parent that contains more of the child', () => {
    const parentId = largestOverlapParentId(childMostlyWest, [
      { id: 1, boundary: west },
      { id: 2, boundary: east },
    ])
    expect(parentId).toBe(1)
  })
})

describe('neighbour computation per city', () => {
  it('does not pair touching polygons from different cities', () => {
    const map = neighbourIdsForCity(
      [
        { id: 1, city: 10, level: 'neighbourhood', boundary: west },
        { id: 2, city: 10, level: 'neighbourhood', boundary: east },
        { id: 3, city: 20, level: 'neighbourhood', boundary: east },
      ],
      10,
    )
    expect(map.get(1)).toEqual([2])
    expect(map.get(2)).toEqual([1])
    expect(map.has(3)).toBe(false)
  })
})

describe('auto vs override neighbourhood', () => {
  it('keeps an override until it is cleared', () => {
    expect(
      resolveAssignedNeighbourhood({ override: true, overrideId: 9, autoId: 3 }),
    ).toEqual({ neighbourhoodId: 9, source: 'override' })
    expect(
      resolveAssignedNeighbourhood({ override: false, overrideId: 9, autoId: 3 }),
    ).toEqual({ neighbourhoodId: 3, source: 'auto' })
  })
})

describe('hidden water-only wijken', () => {
  it('marks CBS Groot water as hidden', () => {
    const plan = prepareDutchCity({
      citySlug: 'amsterdam',
      cityName: 'Amsterdam',
      gemeenteCode: 'GM0363',
      centreLat: 52.37,
      centreLng: 4.9,
      gemeenten: [
        {
          properties: { gemeentecode: 'GM0363', water: 'NEE' },
          geometry: west,
        },
      ],
      wijken: [
        {
          properties: { gemeentecode: 'GM0363', wijknaam: 'Jordaan', wijkcode: 'WK0363AB', water: 'NEE' },
          geometry: west,
        },
        {
          properties: { gemeentecode: 'GM0363', wijknaam: 'Groot water', wijkcode: 'WK036399', water: 'JA' },
          geometry: east,
        },
      ],
    })
    expect(plan.places.find((place) => place.name === 'Jordaan')?.hidden).toBe(false)
    expect(plan.places.find((place) => place.name === 'Groot water')?.hidden).toBe(true)
  })
})

describe('bearing display', () => {
  it('shows the stored bearing while locked', () => {
    expect(displayBearing({ stored: 165, locked: true, computed: 107 })).toBe(165)
    expect(displayBearing({ stored: 148, locked: true, computed: 94 })).toBe(148)
    expect(displayBearing({ stored: 165, locked: false, computed: 107 })).toBe(107)
  })
})
