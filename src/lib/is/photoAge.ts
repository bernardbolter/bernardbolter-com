export type PhotoAge = {
  years: number
  months: number
  days: number
  exact: boolean
}

function parseExactDate(value: string | null | undefined): { year: number; month: number; day: number } | null {
  if (!value) return null
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (iso) {
    return { year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) }
  }
  return null
}

export function photoAge(opts: {
  approximateDate?: string | null
  approximateDateYear?: number | null
  dateFrom?: number | null
  asOf: { year: number; month: number; day: number }
}): PhotoAge | null {
  const exact = parseExactDate(opts.approximateDate)
  if (exact) {
    let years = opts.asOf.year - exact.year
    let months = opts.asOf.month - exact.month
    let days = opts.asOf.day - exact.day
    if (days < 0) {
      months -= 1
      const prevMonth = opts.asOf.month === 1 ? 12 : opts.asOf.month - 1
      const prevYear = opts.asOf.month === 1 ? opts.asOf.year - 1 : opts.asOf.year
      days += new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate()
    }
    if (months < 0) {
      years -= 1
      months += 12
    }
    return { years, months, days, exact: true }
  }

  const year = opts.approximateDateYear ?? opts.dateFrom
  if (year == null || !Number.isFinite(year)) return null
  return { years: opts.asOf.year - year, months: 0, days: 0, exact: false }
}
