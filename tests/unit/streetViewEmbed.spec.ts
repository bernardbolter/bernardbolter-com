import { describe, expect, it } from 'vitest'

import { streetViewEmbedUrl, streetViewMapsUrl } from '@/lib/sourcePhotos/streetViewEmbed'

const camera = {
  key: 'test-key',
  viewpoint: { lat: 52.52, lng: 13.4 },
  heading: 148,
  pitch: -9,
  fov: 75,
  panoId: 'stored-pano',
}

describe('street view embed', () => {
  it('sends the stored pano and the viewpoint so a missing pano can fall back', () => {
    const url = new URL(streetViewEmbedUrl(camera) ?? '')
    expect(url.searchParams.get('pano')).toBe('stored-pano')
    expect(url.searchParams.get('location')).toBe('52.52,13.4')
    expect(url.searchParams.get('heading')).toBe('148')
    expect(url.searchParams.get('pitch')).toBe('-9')
    expect(url.searchParams.get('fov')).toBe('75')
  })

  it('drops the pano id when the stored panorama is unavailable', () => {
    const url = new URL(streetViewEmbedUrl({ ...camera, useStoredPano: false }) ?? '')
    expect(url.searchParams.get('pano')).toBeNull()
    expect(url.searchParams.get('location')).toBe('52.52,13.4')
    const maps = new URL(streetViewMapsUrl({ ...camera, useStoredPano: false }) ?? '')
    expect(maps.searchParams.get('pano')).toBeNull()
    expect(maps.searchParams.get('viewpoint')).toBe('52.52,13.4')
  })
})
