import { holidaysOnDate, holidayAppliesToCity } from './holidays'
import { relationIds } from './ids'
import { dateInMonthDayRange, timeInRange } from './localClock'
import { momentPlaceMatches } from './places'
import type { LightOption, LocalClock, MomentRecord, Weekday } from './types'

export type MomentMatch = {
  matched: boolean
  special: boolean
  precise: boolean
}

function exactDates(moment: MomentRecord): string[] {
  if (!Array.isArray(moment.dates)) return []
  return moment.dates
    .map((row) => {
      if (typeof row === 'string') return row.slice(0, 10)
      if (row && typeof row === 'object' && row.date) return String(row.date).slice(0, 10)
      return ''
    })
    .filter(Boolean)
}

export function matchMoment(opts: {
  moment: MomentRecord | null
  local: LocalClock
  light: 'light' | 'dark'
  citySlug?: string | null
  paintingChain: string[]
  onlyDays?: Weekday[] | null
  lineLight?: LightOption | null
}): MomentMatch {
  const { moment, local, light, citySlug, paintingChain } = opts
  const days = (opts.onlyDays && opts.onlyDays.length > 0 ? opts.onlyDays : moment?.days) ?? []
  if (days.length > 0 && !days.includes(local.weekday)) {
    return { matched: false, special: false, precise: false }
  }

  const ranges = moment?.timeRanges ?? []
  if (ranges.length > 0 && !ranges.some((range) => timeInRange(local.minutes, range.from, range.to))) {
    return { matched: false, special: false, precise: false }
  }

  const dateRanges = moment?.dateRanges ?? []
  const dates = moment ? exactDates(moment) : []
  const holidays = (moment?.holidays ?? []).filter((key) => holidayAppliesToCity(key, citySlug))
  const hasCalendar = dateRanges.length > 0 || dates.length > 0 || holidays.length > 0
  let calendarHit = !hasCalendar
  let special = Boolean(moment?.specialDay)
  if (hasCalendar) {
    const rangeHit = dateRanges.some((range) =>
      dateInMonthDayRange(
        local.month,
        local.day,
        range.fromMonth,
        range.fromDay,
        range.toMonth,
        range.toDay,
      ),
    )
    const dateHit = dates.includes(local.date)
    const todayHolidays = holidaysOnDate(local.date, citySlug).map((holiday) => holiday.key)
    const holidayHit = holidays.some((key) => todayHolidays.includes(key))
    calendarHit = rangeHit || dateHit || holidayHit
    if (dateHit || holidayHit) special = true
  }

  if (!calendarHit) return { matched: false, special: false, precise: false }

  if (moment && !momentPlaceMatches(relationIds(moment.places), paintingChain)) {
    return { matched: false, special: false, precise: false }
  }

  const momentLight = moment?.light ?? 'any'
  if (momentLight !== 'any' && momentLight !== light) {
    return { matched: false, special: false, precise: false }
  }
  const lineLight = opts.lineLight ?? 'any'
  if (lineLight !== 'any' && lineLight !== light) {
    return { matched: false, special: false, precise: false }
  }

  const precise = ranges.length > 0 || days.length > 0
  return { matched: true, special, precise }
}
