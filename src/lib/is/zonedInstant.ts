import { localClock } from './localClock'

/** Find the UTC instant for a civil date and time in an IANA zone. */
export function instantFromLocal(date: string, time: string, timeZone: string): Date {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  let guess = Date.UTC(year!, month! - 1, day!, hour!, minute!, 0)
  for (let i = 0; i < 4; i += 1) {
    const clock = localClock(new Date(guess), timeZone)
    const wanted = Date.UTC(year!, month! - 1, day!, hour!, minute!, 0)
    const got = Date.UTC(clock.year, clock.month - 1, clock.day, clock.hour, clock.minute, 0)
    guess += wanted - got
  }
  return new Date(guess)
}
