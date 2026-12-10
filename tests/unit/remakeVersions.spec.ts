import { describe, expect, it } from 'vitest'

import {
  parseRemakeLocalId,
  resolveCurrentRemakeImageId,
  resolveCurrentRemakeVersion,
} from '@/lib/artwork/remakeVersions'

describe('remakeVersions helpers', () => {
  it('parses localId vN', () => {
    expect(parseRemakeLocalId('v1')).toBe(1)
    expect(parseRemakeLocalId('v12')).toBe(12)
    expect(parseRemakeLocalId(' v2 ')).toBe(2)
    expect(parseRemakeLocalId('v0')).toBeNull()
    expect(parseRemakeLocalId('2')).toBeNull()
    expect(parseRemakeLocalId('version-1')).toBeNull()
  })

  it('picks max vN as current', () => {
    const versions = [
      { localId: 'v1', image: 10 },
      { localId: 'v3', image: 30 },
      { localId: 'v2', image: 20 },
    ]
    expect(resolveCurrentRemakeVersion(versions)?.localId).toBe('v3')
    expect(resolveCurrentRemakeImageId(versions)).toBe(30)
  })

  it('reads media id from populated upload objects', () => {
    expect(
      resolveCurrentRemakeImageId([{ localId: 'v1', image: { id: 99 } }]),
    ).toBe(99)
  })

  it('returns null when versions empty or invalid', () => {
    expect(resolveCurrentRemakeVersion([])).toBeNull()
    expect(resolveCurrentRemakeImageId([{ localId: 'nope', image: 1 }])).toBeNull()
  })
})
