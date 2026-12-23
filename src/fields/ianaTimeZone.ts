export function validateIanaTimeZone(value: unknown): true | string {
  if (value == null || value === '') return true
  if (typeof value !== 'string') return 'Use an IANA time zone, for example Europe/Berlin.'
  try {
    Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return 'Use an IANA time zone, for example Europe/Berlin.'
  }
}
