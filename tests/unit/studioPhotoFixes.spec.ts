import { describe, expect, it } from 'vitest'

import { cityFormValue, cityWriteId, parseCityWrite } from '@/lib/sourcePhotos/cityWrite'
import { depictsAlreadyLinked, wikidataSearchMessage } from '@/lib/sourcePhotos/depictsUi'
import {
  streetViewFormFromPhoto,
  streetViewFromWrite,
  streetViewSaveReload,
} from '@/lib/sourcePhotos/streetViewWrite'
import { photoDataFromInput, serializePhoto } from '@/lib/studio/sourcePhotos'
import type { SourcePhoto } from '@/payload-types'
import {
  formatNearbyDistance,
  nearbyCacheKey,
  nearbySparql,
  parseNearbySparql,
} from '@/lib/sourcePhotos/wikidata'

const cities = [
  { id: 1, slug: 'berlin' },
  { id: 111, slug: 'san-francisco' },
]

describe('city write', () => {
  it('reads a city record id from a number, numeric string, or populated record', () => {
    expect(parseCityWrite(1)).toEqual({ kind: 'id', id: 1 })
    expect(parseCityWrite('1')).toEqual({ kind: 'id', id: 1 })
    expect(parseCityWrite({ id: 1, slug: 'berlin' })).toEqual({ kind: 'id', id: 1 })
    expect(cityFormValue({ id: 1, slug: 'berlin' }, cities)).toBe('1')
    expect(cityWriteId('1', cities)).toBe(1)
  })

  it('maps the old berlin enum slug to the city record', () => {
    expect(parseCityWrite('berlin')).toEqual({ kind: 'slug', slug: 'berlin' })
    expect(cityFormValue('berlin', cities)).toBe('1')
    expect(cityWriteId('berlin', cities)).toBe(1)
  })
})

describe('street view write', () => {
  it('keeps pano id, heading, and pitch for save and reload', () => {
    expect(
      streetViewFromWrite({
        panoId: ' JiJzrSJXSmtXU3kJ_Ft6nw ',
        heading: 148,
        pitch: -9,
        fov: 75,
      }),
    ).toEqual({
      panoId: 'JiJzrSJXSmtXU3kJ_Ft6nw',
      heading: 148,
      pitch: -9,
      fov: 75,
    })
    expect(
      streetViewFormFromPhoto({
        bearing: 165,
        streetView: { panoId: 'JiJzrSJXSmtXU3kJ_Ft6nw', heading: 148, pitch: -9, fov: 75 },
      }),
    ).toEqual({
      heading: 148,
      pitch: -9,
      fov: 75,
      panoId: 'JiJzrSJXSmtXU3kJ_Ft6nw',
    })
  })

  it('saves pano id, heading, pitch, and fov and reloads them onto the form', () => {
    const written = photoDataFromInput({
      streetView: {
        panoId: 'JiJzrSJXSmtXU3kJ_Ft6nw',
        heading: '148',
        pitch: '-9',
        fov: '75',
      },
    })
    expect(written.streetView).toEqual({
      panoId: 'JiJzrSJXSmtXU3kJ_Ft6nw',
      heading: 148,
      pitch: -9,
      fov: 75,
    })
    const reloaded = serializePhoto({
      id: 3,
      streetView: written.streetView,
      bearing: 165,
    } as SourcePhoto)
    expect(streetViewFormFromPhoto(reloaded)).toEqual({
      heading: 148,
      pitch: -9,
      fov: 75,
      panoId: 'JiJzrSJXSmtXU3kJ_Ft6nw',
    })
    expect(
      streetViewSaveReload({
        panoId: 'JiJzrSJXSmtXU3kJ_Ft6nw',
        heading: 148,
        pitch: -9,
        fov: 75,
      }),
    ).toEqual({
      heading: 148,
      pitch: -9,
      fov: 75,
      panoId: 'JiJzrSJXSmtXU3kJ_Ft6nw',
    })
  })
})

describe('depicts Wikidata UI', () => {
  it('marks a linked Q-id and uses the empty and error messages', () => {
    expect(depictsAlreadyLinked([{ wikidataId: 'Q64' }], 'Q64')).toBe(true)
    expect(depictsAlreadyLinked([{ wikidataId: 'Q64' }], 'Q82425')).toBe(false)
    expect(wikidataSearchMessage({ ok: true, hitCount: 0 })).toBe('Nothing found on Wikidata')
    expect(wikidataSearchMessage({ ok: false, hitCount: 0 })).toBe("Wikidata didn't answer, try again")
    expect(wikidataSearchMessage({ ok: true, hitCount: 2 })).toBeNull()
  })
})

describe('source photo crops', () => {
  it('does not write the unused crops field', () => {
    const written = photoDataFromInput({
      title: 'Photo 3',
      crops: [{ aspect: '1:1', x: 0, y: 0, w: 1, h: 1 }],
    } as Parameters<typeof photoDataFromInput>[0])
    expect(written.crops).toBeUndefined()
    expect(written.title).toBe('Photo 3')
  })
})

describe('nearby Wikidata', () => {
  it('parses SPARQL hits, caches by pin, and formats distance', () => {
    const hits = parseNearbySparql({
      results: {
        bindings: [
          {
            item: { value: 'http://www.wikidata.org/entity/Q82425' },
            itemLabel: { value: 'Brandenburg Gate' },
            itemDescription: { value: '18th-century monument in Berlin' },
            dist: { value: '0.12' },
          },
        ],
      },
    })
    expect(hits).toEqual([
      {
        id: 'Q82425',
        label: 'Brandenburg Gate',
        description: '18th-century monument in Berlin',
        distanceM: 120,
      },
    ])
    expect(nearbyCacheKey(52.5174, 13.4022)).toBe('52.51740,13.40220')
    expect(formatNearbyDistance(120)).toBe('120 m')
    expect(nearbySparql(52.5174, 13.4022)).toContain('Point(13.4022 52.5174)')
    expect(nearbySparql(52.5174, 13.4022)).toContain('wikibase:radius "0.3"')
  })
})
