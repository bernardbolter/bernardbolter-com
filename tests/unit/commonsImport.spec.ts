import { describe, expect, it } from 'vitest'

import {
  cleanCommonsDate,
  inferCommonsCity,
  institutionFromCommons,
  mapCommonsExtmetadata,
  mapCommonsLicence,
  parseCommonsFileRef,
  stripHtml,
  useForLicence,
} from '@/lib/sourcePhotos/commons'
import { suggestCaptureTechnology } from '@/lib/sourcePhotos/captureSuggestion'
import { formatBearing } from '@/lib/sourcePhotos/geo'

describe('stripHtml', () => {
  it('removes tags and decodes entities', () => {
    expect(stripHtml('<a href="/wiki/User:Ada">Ada Lovelace</a> &amp; co')).toBe(
      'Ada Lovelace & co',
    )
  })
})

describe('parseCommonsFileRef', () => {
  it('reads a Commons file-page URL', () => {
    const parsed = parseCommonsFileRef(
      'https://commons.wikimedia.org/wiki/File:Example_image.jpg',
    )
    expect(parsed?.title).toBe('File:Example image.jpg')
  })

  it('reads a bare File: name', () => {
    const parsed = parseCommonsFileRef('File:Example image.jpg')
    expect(parsed?.title).toBe('File:Example image.jpg')
  })
})

describe('mapCommonsLicence', () => {
  it('maps public domain and CC0', () => {
    expect(mapCommonsLicence('Public domain').licence).toBe('public-domain')
    expect(mapCommonsLicence('CC0').licence).toBe('cc0')
  })

  it('maps CC BY-SA before CC BY', () => {
    expect(mapCommonsLicence('CC BY-SA 4.0').licence).toBe('cc-by-sa')
    expect(mapCommonsLicence('CC BY 4.0').licence).toBe('cc-by')
  })

  it('maps CC BY-NC-ND and keeps unknown text', () => {
    expect(mapCommonsLicence('CC BY-NC-ND 4.0').licence).toBe('cc-by-nc-nd')
    expect(mapCommonsLicence('All rights reserved')).toEqual({
      licence: 'other',
      licenceRaw: 'All rights reserved',
    })
  })
})

describe('cleanCommonsDate', () => {
  it('strips QS remnants and turns circa into c.', () => {
    expect(
      cleanCommonsDate(
        'circa 1860<div style="display: none;">date QS:P,+1860-00-00T00:00:00Z/9</div>',
      ),
    ).toBe('c. 1860')
  })

  it('keeps a range after stripping the hidden QS block', () => {
    expect(
      cleanCommonsDate(
        'between circa 1860 and circa 1865<div style="display: none;">date QS:P571,+1860-00-00T00:00:00Z/8,P1319,+1860-00-00T00:00:00Z/9,P1326,+1865-00-00T00:00:00Z/9</div>',
      ),
    ).toBe('between c. 1860 and c. 1865')
  })

  it('leaves a plain year unchanged', () => {
    expect(cleanCommonsDate('1870')).toBe('1870')
  })
})

describe('useForLicence', () => {
  it('sets paintable for public domain and CC0', () => {
    expect(useForLicence('public-domain').use).toBe('paintable')
    expect(useForLicence('cc0').use).toBe('paintable')
  })

  it('sets b-roll for CC BY and CC BY-SA', () => {
    expect(useForLicence('cc-by').use).toBe('b-roll')
    expect(useForLicence('cc-by-sa').use).toBe('b-roll')
  })

  it('sets not-usable for CC BY-NC-ND', () => {
    const result = useForLicence('cc-by-nc-nd')
    expect(result.use).toBe('not-usable')
    expect(result.useReason).toMatch(/not usable/)
  })
})

describe('inferCommonsCity', () => {
  it('reads Berlin from categories', () => {
    expect(
      inferCommonsCity({
        title: 'Brandenburger Tor abends.jpg',
        categories: ['Category:Dusk in Berlin', 'Category:Quality images'],
      }),
    ).toBe('berlin')
  })

  it('reads San Francisco from coordinates', () => {
    expect(inferCommonsCity({ title: 'Market Street.jpg', lat: 37.7749, lng: -122.4194 })).toBe(
      'san-francisco',
    )
  })

  it('reads Hamburg from the title', () => {
    expect(inferCommonsCity({ title: 'Hamburg Hafen 1890.jpg' })).toBe('hamburg')
  })

  it('leaves the city empty when evidence conflicts', () => {
    expect(
      inferCommonsCity({
        title: 'Berlin street.jpg',
        categories: ['Category:Hamburg harbour'],
      }),
    ).toBeNull()
  })

  it('leaves the city empty when unsure', () => {
    expect(inferCommonsCity({ title: 'Harbour at dusk.jpg', lat: 48.8566, lng: 2.3522 })).toBeNull()
  })
})

describe('institutionFromCommons', () => {
  it('fills an archive or museum named in Credit', () => {
    expect(
      institutionFromCommons(
        null,
        'This file was donated to Wikimedia Commons as part of a project by the Metropolitan Museum of Art.',
      ),
    ).toBe('Metropolitan Museum of Art')
    expect(institutionFromCommons(null, 'Library of Congress')).toBe('Library of Congress')
  })

  it('ignores Own work and bare URLs', () => {
    expect(institutionFromCommons(null, 'Own work')).toBeNull()
    expect(institutionFromCommons('https://example.org/file.jpg', null)).toBeNull()
  })
})

describe('suggestCaptureTechnology', () => {
  it('suggests from the year bands and does not invent a value outside them', () => {
    expect(suggestCaptureTechnology(1845)?.slug).toBe('daguerreotype')
    expect(suggestCaptureTechnology(1860)?.slug).toBe('wet-plate-collodion')
    expect(suggestCaptureTechnology(1899)?.slug).toBe('dry-plate')
    expect(suggestCaptureTechnology(1930)).toBeNull()
  })
})

describe('mapCommonsExtmetadata', () => {
  it('strips HTML and maps the Commons fields', () => {
    const mapped = mapCommonsExtmetadata('File:Harbour_1870.jpg', {
      Artist: { value: '<a href="/wiki/User:Ann">Ann Smith</a>' },
      DateTimeOriginal: { value: '1870' },
      ImageDescription: { value: '<p>The harbour at dusk.</p>' },
      LicenseShortName: { value: 'CC BY-SA 3.0' },
      LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/3.0' },
      Credit: { value: 'Own work' },
    })

    expect(mapped.title).toBe('Harbour 1870.jpg')
    expect(mapped.creator).toBe('Ann Smith')
    expect(mapped.approximateDate).toBe('1870')
    expect(mapped.approximateDateYear).toBe(1870)
    expect(mapped.description).toBe('The harbour at dusk.')
    expect(mapped.licence).toBe('cc-by-sa')
    expect(mapped.licenceUrl).toBe('https://creativecommons.org/licenses/by-sa/3.0')
    expect(mapped.credit).toBe('Own work')
    expect(mapped.use).toBe('b-roll')
    expect(mapped.notes).toMatch(/b-roll/)
    expect(mapped.captureSuggestion?.slug).toBe('wet-plate-collodion')
  })

  it('cleans a Commons circa date and sets paintable for public domain', () => {
    const mapped = mapCommonsExtmetadata(
      'File:Berlin_street.jpg',
      {
        DateTimeOriginal: {
          value:
            'circa 1860<div style="display: none;">date QS:P,+1860-00-00T00:00:00Z/9</div>',
        },
        LicenseShortName: { value: 'Public domain' },
        Credit: { value: 'Library of Congress' },
        Categories: { value: 'Photographs of Berlin|Quality images' },
      },
      { categories: ['Category:Berlin in the 1860s'] },
    )
    expect(mapped.approximateDate).toBe('c. 1860')
    expect(mapped.approximateDateYear).toBe(1860)
    expect(mapped.use).toBe('paintable')
    expect(mapped.city).toBe('berlin')
    expect(mapped.institution).toBe('Library of Congress')
    expect(mapped.captureSuggestion?.slug).toBe('wet-plate-collodion')
  })

  it('stores an unknown licence in notes', () => {
    const mapped = mapCommonsExtmetadata('File:Unknown.jpg', {
      LicenseShortName: { value: 'Copyrighted free use' },
    })
    expect(mapped.licence).toBe('other')
    expect(mapped.notes).toMatch(/Copyrighted free use/)
    expect(mapped.use).toBe('b-roll')
  })
})

describe('formatBearing', () => {
  it('shows degrees and a compass word', () => {
    expect(formatBearing(190)).toBe('190° · south')
  })
})
