import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

import { bearingDegrees } from '@/lib/sourcePhotos/geo'
import {
  bearingAfterCard,
  parseSourcePhotoCard,
  pinsFromCardFields,
  SOURCE_PHOTO_CARD_FIELD_KEYS,
} from '@/lib/sourcePhotos/photoCard'

describe('parseSourcePhotoCard', () => {
  it('reads a valid source-photo/v1 card and keeps label and confidence off the stored fields', () => {
    const parsed = parseSourcePhotoCard({
      card: 'source-photo/v1',
      label: 'Unter den Linden, c. 1860',
      confidence: 'estimate',
      approximateDate: 'c. 1860',
      approximateDateYear: 1860,
      imageCaptureType: 'wet-plate-collodion',
      captureNote: 'The plate edge is visible as a dark rim.',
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
      sourceType: 'commons',
      depicts: ['q82425'],
      skyRoom: 'some',
      dateFrom: 1860,
      dateTo: 1865,
      datePrecision: 'circa',
      conditionNotes: 'Faded sky',
    })

    expect(parsed.ok).toBe(true)
    expect(parsed.warnings).toEqual([])
    expect(parsed.label).toBe('Unter den Linden, c. 1860')
    expect(parsed.confidence).toBe('estimate')
    expect(parsed.issues).toEqual([])
    expect(parsed.fields.city).toBe('berlin')
    expect(parsed.fields.captureNote).toBe('The plate edge is visible as a dark rim.')
    expect(parsed.fields.objectPin).toEqual({ lat: 52.517, lng: 13.389 })
    expect(parsed.fields.depicts).toEqual(['Q82425'])
    expect(parsed.fields).not.toHaveProperty('label')
    expect(parsed.fields).not.toHaveProperty('confidence')
  })

  it('accepts flat pin coordinates and Street View', () => {
    const parsed = parseSourcePhotoCard({
      card: 'source-photo/v1',
      objectLat: 52.517,
      objectLng: 13.389,
      viewpointLat: '52.5165',
      viewpointLng: '13.388',
      streetView: { panoId: 'pano-1', heading: 12, pitch: -10, fov: 90 },
    })

    expect(parsed.ok).toBe(true)
    expect(parsed.issues).toEqual([])
    expect(pinsFromCardFields(parsed.fields)).toEqual({
      object: { lat: 52.517, lng: 13.389 },
      viewpoint: { lat: 52.5165, lng: 13.388 },
    })
  })

  it('rejects a missing or wrong card id and still parses other fields', () => {
    expect(parseSourcePhotoCard('{').issues[0]?.message).toMatch(/valid JSON/)
    const parsed = parseSourcePhotoCard({ card: 'artwork/v1', city: 'berlin' })
    expect(parsed.ok).toBe(false)
    expect(parsed.fields.city).toBe('berlin')
    expect(parsed.issues.some((issue) => issue.key === 'card')).toBe(true)
  })

  it('skips unknown keys as warnings and still accepts the other fields', () => {
    const parsed = parseSourcePhotoCard({
      card: 'source-photo/v1',
      mystery: true,
      use: 'paintable',
    })

    expect(parsed.ok).toBe(true)
    expect(parsed.fields.use).toBe('paintable')
    expect(parsed.fields).not.toHaveProperty('mystery')
    expect(parsed.warnings).toEqual([{ key: 'mystery', message: 'Unknown key "mystery" was skipped.' }])
    expect(parsed.issues).toEqual([])
  })

  it('blocks the whole card when a value is invalid', () => {
    const parsed = parseSourcePhotoCard({
      card: 'source-photo/v1',
      datePrecision: 'sometime',
      use: 'paintable',
      objectLat: 200,
      objectLng: 13,
      depicts: ['not-a-qid'],
    })

    expect(parsed.ok).toBe(false)
    expect(parsed.fields.use).toBe('paintable')
    expect(parsed.fields.datePrecision).toBeUndefined()
    expect(parsed.fields.objectLat).toBeUndefined()
    expect(parsed.fields.depicts).toBeUndefined()
    expect(parsed.issues.map((issue) => issue.key).sort()).toEqual([
      'datePrecision',
      'depicts',
      'objectLat',
    ])
  })

  it('requires a lat/lng pair and agreement with the pin object', () => {
    const half = parseSourcePhotoCard({
      card: 'source-photo/v1',
      objectLat: 52.5,
    })
    expect(half.ok).toBe(false)
    expect(half.issues.some((issue) => issue.key === 'objectLng')).toBe(true)

    const clash = parseSourcePhotoCard({
      card: 'source-photo/v1',
      objectPin: { lat: 52.5, lng: 13.4 },
      objectLat: 52.5,
      objectLng: 13.5,
    })
    expect(clash.ok).toBe(false)
    expect(clash.fields.objectPin).toBeUndefined()
  })
})

describe('bearingAfterCard', () => {
  const object = { lat: 52.517, lng: 13.389 }
  const viewpoint = { lat: 52.5165, lng: 13.388 }

  it('computes bearing from the pins unless the bearing is locked', () => {
    const computed = bearingDegrees(viewpoint.lat, viewpoint.lng, object.lat, object.lng)
    expect(
      bearingAfterCard({
        bearing: 10,
        object,
        viewpoint,
        currentBearing: null,
        currentLocked: false,
      }),
    ).toEqual({ bearing: computed, locked: false })

    expect(
      bearingAfterCard({
        bearing: 10,
        bearingLocked: true,
        object,
        viewpoint,
        currentBearing: null,
        currentLocked: false,
      }),
    ).toEqual({ bearing: 10, locked: true })
  })
})

describe('photo card key doc', () => {
  it('names every key the validator accepts', () => {
    const doc = readFileSync('docs/photo-card-keys.md', 'utf8')
    for (const key of SOURCE_PHOTO_CARD_FIELD_KEYS) {
      expect(doc).toContain(`\`${key}\``)
    }
  })
})
