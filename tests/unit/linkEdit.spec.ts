import { describe, expect, it } from 'vitest'

import {
  removeSourcePhotoLink,
  reorderSourcePhotoLinks,
  upsertSourcePhotoLink,
} from '@/lib/sourcePhotos/linkEdit'
import { linkMatchScore, rankLinkMatches } from '@/lib/sourcePhotos/linkSuggestions'

describe('source photo link edits', () => {
  it('keeps one main photo and demotes the previous main when replacing', () => {
    const links = [{ photo: 1, role: 'main' as const }]
    const blocked = upsertSourcePhotoLink(links, 2, 'main', false)
    expect(blocked).toEqual({ ok: false, code: 'main-exists', existingMainPhotoId: 1 })

    const replaced = upsertSourcePhotoLink(links, 2, 'main', true)
    expect(replaced).toEqual({
      ok: true,
      replacedPhotoId: 1,
      links: [
        { photo: 1, role: 'secondary' },
        { photo: 2, role: 'main' },
      ],
    })
  })

  it('removes a link and rejects two mains in a reordered list', () => {
    expect(removeSourcePhotoLink([{ photo: 4, role: 'secondary' }], 4)).toEqual([])
    expect(
      reorderSourcePhotoLinks([
        { photo: 1, role: 'main' },
        { photo: 2, role: 'main' },
      ]).ok,
    ).toBe(false)
  })
})

describe('link suggestions', () => {
  it('matches shared title or slug tokens and ignores year-only matches', () => {
    expect(
      linkMatchScore(
        { title: 'Unter den Linden', year: 1860 },
        { title: 'The Linden Gate', slug: 'unter-den-linden', year: 2019 },
      ),
    ).toBeGreaterThan(0)
    expect(linkMatchScore({ title: 'Linden', year: 1860 }, { title: 'Venice', slug: 'venice', year: 1860 })).toBe(
      0,
    )

    const ranked = rankLinkMatches(
      { title: 'Unter den Linden', year: 1860 },
      [
        { id: 1, title: 'Venice', slug: 'venice', year: 1860 },
        { id: 2, title: 'Linden', slug: 'linden-study', year: 2018 },
      ],
      (item) => item,
    )
    expect(ranked.map((item) => item.id)).toEqual([2])
  })
})
