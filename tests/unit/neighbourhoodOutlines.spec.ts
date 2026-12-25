import { describe, expect, it } from 'vitest'

import { outlineByteSize, simplifySharedOutlines } from '@/lib/sourcePhotos/outline'

const left = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [0, 0],
      [1, 0],
      [1, 0.2],
      [1, 0.4],
      [1, 0.6],
      [1, 0.8],
      [1, 1],
      [0, 1],
      [0, 0],
    ],
  ],
}

const right = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [1, 0],
      [2, 0],
      [2, 1],
      [1, 1],
      [1, 0.8],
      [1, 0.6],
      [1, 0.4],
      [1, 0.2],
      [1, 0],
    ],
  ],
}

describe('simplifySharedOutlines', () => {
  it('keeps the shared border identical on both sides', () => {
    const outlines = simplifySharedOutlines(
      [
        { id: 1, boundary: left },
        { id: 2, boundary: right },
      ],
      0.05,
    )
    const leftRing = (outlines.get(1) as typeof left).coordinates[0]
    const rightRing = (outlines.get(2) as typeof right).coordinates[0]
    const leftShared = [...new Set(leftRing.filter((point) => point[0] === 1).map((point) => point.join(',')))]
    const rightShared = [...new Set(rightRing.filter((point) => point[0] === 1).map((point) => point.join(',')))]
    expect(leftShared.sort()).toEqual(rightShared.sort())
    expect(leftShared.length).toBeGreaterThan(1)
  })

  it('reports outline size in bytes', () => {
    expect(outlineByteSize([left, right])).toBeGreaterThan(0)
  })
})
