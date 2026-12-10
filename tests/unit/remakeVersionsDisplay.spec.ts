import { describe, expect, it } from 'vitest'

import { buildRemakeVersionDisplayItems } from '../../src/lib/artwork/remakeVersionsDisplay'
import type { Artwork, Media } from '../../src/payload-types'

function media(id: number, filename: string): Media {
  return {
    id,
    filename,
    url: `https://images.bernardbolter.com/${filename}`,
    width: 800,
    height: 600,
    createdAt: '',
    updatedAt: '',
  } as Media
}

describe('buildRemakeVersionDisplayItems', () => {
  it('orders by vN and marks max as current', () => {
    const artwork = {
      title: 'Powell Street . 1895',
      medium: 'acrylic-photo-transfer-on-canvas',
      yearCreated: 2018,
      measurementType: ['physical'],
      dimensionUnit: 'in',
      remakeVersions: [
        {
          localId: 'v3',
          image: media(300, 'powell-street-1895-v2.jpg'),
          yearCompleted: 2018,
          catalogueNumber: 'BB-ACH-2018-009',
        },
        {
          localId: 'v1',
          image: media(31, 'powell-street-1895.jpg'),
          yearCompleted: 2014,
          catalogueNumber: 'BB-ACH-2014-017',
        },
        {
          localId: 'v2',
          image: media(31, 'powell-street-1895.jpg'),
          yearCompleted: 2014,
          catalogueNumber: 'BB-ACH-2014-018',
        },
      ],
    } as Artwork

    const items = buildRemakeVersionDisplayItems(artwork)
    expect(items.map((row) => row.localId)).toEqual(['v1', 'v2', 'v3'])
    expect(items.filter((row) => row.isCurrent).map((row) => row.localId)).toEqual(['v3'])
    expect(items[0]?.yearLabel).toBe('2014')
    expect(items[2]?.catalogueNumber).toBe('BB-ACH-2018-009')
  })

  it('returns empty when remakeVersions absent', () => {
    expect(buildRemakeVersionDisplayItems({} as Artwork)).toEqual([])
  })
})
