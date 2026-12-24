export const IS_SENTENCE_BLANKS = {
  openingLight: ['place', 'time'],
  openingDark: ['place', 'time'],
  yearsSince: ['years'],
  yearsSinceExact: ['years', 'months', 'days'],
  statusAvailable: [],
  statusSold: [],
  statusSoldAgain: [],
} as const

export type IsSentenceKey = keyof typeof IS_SENTENCE_BLANKS

export const DEFAULT_IS_SENTENCES: Record<IsSentenceKey, { en: string; de: string }> = {
  openingLight: { en: '{place}, {time}.', de: '{place}, {time}.' },
  openingDark: { en: '{place}, {time} and dark.', de: '{place}, {time} und dunkel.' },
  yearsSince: {
    en: '{years} years since this photograph.',
    de: '{years} Jahre seit dieser Fotografie.',
  },
  yearsSinceExact: {
    en: '{years} years, {months} months and {days} days since this photograph.',
    de: '{years} Jahre, {months} Monate und {days} Tage seit dieser Fotografie.',
  },
  statusAvailable: { en: 'This painting is available.', de: 'Dieses Gemälde ist verfügbar.' },
  statusSold: { en: 'This painting is sold.', de: 'Dieses Gemälde ist verkauft.' },
  statusSoldAgain: {
    en: 'This painting is sold. The photograph can be painted again.',
    de: 'Dieses Gemälde ist verkauft. Die Fotografie kann wieder gemalt werden.',
  },
}

const BLANK_RE = /\{([a-zA-Z]+)\}/g

export function unknownBlanks(key: IsSentenceKey, text: string): string[] {
  const allowed = new Set<string>(IS_SENTENCE_BLANKS[key])
  const unknown: string[] = []
  for (const match of text.matchAll(BLANK_RE)) {
    const name = match[1]!
    if (!allowed.has(name) && !unknown.includes(name)) unknown.push(name)
  }
  return unknown
}

export function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(BLANK_RE, (_, name: string) =>
    values[name] == null ? `{${name}}` : String(values[name]),
  )
}

export function localizedText(
  value: unknown,
  locale: 'en' | 'de',
): { text: string; fallbackFromEnglish: boolean } {
  if (typeof value === 'string') return { text: value, fallbackFromEnglish: false }
  if (value && typeof value === 'object') {
    const record = value as { en?: string | null; de?: string | null }
    if (locale === 'de') {
      const de = record.de?.trim()
      if (de) return { text: de, fallbackFromEnglish: false }
      return { text: record.en?.trim() ?? '', fallbackFromEnglish: Boolean(record.en?.trim()) }
    }
    return { text: record.en?.trim() || record.de?.trim() || '', fallbackFromEnglish: false }
  }
  return { text: '', fallbackFromEnglish: false }
}
