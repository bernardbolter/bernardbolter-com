import { describe, expect, it } from 'vitest'

import { assembleIsSentences } from '@/lib/is/assemble'
import { chooseIsLine, matchLines } from '@/lib/is/chooseSentence'
import { easterSunday, holidaysForYear, holidaysOnDate } from '@/lib/is/holidays'
import { dateInMonthDayRange, localClock, timeInRange } from '@/lib/is/localClock'
import { placeNameFromTitle, titleIsPlace } from '@/lib/is/placeName'
import { PLACE_WEIGHT, PRECISION_WEIGHT } from '@/lib/is/types'
import { unknownBlanks } from '@/lib/is/sentences'
import { lightAtPin } from '@/lib/is/sun'
import { instantFromLocal } from '@/lib/is/zonedInstant'
import type { ChooseInput, MomentRecord, NowLineRecord, PlaceNode } from '@/lib/is/types'

const places: PlaceNode[] = [
  { id: 1, level: 'city', slug: 'berlin', parentId: null, cityId: 1 },
  { id: 2, level: 'district', slug: 'friedrichshain-kreuzberg', parentId: 1, cityId: 1 },
  { id: 23, level: 'neighbourhood', slug: 'kreuzberg', parentId: 2, cityId: 1 },
  { id: 3, level: 'district', slug: 'mitte', parentId: 1, cityId: 1 },
  { id: 111, level: 'city', slug: 'san-francisco', parentId: null, cityId: 111 },
]

const hallesches = {
  artworkId: 36,
  neighbourhoodId: 23,
  districtId: 2,
  cityId: 1,
  citySlug: 'berlin',
  lat: 52.498,
  lng: 13.392,
  timeZone: 'Europe/Berlin',
}

const brandenburg = {
  ...hallesches,
  artworkId: 3,
  neighbourhoodId: 3,
  districtId: 3,
  lat: 52.516,
  lng: 13.378,
}

const rushHour: MomentRecord = {
  id: 10,
  slug: 'rush-hour',
  days: ['mon', 'tue', 'wed', 'thu', 'fri'],
  timeRanges: [
    { from: '07:00', to: '09:30' },
    { from: '16:00', to: '18:30' },
  ],
}

function input(partial: Partial<ChooseInput> & { lines: NowLineRecord[]; instant: Date }): ChooseInput {
  return {
    moments: partial.moments ?? [rushHour],
    places,
    painting: partial.painting ?? hallesches,
    seed: partial.seed ?? 1,
    notId: partial.notId,
    lines: partial.lines,
    instant: partial.instant,
  }
}

describe('Is ranges and clocks', () => {
  it('matches a time range that crosses midnight', () => {
    expect(timeInRange(23 * 60 + 30, '23:00', '06:00')).toBe(true)
    expect(timeInRange(2 * 60, '23:00', '06:00')).toBe(true)
    expect(timeInRange(12 * 60, '23:00', '06:00')).toBe(false)
  })

  it('matches a date range that crosses New Year', () => {
    expect(dateInMonthDayRange(12, 31, 12, 20, 1, 5)).toBe(true)
    expect(dateInMonthDayRange(1, 3, 12, 20, 1, 5)).toBe(true)
    expect(dateInMonthDayRange(6, 1, 12, 20, 1, 5)).toBe(false)
  })

  it('keeps Berlin and San Francisco on different local clocks at the same instant', () => {
    const instant = new Date('2027-01-15T15:00:00Z')
    expect(localClock(instant, 'Europe/Berlin').time).toBe('16:00')
    expect(localClock(instant, 'America/Los_Angeles').time).toBe('07:00')
  })

  it('handles both clock changes', () => {
    const berlinSpring = holidaysForYear(2027, 'berlin').find((row) => row.key === 'clock-change-spring')
    const berlinAutumn = holidaysForYear(2027, 'berlin').find((row) => row.key === 'clock-change-autumn')
    const sfSpring = holidaysForYear(2027, 'san-francisco').find((row) => row.key === 'clock-change-spring')
    const sfAutumn = holidaysForYear(2027, 'san-francisco').find((row) => row.key === 'clock-change-autumn')
    expect(berlinSpring?.date).toBe('2027-03-28')
    expect(berlinAutumn?.date).toBe('2027-10-31')
    expect(sfSpring?.date).toBe('2027-03-14')
    expect(sfAutumn?.date).toBe('2027-11-07')

    const before = instantFromLocal('2027-03-28', '01:30', 'Europe/Berlin')
    const after = instantFromLocal('2027-03-28', '03:30', 'Europe/Berlin')
    expect(localClock(before, 'Europe/Berlin').time).toBe('01:30')
    expect(localClock(after, 'Europe/Berlin').time).toBe('03:30')
  })
})

describe('Is light and holidays', () => {
  it('is dark at 16:30 in December and light at 21:00 in June in Berlin', () => {
    const december = instantFromLocal('2027-12-15', '16:30', 'Europe/Berlin')
    const june = instantFromLocal('2027-06-15', '21:00', 'Europe/Berlin')
    expect(lightAtPin(december, 52.52, 13.405, '2027-12-15')).toBe('dark')
    expect(lightAtPin(june, 52.52, 13.405, '2027-06-15')).toBe('light')
  })

  it('includes Liberation Day only in lustrum years', () => {
    expect(holidaysForYear(2025, 'amsterdam').some((row) => row.key === 'nl-liberation-day')).toBe(true)
    expect(holidaysForYear(2027, 'amsterdam').some((row) => row.key === 'nl-liberation-day')).toBe(false)
  })

  it('knows Easter Monday 2027 in Berlin', () => {
    expect(easterSunday(2027)).toEqual({ month: 3, day: 28 })
    expect(holidaysOnDate('2027-03-29', 'berlin').some((row) => row.key === 'berlin-easter-monday')).toBe(true)
    expect(holidaysOnDate('2027-03-29', 'san-francisco').some((row) => row.key === 'berlin-easter-monday')).toBe(
      false,
    )
  })
})

describe('Is choosing', () => {
  it('lets Rush hour plus Saturday match on Saturday', () => {
    const saturday = instantFromLocal('2027-03-06', '08:00', 'Europe/Berlin')
    const result = matchLines(
      input({
        instant: saturday,
        lines: [
          {
            id: 1,
            text: 'Saturday rush',
            active: true,
            moments: [10],
            onlyDays: ['sat'],
            howOften: 'normal',
          },
        ],
      }),
    )
    expect(result.matches).toHaveLength(1)
  })

  it('lets a holiday win over ordinary lines', () => {
    const instant = instantFromLocal('2027-03-29', '12:00', 'Europe/Berlin')
    const holidayMoment: MomentRecord = { id: 11, holidays: ['berlin-easter-monday'] }
    const result = matchLines(
      input({
        instant,
        moments: [rushHour, holidayMoment],
        lines: [
          { id: 1, text: 'ordinary', active: true, howOften: 'often' },
          { id: 2, text: 'easter', active: true, moments: [11], howOften: 'rare' },
        ],
      }),
    )
    expect(result.matches.map((row) => row.line.id)).toEqual([2])
  })

  it('shows a Kreuzberg special day for Hallesches Tor and not for Brandenburger Tor', () => {
    const instant = instantFromLocal('2027-02-18', '12:00', 'Europe/Berlin')
    const special: MomentRecord = {
      id: 12,
      dates: ['2027-02-18'],
      places: [23],
      specialDay: true,
    }
    const lines: NowLineRecord[] = [
      { id: 1, text: 'anywhere', active: true },
      { id: 2, text: 'kreuzberg day', active: true, moments: [12], places: [23] },
    ]
    const kreuzberg = matchLines(input({ instant, moments: [special], lines, painting: hallesches }))
    const mitte = matchLines(input({ instant, moments: [special], lines, painting: brandenburg }))
    expect(kreuzberg.matches.map((row) => row.line.id)).toEqual([2])
    expect(mitte.matches.map((row) => row.line.id)).toEqual([1])
  })

  it('avoids the sentence just seen when another remains', () => {
    const instant = instantFromLocal('2027-04-01', '12:00', 'Europe/Berlin')
    const lines: NowLineRecord[] = [
      { id: 1, text: 'one', active: true },
      { id: 2, text: 'two', active: true },
    ]
    const first = chooseIsLine(input({ instant, lines, seed: 1 }))
    const second = chooseIsLine(input({ instant, lines, seed: 1, notId: first.chosen?.line.id }))
    expect(second.chosen?.line.id).not.toBe(first.chosen?.line.id)
  })

  it('leaves the sentence out when nothing matches', () => {
    const instant = instantFromLocal('2027-04-01', '12:00', 'Europe/Berlin')
    const result = chooseIsLine(
      input({
        instant,
        lines: [{ id: 1, text: 'night only', active: true, light: 'dark' }],
      }),
    )
    expect(result.chosen).toBeNull()
  })

  it('adds chances up to 100 per cent', () => {
    const instant = instantFromLocal('2027-04-01', '12:00', 'Europe/Berlin')
    const result = matchLines(
      input({
        instant,
        lines: [
          { id: 1, text: 'a', active: true, howOften: 'often' },
          { id: 2, text: 'b', active: true, howOften: 'rare', places: [1] },
        ],
      }),
    )
    const total = result.matches.reduce((sum, row) => sum + row.chance, 0)
    expect(total).toBeGreaterThan(99.9)
    expect(total).toBeLessThan(100.1)
  })

  it('keeps place and precision weights in one place', () => {
    expect(PLACE_WEIGHT).toEqual({
      painting: 4,
      neighbourhood: 3,
      district: 2,
      city: 2,
      anywhere: 1,
    })
    expect(PRECISION_WEIGHT).toBe(1.5)
  })
})

describe('Is sentences and place names', () => {
  it('strips years from titles', () => {
    expect(placeNameFromTitle('Hallesches Tor . 1894')).toBe('Hallesches Tor')
    expect(placeNameFromTitle('Brandenburger Tor. 1899')).toBe('Brandenburger Tor')
    expect(placeNameFromTitle('Telegraph Hill .1868')).toBe('Telegraph Hill')
  })

  it('rejects unknown blanks', () => {
    expect(unknownBlanks('openingLight', '{place}, {time}.')).toEqual([])
    expect(unknownBlanks('openingLight', '{place}, {hour}.')).toEqual(['hour'])
  })

  it('uses English when German is missing', () => {
    const assembled = assembleIsSentences({
      locale: 'de',
      templates: { openingDark: { en: '{place}, {time} and dark.', de: '' } },
      title: 'Hallesches Tor . 1894',
      local: localClock(instantFromLocal('2026-12-23', '22:45', 'Europe/Berlin'), 'Europe/Berlin'),
      light: 'dark',
      availabilityStatus: 'sold',
      revisitedSubjectAvailable: true,
    })
    expect(assembled.opening).toBe('Hallesches Tor, 22:45 and dark.')
    expect(assembled.fallbackFromEnglish).toBe(true)
  })

  it('uses the default templates when the stored sentences are empty', () => {
    const assembled = assembleIsSentences({
      locale: 'en',
      templates: { openingDark: {}, yearsSince: {}, statusSold: {} },
      title: 'Hallesches Tor . 1894',
      local: localClock(instantFromLocal('2026-12-23', '22:45', 'Europe/Berlin'), 'Europe/Berlin'),
      light: 'dark',
      photo: { approximateDateYear: 1894 },
      availabilityStatus: 'sold',
    })
    expect(assembled.opening).toBe('Hallesches Tor, 22:45 and dark.')
    expect(assembled.years).toBe('132 years since this photograph.')
    expect(assembled.status).toBe('This painting is sold.')
  })

  it('leaves out the opening sentence for war paintings', () => {
    expect(titleIsPlace({ title: 'World War One', seriesSlug: 'mediums-of-war' })).toBe(false)
    const assembled = assembleIsSentences({
      locale: 'en',
      templates: {},
      title: 'World War One',
      seriesSlug: 'mediums-of-war',
      local: localClock(instantFromLocal('2026-12-23', '22:45', 'Europe/Berlin'), 'Europe/Berlin'),
      light: 'dark',
      availabilityStatus: 'sold',
    })
    expect(assembled.opening).toBeNull()
    expect(assembled.status).toBe('This painting is sold.')
  })
})
