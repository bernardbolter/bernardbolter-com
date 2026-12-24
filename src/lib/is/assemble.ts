import { fillTemplate, localizedText, DEFAULT_IS_SENTENCES, type IsSentenceKey } from './sentences'
import { photoAge } from './photoAge'
import { resolvePlaceName, titleIsPlace } from './placeName'
import type { LocalClock } from './types'

export type IsSentenceTemplates = Partial<Record<IsSentenceKey, unknown>>

export type AssembledIs = {
  opening: string | null
  years: string | null
  now: string | null
  status: string | null
  fallbackFromEnglish: boolean
}

function templateText(
  templates: IsSentenceTemplates,
  key: IsSentenceKey,
  locale: 'en' | 'de',
): { text: string; fallbackFromEnglish: boolean } {
  const raw = templates[key]
  const resolved =
    raw == null || raw === '' ? { text: '', fallbackFromEnglish: false } : localizedText(raw, locale)
  if (!resolved.text) {
    return localizedText(DEFAULT_IS_SENTENCES[key], locale)
  }
  return resolved
}

export function statusSentenceKey(
  availabilityStatus: string | null | undefined,
  revisitedSubjectAvailable: boolean,
): IsSentenceKey | null {
  if (availabilityStatus === 'sold' && revisitedSubjectAvailable) return 'statusSoldAgain'
  if (availabilityStatus === 'sold') return 'statusSold'
  if (availabilityStatus === 'available' || availabilityStatus === 'original-available') {
    return 'statusAvailable'
  }
  return null
}

export function assembleIsSentences(opts: {
  locale: 'en' | 'de'
  templates: IsSentenceTemplates
  title?: string | null
  seriesSlug?: string | null
  placeOverride?: unknown
  local: LocalClock
  light: 'light' | 'dark'
  photo?: {
    approximateDate?: string | null
    approximateDateYear?: number | null
    dateFrom?: number | null
  } | null
  availabilityStatus?: string | null
  revisitedSubjectAvailable?: boolean | null
  nowText?: unknown
}): AssembledIs {
  let fallbackFromEnglish = false
  const place = localizedText(opts.placeOverride, opts.locale)
  if (place.fallbackFromEnglish) fallbackFromEnglish = true
  const placeName = resolvePlaceName({
    override: place.text,
    title: opts.title,
  })

  let opening: string | null = null
  if (
    titleIsPlace({
      title: opts.title,
      seriesSlug: opts.seriesSlug,
      override: place.text,
    })
  ) {
    const openingKey = opts.light === 'dark' ? 'openingDark' : 'openingLight'
    const openingTpl = templateText(opts.templates, openingKey, opts.locale)
    if (openingTpl.fallbackFromEnglish) fallbackFromEnglish = true
    opening = fillTemplate(openingTpl.text, { place: placeName, time: opts.local.time })
  }

  let years: string | null = null
  const age = opts.photo
    ? photoAge({
        approximateDate: opts.photo.approximateDate,
        approximateDateYear: opts.photo.approximateDateYear,
        dateFrom: opts.photo.dateFrom,
        asOf: opts.local,
      })
    : null
  if (age) {
    const key = age.exact ? 'yearsSinceExact' : 'yearsSince'
    const tpl = templateText(opts.templates, key, opts.locale)
    if (tpl.fallbackFromEnglish) fallbackFromEnglish = true
    years = fillTemplate(tpl.text, { years: age.years, months: age.months, days: age.days })
  }

  let now: string | null = null
  if (opts.nowText != null) {
    const line = localizedText(opts.nowText, opts.locale)
    if (line.fallbackFromEnglish) fallbackFromEnglish = true
    now = line.text || null
  }

  let status: string | null = null
  const statusKey = statusSentenceKey(opts.availabilityStatus, opts.revisitedSubjectAvailable === true)
  if (statusKey) {
    const tpl = templateText(opts.templates, statusKey, opts.locale)
    if (tpl.fallbackFromEnglish) fallbackFromEnglish = true
    status = tpl.text
  }

  return { opening, years, now, status, fallbackFromEnglish }
}
