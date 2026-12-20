import { describe, expect, it } from 'vitest'

import {
  mapCommonsExtmetadata,
  mapCommonsLicence,
  parseCommonsFileRef,
  stripHtml,
  useForLicence,
} from '@/lib/sourcePhotos/commons'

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

describe('useForLicence', () => {
  it('leaves public domain and CC0 unset', () => {
    expect(useForLicence('public-domain')).toEqual({ use: null, useReason: null })
    expect(useForLicence('cc0')).toEqual({ use: null, useReason: null })
  })

  it('sets b-roll when the licence is not public domain or CC0', () => {
    const result = useForLicence('cc-by')
    expect(result.use).toBe('b-roll')
    expect(result.useReason).toMatch(/b-roll/)
  })

  it('sets not-usable for CC BY-NC-ND', () => {
    const result = useForLicence('cc-by-nc-nd')
    expect(result.use).toBe('not-usable')
    expect(result.useReason).toMatch(/not usable/)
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
    expect(mapped.description).toBe('The harbour at dusk.')
    expect(mapped.licence).toBe('cc-by-sa')
    expect(mapped.licenceUrl).toBe('https://creativecommons.org/licenses/by-sa/3.0')
    expect(mapped.credit).toBe('Own work')
    expect(mapped.use).toBe('b-roll')
    expect(mapped.notes).toMatch(/b-roll/)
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
