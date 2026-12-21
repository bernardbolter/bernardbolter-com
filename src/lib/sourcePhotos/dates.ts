import { parseApproximateDateYear } from '@/hooks/artworkAch'
import { cleanCommonsDate } from '@/lib/sourcePhotos/commons'
import { stripWikidataDateNoise } from '@/lib/sourcePhotos/wikidataDateNoise'

export type DatePrecision = 'exact-year' | 'circa' | 'range' | 'decade'

export type ParsedPhotoDate = {
  dateFrom: number | null
  dateTo: number | null
  datePrecision: DatePrecision | null
}

function yearsIn(input: string): number[] {
  const matches = input.match(/(\d{4})/g)
  if (!matches) return []
  return matches
    .map((value) => parseInt(value, 10))
    .filter((year) => Number.isFinite(year) && year >= 1 && year <= 9999)
}

/**
 * Fill dateFrom / dateTo / datePrecision from a free-form approximateDate.
 * Reuses parseApproximateDateYear for the earliest year.
 */
export function parsePhotoDatePrecision(input: unknown): ParsedPhotoDate {
  if (typeof input !== 'string' || !input.trim()) {
    return { dateFrom: null, dateTo: null, datePrecision: null }
  }
  const text = stripWikidataDateNoise(cleanCommonsDate(input) ?? input.trim())
  const years = yearsIn(text)
  const earliest = parseApproximateDateYear(text)
  if (earliest == null || years.length === 0) {
    return { dateFrom: null, dateTo: null, datePrecision: null }
  }

  const decade = text.match(/\b(\d{3})0s\b/i)
  if (decade) {
    const start = parseInt(decade[1], 10) * 10
    return { dateFrom: start, dateTo: start + 9, datePrecision: 'decade' }
  }

  const unique = [...new Set(years)].sort((a, b) => a - b)
  const circa = /\b(c\.?|ca\.?|circa|about|around)\b/i.test(text)
  if (unique.length >= 2 || /[–—-]/.test(text) && unique.length >= 2) {
    return {
      dateFrom: unique[0],
      dateTo: unique[unique.length - 1],
      datePrecision: 'range',
    }
  }
  if (circa) {
    return { dateFrom: earliest, dateTo: earliest, datePrecision: 'circa' }
  }
  return { dateFrom: earliest, dateTo: earliest, datePrecision: 'exact-year' }
}

export function formatPhotoYearText(args: {
  approximateDate?: string | null
  dateFrom?: number | null
  dateTo?: number | null
  datePrecision?: string | null
  approximateDateYear?: number | null
}): string {
  if (typeof args.approximateDate === 'string' && args.approximateDate.trim()) {
    return args.approximateDate.trim()
  }
  if (args.datePrecision === 'decade' && args.dateFrom != null) {
    return `${args.dateFrom}s`
  }
  if (args.datePrecision === 'range' && args.dateFrom != null && args.dateTo != null) {
    return `${args.dateFrom}–${args.dateTo}`
  }
  if (args.datePrecision === 'circa' && args.dateFrom != null) {
    return `c. ${args.dateFrom}`
  }
  if (args.dateFrom != null) return String(args.dateFrom)
  if (args.approximateDateYear != null) return String(args.approximateDateYear)
  return ''
}
