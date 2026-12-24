import { WEEKDAYS, type LocalClock, type Weekday } from './types'

const WEEKDAY_FROM_SHORT: Record<string, Weekday> = {
  Mon: 'mon',
  Tue: 'tue',
  Wed: 'wed',
  Thu: 'thu',
  Fri: 'fri',
  Sat: 'sat',
  Sun: 'sun',
}

export function localClock(instant: Date, timeZone: string): LocalClock {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant)

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ''

  const weekday = WEEKDAY_FROM_SHORT[read('weekday')] ?? 'mon'
  const year = Number(read('year'))
  const month = Number(read('month'))
  const day = Number(read('day'))
  const hour = Number(read('hour'))
  const minute = Number(read('minute'))
  const date = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`

  return {
    year,
    month,
    day,
    hour,
    minute,
    weekday,
    date,
    time,
    minutes: hour * 60 + minute,
  }
}

export function parseHhMm(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim())
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return null
  return hour * 60 + minute
}

export function timeInRange(minutes: number, from: string, to: string): boolean {
  const start = parseHhMm(from)
  const end = parseHhMm(to)
  if (start == null || end == null) return false
  if (start === end) return true
  if (start < end) return minutes >= start && minutes < end
  return minutes >= start || minutes < end
}

export function monthDayValue(month: number, day: number): number {
  return month * 32 + day
}

export function dateInMonthDayRange(
  month: number,
  day: number,
  fromMonth: number,
  fromDay: number,
  toMonth: number,
  toDay: number,
): boolean {
  const current = monthDayValue(month, day)
  const start = monthDayValue(fromMonth, fromDay)
  const end = monthDayValue(toMonth, toDay)
  if (start <= end) return current >= start && current <= end
  return current >= start || current <= end
}

export function isWeekday(value: string): value is Weekday {
  return (WEEKDAYS as readonly string[]).includes(value)
}
