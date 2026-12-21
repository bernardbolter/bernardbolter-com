import { describe, expect, it } from 'vitest'

import { parseApproximateDateYear } from '@/hooks/artworkAch'
import { sourcePhotosBeforeChange } from '@/hooks/sourcePhotosBeforeChange'
import { buildSourcePhotoCredit } from '@/lib/sourcePhotos/credit'
import {
  fitsFromDimensions,
  originalRelationChanged,
  resolveFitsFlags,
} from '@/lib/sourcePhotos/fits'
import {
  bearingDegrees,
  findContainingBoundaryId,
  pointInBoundary,
  validateGeoJsonBoundary,
} from '@/lib/sourcePhotos/geo'

const mission = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [-122.43, 37.75],
      [-122.41, 37.75],
      [-122.41, 37.77],
      [-122.43, 37.77],
      [-122.43, 37.75],
    ],
  ],
}

describe('bearingDegrees', () => {
  it('returns ~0 for a point due north', () => {
    expect(bearingDegrees(37.77, -122.42, 37.78, -122.42)).toBeCloseTo(0, 0)
  })

  it('returns ~90 for a point due east', () => {
    expect(bearingDegrees(37.77, -122.42, 37.77, -122.41)).toBeCloseTo(90, 0)
  })

  it('normalises into [0, 360)', () => {
    const west = bearingDegrees(37.77, -122.42, 37.77, -122.43)
    expect(west).toBeGreaterThanOrEqual(0)
    expect(west).toBeLessThan(360)
    expect(west).toBeCloseTo(270, 0)
  })
})

describe('fits A4/A3 thresholds', () => {
  it('uses long-side thresholds 1500 and 2120', () => {
    expect(fitsFromDimensions(1499, 800)).toEqual({ fitsA4: false, fitsA3: false })
    expect(fitsFromDimensions(1500, 800)).toEqual({ fitsA4: true, fitsA3: false })
    expect(fitsFromDimensions(2119, 1000)).toEqual({ fitsA4: true, fitsA3: false })
    expect(fitsFromDimensions(2120, 1000)).toEqual({ fitsA4: true, fitsA3: true })
    expect(fitsFromDimensions(800, 2120)).toEqual({ fitsA4: true, fitsA3: true })
  })

  it('does not overwrite a manual value unless the original changed', () => {
    const computed = { fitsA4: true, fitsA3: true }
    expect(
      resolveFitsFlags({
        originalChanged: false,
        computed,
        incomingA4: false,
        incomingA3: false,
        previousA4: true,
        previousA3: true,
      }),
    ).toEqual({ fitsA4: false, fitsA3: false })

    expect(
      resolveFitsFlags({
        originalChanged: true,
        computed,
        incomingA4: false,
        incomingA3: false,
        previousA4: false,
        previousA3: false,
      }),
    ).toEqual({ fitsA4: true, fitsA3: true })
  })

  it('detects an original relation change', () => {
    expect(originalRelationChanged(1, 1)).toBe(false)
    expect(originalRelationChanged(1, 2)).toBe(true)
    expect(originalRelationChanged({ id: 4 }, 4)).toBe(false)
  })
})

describe('approximateDate parsing reuse', () => {
  it('reuses parseApproximateDateYear from artworkAch', async () => {
    expect(parseApproximateDateYear('c. 1861')).toBe(1861)
    const data: Record<string, unknown> = { approximateDate: '1895–1900' }
    await sourcePhotosBeforeChange({
      data,
      operation: 'create',
      originalDoc: undefined,
      req: { payload: null },
      collection: {} as never,
      context: {},
    } as never)
    expect(data.approximateDateYear).toBe(1895)
  })

  it('drops crops so the unused field is not written', async () => {
    const data: Record<string, unknown> = {
      approximateDate: 'c. 1860',
      crops: [{ aspect: '1:1', x: 0, y: 0, w: 1, h: 1 }],
    }
    await sourcePhotosBeforeChange({
      data,
      operation: 'update',
      originalDoc: undefined,
      req: { payload: null },
      collection: {} as never,
      context: {},
    } as never)
    expect(data.crops).toBeUndefined()
  })

  it('assembles credit through the ACH sourceCredit helper', () => {
    expect(
      buildSourcePhotoCredit({
        creator: 'Carleton Watkins',
        title: 'Golden Gate',
        approximateDate: 'c. 1868',
        institution: 'Bancroft Library',
        licence: 'public-domain',
      }),
    ).toBe('Carleton Watkins, Golden Gate, c. 1868. Bancroft Library. public-domain.')
  })
})

describe('point-in-polygon assignment', () => {
  it('accepts a closed GeoJSON polygon and rejects a bad shape', () => {
    expect(validateGeoJsonBoundary(mission)).toBe(true)
    expect(validateGeoJsonBoundary({ type: 'Point', coordinates: [0, 0] })).not.toBe(true)
  })

  it('places a point inside the Mission polygon and rejects one outside', () => {
    expect(pointInBoundary(37.76, -122.42, mission)).toBe(true)
    expect(pointInBoundary(37.8, -122.42, mission)).toBe(false)
  })

  it('returns the matching neighbourhood id, preferring the photo city', () => {
    const id = findContainingBoundaryId(
      37.76,
      -122.42,
      [
        { id: 1, city: 'berlin', boundary: mission },
        { id: 2, city: 'san-francisco', boundary: mission },
      ],
      'san-francisco',
    )
    expect(id).toBe(2)
  })
})
