import { holidayByKey, holidayPlaceForCity } from './holidays'
import { relationIds } from './ids'
import type { MomentRecord, NowLineRecord, PlaceNode, Weekday } from './types'

const WEEKDAY_FROM_UTC = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const

function citySlugForPlace(places: PlaceNode[], placeId: string): string | null {
  let current = places.find((place) => String(place.id) === placeId) ?? null
  const seen = new Set<string>()
  while (current && !seen.has(String(current.id))) {
    seen.add(String(current.id))
    if (current.level === 'city') return current.slug ?? null
    const parentId = current.parentId ?? current.cityId
    current = parentId != null ? places.find((place) => String(place.id) === String(parentId)) ?? null : null
  }
  return null
}

function holidayAlwaysOnWeekday(key: string, weekday: Weekday): boolean {
  // US Monday holidays and Thanksgiving stay on one weekday.
  const monday = new Set(['us-mlk', 'us-presidents', 'us-memorial', 'us-labor', 'us-columbus'])
  if (monday.has(key)) return weekday === 'mon'
  if (key === 'us-thanksgiving') return weekday === 'thu'
  if (key === 'berlin-easter-monday' || key === 'nl-easter-monday' || key === 'berlin-whit-monday' || key === 'nl-whit-monday') {
    return weekday === 'mon'
  }
  if (key === 'berlin-good-friday' || key === 'nl-good-friday') return weekday === 'fri'
  if (key === 'nl-easter-sunday' || key === 'nl-whit-sunday') return weekday === 'sun'
  return false
}

export function lineWarnings(opts: {
  line: NowLineRecord
  moments: MomentRecord[]
  places: PlaceNode[]
}): string[] {
  const warnings: string[] = []
  const linePlaces = relationIds(opts.line.places)
  const lineCities = new Set(
    linePlaces.map((id) => citySlugForPlace(opts.places, id)).filter((slug): slug is string => Boolean(slug)),
  )
  const momentIds = relationIds(opts.line.moments)
  const moments = opts.moments.filter((moment) => momentIds.includes(String(moment.id)))

  for (const moment of moments) {
    const momentPlaces = relationIds(moment.places)
    if (momentPlaces.length > 0 && linePlaces.length > 0) {
      const momentCities = new Set(
        momentPlaces
          .map((id) => citySlugForPlace(opts.places, id))
          .filter((slug): slug is string => Boolean(slug)),
      )
      const overlap = [...lineCities].some((city) => momentCities.has(city))
      if (!overlap && lineCities.size > 0 && momentCities.size > 0) {
        warnings.push(
          `This sentence is for ${[...lineCities].join(', ')}, but the moment only counts in ${[...momentCities].join(', ')}.`,
        )
      }
    }

    const days = (opts.line.onlyDays && opts.line.onlyDays.length > 0 ? opts.line.onlyDays : moment.days) ?? []
    if (days.length === 1 && moment.holidays && moment.holidays.length > 0) {
      for (const key of moment.holidays) {
        if (holidayAlwaysOnWeekday(key, days[0]!) === false && holidayByKey(key)) {
          const locked =
            holidayAlwaysOnWeekday(key, 'mon') ||
            holidayAlwaysOnWeekday(key, 'thu') ||
            holidayAlwaysOnWeekday(key, 'fri') ||
            holidayAlwaysOnWeekday(key, 'sun')
          if (locked && !holidayAlwaysOnWeekday(key, days[0]!)) {
            warnings.push(
              `onlyDays ${days[0]} cannot meet ${holidayByKey(key)?.name.en ?? key}, which always falls on another weekday.`,
            )
          }
        }
      }
    }

    if (moment.holidays) {
      for (const key of moment.holidays) {
        const def = holidayByKey(key)
        if (!def || def.place === 'everywhere') continue
        if (lineCities.size === 0) continue
        const wanted = [...lineCities].some((city) => holidayPlaceForCity(city) === def.place)
        if (!wanted) {
          warnings.push(
            `${def.name.en} only counts in ${def.place}, so this sentence can never appear for the chosen place.`,
          )
        }
      }
    }
  }

  void WEEKDAY_FROM_UTC
  return [...new Set(warnings)]
}
