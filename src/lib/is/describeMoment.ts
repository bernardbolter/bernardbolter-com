import { holidayByKey } from './holidays'
import type { MomentRecord, Weekday } from './types'

const DAY_LABEL: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
}

const DAY_ORDER: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

function joinDays(days: Weekday[]): string {
  const ordered = DAY_ORDER.filter((day) => days.includes(day))
  if (ordered.length === 0) return ''
  if (ordered.length === 1) return DAY_LABEL[ordered[0]!]
  const consecutive = ordered.every((day, index) => {
    if (index === 0) return true
    return DAY_ORDER.indexOf(day) === DAY_ORDER.indexOf(ordered[index - 1]!) + 1
  })
  if (consecutive && ordered.length > 2) {
    return `${DAY_LABEL[ordered[0]!]} to ${DAY_LABEL[ordered[ordered.length - 1]!]}`
  }
  if (ordered.length === 2) return `${DAY_LABEL[ordered[0]!]} and ${DAY_LABEL[ordered[1]!]}`
  return `${ordered.slice(0, -1).map((day) => DAY_LABEL[day]).join(', ')} and ${DAY_LABEL[ordered[ordered.length - 1]!]}`
}

function monthName(month: number): string {
  return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1] ?? String(month)
}

export function describeMoment(moment: MomentRecord): string {
  const parts: string[] = []
  if (moment.days && moment.days.length > 0) parts.push(joinDays(moment.days))
  if (moment.timeRanges && moment.timeRanges.length > 0) {
    parts.push(moment.timeRanges.map((range) => `${range.from} to ${range.to}`).join(' and '))
  }
  if (moment.dateRanges && moment.dateRanges.length > 0) {
    parts.push(
      moment.dateRanges
        .map(
          (range) =>
            `${range.fromDay} ${monthName(range.fromMonth)} to ${range.toDay} ${monthName(range.toMonth)}`,
        )
        .join(', '),
    )
  }
  if (moment.dates && moment.dates.length > 0) {
    parts.push(
      moment.dates
        .map((row) => (typeof row === 'string' ? row.slice(0, 10) : String(row.date ?? '').slice(0, 10)))
        .filter(Boolean)
        .join(', '),
    )
  }
  if (moment.holidays && moment.holidays.length > 0) {
    parts.push(
      moment.holidays
        .map((key) => holidayByKey(key)?.name.en ?? key)
        .join(', '),
    )
  }
  if (moment.light && moment.light !== 'any') parts.push(moment.light)
  if (moment.specialDay) parts.push('special day')
  return parts.join(', ') || 'Any time'
}
