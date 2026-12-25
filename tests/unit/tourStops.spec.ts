import { describe, expect, it } from 'vitest'

import {
  duplicateStopArtworkIds,
  missingStopLabels,
  missingStopParts,
} from '@/lib/tours/stops'

describe('tour stops', () => {
  it('refuses the same painting twice', () => {
    expect(
      duplicateStopArtworkIds([
        { artwork: 12 },
        { artwork: { id: 15 } },
        { artwork: 12 },
      ]),
    ).toEqual([12])
  })

  it('treats a painting pin as enough when the photograph is missing', () => {
    const missing = missingStopParts({
      paintingLat: 52.5,
      paintingLng: 13.4,
      photoId: null,
      tourStopCopy: 'Stand here.',
      dateCount: 3,
    })
    expect(missing.pin).toBe(false)
    expect(missing.photograph).toBe(true)
    expect(missingStopLabels(missing)).toEqual(['linked photograph', 'photograph year'])
  })

  it('reports every missing piece', () => {
    expect(missingStopLabels(missingStopParts({}))).toEqual([
      'pin',
      'linked photograph',
      'photograph year',
      'tour text',
      'dates',
    ])
  })
})
