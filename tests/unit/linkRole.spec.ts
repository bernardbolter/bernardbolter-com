import { describe, expect, it } from 'vitest'

import { defaultSourcePhotoLinkRole, linkSuggestionLabel } from '@/lib/sourcePhotos/linkRole'

describe('defaultSourcePhotoLinkRole', () => {
  it('defaults to main when the painting has no main photo', () => {
    expect(defaultSourcePhotoLinkRole(null)).toBe('main')
    expect(defaultSourcePhotoLinkRole(undefined)).toBe('main')
  })

  it('defaults to secondary when the painting already has a main photo', () => {
    expect(defaultSourcePhotoLinkRole(12)).toBe('secondary')
  })
})

describe('linkSuggestionLabel', () => {
  it('names the role the chip will use', () => {
    expect(linkSuggestionLabel('main', 'Hallesches Tor', 1894)).toBe('Link as main? Hallesches Tor · 1894')
    expect(linkSuggestionLabel('secondary', 'Hallesches Tor')).toBe('Link as secondary? Hallesches Tor')
  })
})
