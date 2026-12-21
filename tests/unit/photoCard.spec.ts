import { describe, expect, it } from 'vitest'

import { parseSourcePhotoCard } from '@/lib/sourcePhotos/photoCard'

describe('parseSourcePhotoCard', () => {
  it('reads a valid source-photo/v1 card and keeps label and confidence off the stored fields', () => {
    const parsed = parseSourcePhotoCard({
      card: 'source-photo/v1',
      label: 'Unter den Linden, c. 1860',
      confidence: 'estimate',
      approximateDate: 'c. 1860',
      approximateDateYear: 1860,
      imageCaptureType: 'wet-plate-collodion',
      city: 'berlin',
      neighbourhood: 'mitte',
      use: 'paintable',
      status: 'available',
      institution: 'Library of Congress',
      creator: 'Unknown',
      licence: 'public-domain',
      licenceUrl: 'https://creativecommons.org/publicdomain/mark/1.0/',
      objectPin: { lat: 52.517, lng: 13.389 },
      viewpointPin: { lat: 52.5165, lng: 13.388 },
      bearing: 190,
      bearingLocked: true,
      streetView: { heading: 190, pitch: 0, fov: 80, panoId: 'abc' },
      storyNotes: 'Look toward the gate.',
      notes: 'Card note',
      title: 'Unter den Linden',
      altText: 'Street view of Unter den Linden',
    })

    expect(parsed.ok).toBe(true)
    expect(parsed.label).toBe('Unter den Linden, c. 1860')
    expect(parsed.confidence).toBe('estimate')
    expect(parsed.issues).toEqual([])
    expect(parsed.fields.city).toBe('berlin')
    expect(parsed.fields.objectPin).toEqual({ lat: 52.517, lng: 13.389 })
    expect(parsed.fields).not.toHaveProperty('label')
    expect(parsed.fields).not.toHaveProperty('confidence')
  })

  it('rejects a missing or wrong card id and applies no fields from bad JSON', () => {
    expect(parseSourcePhotoCard('{').issues[0]?.message).toMatch(/valid JSON/)
    const parsed = parseSourcePhotoCard({ card: 'artwork/v1', city: 'berlin' })
    expect(parsed.ok).toBe(false)
    expect(parsed.fields.city).toBe('berlin')
    expect(parsed.issues.some((issue) => issue.key === 'card')).toBe(true)
  })

  it('lists unknown keys and bad values without putting those keys in fields', () => {
    const parsed = parseSourcePhotoCard({
      card: 'source-photo/v1',
      city: 'paris',
      objectPin: { lat: 200, lng: 13 },
      mystery: true,
      use: 'paintable',
    })

    expect(parsed.ok).toBe(true)
    expect(parsed.fields.use).toBe('paintable')
    expect(parsed.fields.city).toBeUndefined()
    expect(parsed.fields.objectPin).toBeUndefined()
    expect(parsed.issues.map((issue) => issue.key).sort()).toEqual(['city', 'mystery', 'objectPin'])
  })
})
