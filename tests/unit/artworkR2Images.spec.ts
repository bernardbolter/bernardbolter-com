import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  derivativeObjectKey,
  derivativePublicUrl,
  getArtworkImageSources,
  getArtworkOriginalImageUrl,
  imageBasenameFromUrlOrKey,
  resolveDerivativeBaseName,
} from '@/lib/media/artworkR2Images'

describe('artworkR2Images', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('builds derivative keys and URLs from basename', () => {
    vi.stubEnv('NEXT_PUBLIC_IMAGE_DOMAIN', 'https://cdn.example.com')
    expect(derivativeObjectKey('basel-switzerland', '400w')).toBe('basel-switzerland-400w.jpg')
    expect(derivativePublicUrl('basel-switzerland', '1200w')).toBe(
      'https://cdn.example.com/basel-switzerland-1200w.jpg',
    )
  })

  it('extracts basename from primary URL (slug.jpg keeps slug-canonical names)', () => {
    expect(imageBasenameFromUrlOrKey('https://cdn.example.com/deutsche-stadt.jpg')).toBe(
      'deutsche-stadt',
    )
    expect(
      imageBasenameFromUrlOrKey('https://cdn.example.com/skate-city--first-edition.jpg?v=1'),
    ).toBe('skate-city--first-edition')
    expect(
      resolveDerivativeBaseName({
        slug: 'skate-city',
        primaryImage: { url: 'https://cdn.example.com/skate-city--first-edition.jpg' },
      }),
    ).toBe('skate-city--first-edition')
  })

  it('returns original URL without cache-bust query', () => {
    const artwork = {
      primaryImage: {
        url: 'https://cdn.example.com/basel-switzerland-composite.jpg?v=abc',
      },
    }

    expect(getArtworkOriginalImageUrl(artwork)).toBe(
      'https://cdn.example.com/basel-switzerland-composite.jpg',
    )
  })

  it('selects derivative src from primary basename (existing slug.jpg unchanged)', () => {
    vi.stubEnv('NEXT_PUBLIC_IMAGE_DOMAIN', 'https://cdn.example.com')
    const artwork = {
      slug: 'basel-switzerland',
      primaryImage: {
        url: 'https://cdn.example.com/basel-switzerland.jpg',
      },
    }

    expect(getArtworkImageSources(artwork, 'grid')).toEqual({
      src: 'https://cdn.example.com/basel-switzerland-400w.jpg',
      fallback: 'https://cdn.example.com/basel-switzerland.jpg',
    })

    expect(getArtworkImageSources(artwork, 'timeline')).toEqual({
      src: 'https://cdn.example.com/basel-switzerland-800w.jpg',
      srcSet:
        'https://cdn.example.com/basel-switzerland-400w.jpg 400w, https://cdn.example.com/basel-switzerland-800w.jpg 800w, https://cdn.example.com/basel-switzerland-1200w.jpg 1200w',
      fallback: 'https://cdn.example.com/basel-switzerland.jpg',
    })

    expect(getArtworkImageSources(artwork, 'artwork-page')).toEqual({
      src: 'https://cdn.example.com/basel-switzerland-800w.jpg',
      fallback: 'https://cdn.example.com/basel-switzerland.jpg',
    })
  })

  it('names first-edition derivatives from primary stem, not artwork slug', () => {
    vi.stubEnv('NEXT_PUBLIC_IMAGE_DOMAIN', 'https://cdn.example.com')
    const artwork = {
      slug: 'cidade-do-brasil',
      primaryImage: {
        url: 'https://cdn.example.com/cidade-do-brasil--first-edition.jpg',
      },
    }

    expect(getArtworkImageSources(artwork, 'grid')).toEqual({
      src: 'https://cdn.example.com/cidade-do-brasil--first-edition-400w.jpg',
      fallback: 'https://cdn.example.com/cidade-do-brasil--first-edition.jpg',
    })
  })
})
