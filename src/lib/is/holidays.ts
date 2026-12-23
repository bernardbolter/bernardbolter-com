import type { HolidayDef, HolidayOccurrence, HolidayPlace } from './types'

export const HOLIDAYS: HolidayDef[] = [
  { key: 'berlin-new-year', name: { en: "New Year's Day", de: 'Neujahr' }, place: 'berlin' },
  { key: 'berlin-womens-day', name: { en: "International Women's Day", de: 'Internationaler Frauentag' }, place: 'berlin' },
  { key: 'berlin-good-friday', name: { en: 'Good Friday', de: 'Karfreitag' }, place: 'berlin' },
  { key: 'berlin-easter-monday', name: { en: 'Easter Monday', de: 'Ostermontag' }, place: 'berlin' },
  { key: 'berlin-labour-day', name: { en: 'Labour Day', de: 'Tag der Arbeit' }, place: 'berlin' },
  { key: 'berlin-ascension', name: { en: 'Ascension Day', de: 'Christi Himmelfahrt' }, place: 'berlin' },
  { key: 'berlin-whit-monday', name: { en: 'Whit Monday', de: 'Pfingstmontag' }, place: 'berlin' },
  { key: 'berlin-unity-day', name: { en: 'German Unity Day', de: 'Tag der Deutschen Einheit' }, place: 'berlin' },
  { key: 'berlin-christmas', name: { en: 'Christmas Day', de: 'Erster Weihnachtstag' }, place: 'berlin' },
  { key: 'berlin-boxing-day', name: { en: 'Boxing Day', de: 'Zweiter Weihnachtstag' }, place: 'berlin' },

  { key: 'us-new-year', name: { en: "New Year's Day", de: 'Neujahr' }, place: 'san-francisco' },
  { key: 'us-mlk', name: { en: 'Martin Luther King Jr. Day', de: 'Martin Luther King Jr. Day' }, place: 'san-francisco' },
  { key: 'us-presidents', name: { en: "Presidents' Day", de: "Presidents' Day" }, place: 'san-francisco' },
  { key: 'us-memorial', name: { en: 'Memorial Day', de: 'Memorial Day' }, place: 'san-francisco' },
  { key: 'us-juneteenth', name: { en: 'Juneteenth', de: 'Juneteenth' }, place: 'san-francisco' },
  { key: 'us-independence', name: { en: 'Independence Day', de: 'Unabhängigkeitstag' }, place: 'san-francisco' },
  { key: 'us-labor', name: { en: 'Labor Day', de: 'Labor Day' }, place: 'san-francisco' },
  { key: 'us-columbus', name: { en: 'Columbus Day', de: 'Columbus Day' }, place: 'san-francisco' },
  { key: 'us-veterans', name: { en: 'Veterans Day', de: 'Veterans Day' }, place: 'san-francisco' },
  { key: 'us-thanksgiving', name: { en: 'Thanksgiving', de: 'Thanksgiving' }, place: 'san-francisco' },
  { key: 'us-christmas', name: { en: 'Christmas Day', de: 'Erster Weihnachtstag' }, place: 'san-francisco' },

  { key: 'nl-new-year', name: { en: "New Year's Day", de: 'Neujahr' }, place: 'netherlands' },
  { key: 'nl-good-friday', name: { en: 'Good Friday', de: 'Karfreitag' }, place: 'netherlands' },
  { key: 'nl-easter-sunday', name: { en: 'Easter Sunday', de: 'Ostersonntag' }, place: 'netherlands' },
  { key: 'nl-easter-monday', name: { en: 'Easter Monday', de: 'Ostermontag' }, place: 'netherlands' },
  { key: 'nl-kings-day', name: { en: "King's Day", de: 'Königstag' }, place: 'netherlands' },
  { key: 'nl-liberation-day', name: { en: 'Liberation Day', de: 'Befreiungstag' }, place: 'netherlands' },
  { key: 'nl-ascension', name: { en: 'Ascension Day', de: 'Christi Himmelfahrt' }, place: 'netherlands' },
  { key: 'nl-whit-sunday', name: { en: 'Whit Sunday', de: 'Pfingstsonntag' }, place: 'netherlands' },
  { key: 'nl-whit-monday', name: { en: 'Whit Monday', de: 'Pfingstmontag' }, place: 'netherlands' },
  { key: 'nl-christmas', name: { en: 'Christmas Day', de: 'Erster Weihnachtstag' }, place: 'netherlands' },
  { key: 'nl-boxing-day', name: { en: 'Boxing Day', de: 'Zweiter Weihnachtstag' }, place: 'netherlands' },

  { key: 'christmas-eve', name: { en: 'Christmas Eve', de: 'Heiligabend' }, place: 'everywhere' },
  { key: 'new-years-eve', name: { en: "New Year's Eve", de: 'Silvester' }, place: 'everywhere' },
  { key: 'halloween', name: { en: 'Halloween', de: 'Halloween' }, place: 'everywhere' },
  { key: 'valentines-day', name: { en: "Valentine's Day", de: 'Valentinstag' }, place: 'everywhere' },
  { key: 'clock-change-spring', name: { en: 'Clocks go forward', de: 'Beginn der Sommerzeit' }, place: 'everywhere' },
  { key: 'clock-change-autumn', name: { en: 'Clocks go back', de: 'Ende der Sommerzeit' }, place: 'everywhere' },
  { key: 'season-spring', name: { en: 'First day of spring', de: 'Frühlingsanfang' }, place: 'everywhere' },
  { key: 'season-summer', name: { en: 'First day of summer', de: 'Sommeranfang' }, place: 'everywhere' },
  { key: 'season-autumn', name: { en: 'First day of autumn', de: 'Herbstanfang' }, place: 'everywhere' },
  { key: 'season-winter', name: { en: 'First day of winter', de: 'Winteranfang' }, place: 'everywhere' },
]

export const HOLIDAY_KEYS = HOLIDAYS.map((holiday) => holiday.key)

const HOLIDAY_BY_KEY = new Map(HOLIDAYS.map((holiday) => [holiday.key, holiday]))

export function holidayByKey(key: string): HolidayDef | undefined {
  return HOLIDAY_BY_KEY.get(key)
}

export function holidayPlaceForCity(citySlug: string | null | undefined): HolidayPlace | null {
  if (!citySlug) return null
  if (citySlug === 'berlin') return 'berlin'
  if (citySlug === 'san-francisco') return 'san-francisco'
  if (citySlug === 'amsterdam' || citySlug === 'rotterdam') return 'netherlands'
  return null
}

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function utcDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day))
}

function addDays(year: number, month: number, day: number, delta: number): string {
  const date = utcDate(year, month, day)
  date.setUTCDate(date.getUTCDate() + delta)
  return iso(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

function weekdayUtc(year: number, month: number, day: number): number {
  return utcDate(year, month, day).getUTCDay()
}

/** Anonymous Gregorian algorithm. Returns Easter Sunday. */
export function easterSunday(year: number): { month: number; day: number } {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return { month, day }
}

function nthWeekday(year: number, month: number, weekday: number, n: number): string {
  const first = weekdayUtc(year, month, 1)
  const offset = (weekday - first + 7) % 7
  return iso(year, month, 1 + offset + (n - 1) * 7)
}

function lastWeekday(year: number, month: number, weekday: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const last = weekdayUtc(year, month, lastDay)
  const delta = (last - weekday + 7) % 7
  return iso(year, month, lastDay - delta)
}

function observedUs(year: number, month: number, day: number): string {
  const dow = weekdayUtc(year, month, day)
  if (dow === 6) return addDays(year, month, day, -1)
  if (dow === 0) return addDays(year, month, day, 1)
  return iso(year, month, day)
}

function kingsDay(year: number): string {
  // 27 April, or 26 April when the 27th is a Sunday.
  if (weekdayUtc(year, 4, 27) === 0) return iso(year, 4, 26)
  return iso(year, 4, 27)
}

function euClockChanges(year: number): { spring: string; autumn: string } {
  return {
    spring: lastWeekday(year, 3, 0),
    autumn: lastWeekday(year, 10, 0),
  }
}

function usClockChanges(year: number): { spring: string; autumn: string } {
  return {
    spring: nthWeekday(year, 3, 0, 2),
    autumn: nthWeekday(year, 11, 0, 1),
  }
}

/** Meeus approximation, sufficient for calendar dates. */
function seasonStarts(year: number): { spring: string; summer: string; autumn: string; winter: string } {
  const jde = (y: number, month: number, day: number) => {
    const a = Math.floor((14 - month) / 12)
    const yy = y + 4800 - a
    const mm = month + 12 * a - 3
    return day + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045
  }
  const fromJde = (value: number) => {
    const z = Math.floor(value + 0.5)
    const a = z + 32044
    const b = Math.floor((4 * a + 3) / 146097)
    const c = a - Math.floor((146097 * b) / 4)
    const d = Math.floor((4 * c + 3) / 1461)
    const e = c - Math.floor((1461 * d) / 4)
    const m = Math.floor((5 * e + 2) / 153)
    const day = e - Math.floor((153 * m + 2) / 5) + 1
    const month = m + 3 - 12 * Math.floor(m / 10)
    const yearOut = 100 * b + d - 4800 + Math.floor(m / 10)
    return iso(yearOut, month, day)
  }
  // Approximate equinox/solstice JDE from year fraction.
  const y = (year - 2000) / 1000
  const spring = 2451623.80984 + 365242.37404 * y + 0.05169 * y * y - 0.00411 * y * y * y - 0.00057 * y * y * y * y
  const summer = 2451716.56767 + 365241.62603 * y + 0.00325 * y * y + 0.00888 * y * y * y - 0.0003 * y * y * y * y
  const autumn = 2451810.21715 + 365242.01767 * y - 0.11575 * y * y + 0.00337 * y * y * y + 0.00078 * y * y * y * y
  const winter = 2451900.05952 + 365242.74049 * y - 0.06223 * y * y - 0.00823 * y * y * y + 0.00032 * y * y * y * y
  void jde
  return {
    spring: fromJde(spring),
    summer: fromJde(summer),
    autumn: fromJde(autumn),
    winter: fromJde(winter),
  }
}

function occurrence(key: string, date: string): HolidayOccurrence {
  const def = HOLIDAY_BY_KEY.get(key)
  if (!def) throw new Error(`Unknown holiday ${key}`)
  return { ...def, date }
}

export function holidaysForYear(
  year: number,
  citySlug: string | null | undefined,
): HolidayOccurrence[] {
  const easter = easterSunday(year)
  const goodFriday = addDays(year, easter.month, easter.day, -2)
  const easterMonday = addDays(year, easter.month, easter.day, 1)
  const ascension = addDays(year, easter.month, easter.day, 39)
  const whitSunday = addDays(year, easter.month, easter.day, 49)
  const whitMonday = addDays(year, easter.month, easter.day, 50)
  const place = holidayPlaceForCity(citySlug)
  const clocks = place === 'san-francisco' ? usClockChanges(year) : euClockChanges(year)
  const seasons = seasonStarts(year)
  const rows: HolidayOccurrence[] = [
    occurrence('christmas-eve', iso(year, 12, 24)),
    occurrence('new-years-eve', iso(year, 12, 31)),
    occurrence('halloween', iso(year, 10, 31)),
    occurrence('valentines-day', iso(year, 2, 14)),
    occurrence('clock-change-spring', clocks.spring),
    occurrence('clock-change-autumn', clocks.autumn),
    occurrence('season-spring', seasons.spring),
    occurrence('season-summer', seasons.summer),
    occurrence('season-autumn', seasons.autumn),
    occurrence('season-winter', seasons.winter),
  ]

  if (place === 'berlin') {
    rows.push(
      occurrence('berlin-new-year', iso(year, 1, 1)),
      occurrence('berlin-womens-day', iso(year, 3, 8)),
      occurrence('berlin-good-friday', goodFriday),
      occurrence('berlin-easter-monday', easterMonday),
      occurrence('berlin-labour-day', iso(year, 5, 1)),
      occurrence('berlin-ascension', ascension),
      occurrence('berlin-whit-monday', whitMonday),
      occurrence('berlin-unity-day', iso(year, 10, 3)),
      occurrence('berlin-christmas', iso(year, 12, 25)),
      occurrence('berlin-boxing-day', iso(year, 12, 26)),
    )
  }

  if (place === 'san-francisco') {
    rows.push(
      occurrence('us-new-year', observedUs(year, 1, 1)),
      occurrence('us-mlk', nthWeekday(year, 1, 1, 3)),
      occurrence('us-presidents', nthWeekday(year, 2, 1, 3)),
      occurrence('us-memorial', lastWeekday(year, 5, 1)),
      occurrence('us-juneteenth', observedUs(year, 6, 19)),
      occurrence('us-independence', observedUs(year, 7, 4)),
      occurrence('us-labor', nthWeekday(year, 9, 1, 1)),
      occurrence('us-columbus', nthWeekday(year, 10, 1, 2)),
      occurrence('us-veterans', observedUs(year, 11, 11)),
      occurrence('us-thanksgiving', nthWeekday(year, 11, 4, 4)),
      occurrence('us-christmas', observedUs(year, 12, 25)),
    )
  }

  if (place === 'netherlands') {
    rows.push(
      occurrence('nl-new-year', iso(year, 1, 1)),
      occurrence('nl-good-friday', goodFriday),
      occurrence('nl-easter-sunday', iso(year, easter.month, easter.day)),
      occurrence('nl-easter-monday', easterMonday),
      occurrence('nl-kings-day', kingsDay(year)),
      ...(year % 5 === 0 ? [occurrence('nl-liberation-day', iso(year, 5, 5))] : []),
      occurrence('nl-ascension', ascension),
      occurrence('nl-whit-sunday', whitSunday),
      occurrence('nl-whit-monday', whitMonday),
      occurrence('nl-christmas', iso(year, 12, 25)),
      occurrence('nl-boxing-day', iso(year, 12, 26)),
    )
  }

  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key))
}

export function holidaysOnDate(
  date: string,
  citySlug: string | null | undefined,
): HolidayOccurrence[] {
  const year = Number(date.slice(0, 4))
  return holidaysForYear(year, citySlug).filter((holiday) => holiday.date === date)
}

export function holidayAppliesToCity(key: string, citySlug: string | null | undefined): boolean {
  const def = holidayByKey(key)
  if (!def) return false
  if (def.place === 'everywhere') return true
  return holidayPlaceForCity(citySlug) === def.place
}
