const STOPWORDS = new Set([
  'the',
  'and',
  'und',
  'der',
  'die',
  'das',
  'den',
  'von',
  'of',
  'for',
  'with',
  'from',
  'near',
  'circa',
])

export type LinkMatchSide = {
  title?: string | null
  slug?: string | null
  year?: number | null
}

export function significantTokens(value: string): string[] {
  const seen = new Set<string>()
  const tokens: string[] = []
  for (const raw of value.toLowerCase().split(/[^a-z0-9]+/)) {
    if (raw.length < 3 || STOPWORDS.has(raw) || seen.has(raw)) continue
    seen.add(raw)
    tokens.push(raw)
  }
  return tokens
}

/**
 * Title and slug tokens must overlap. A close year raises the score and never
 * suggests a match on its own — painting year and photo year often differ.
 */
export function linkMatchScore(left: LinkMatchSide, right: LinkMatchSide): number {
  const leftTokens = new Set(significantTokens(`${left.title ?? ''} ${left.slug ?? ''}`))
  const rightTokens = significantTokens(`${right.title ?? ''} ${right.slug ?? ''}`)
  const shared = rightTokens.filter((token) => leftTokens.has(token))
  if (shared.length === 0) return 0
  let score = shared.length * 2
  if (typeof left.year === 'number' && typeof right.year === 'number') {
    const gap = Math.abs(left.year - right.year)
    if (gap <= 5) score += 2
    else if (gap <= 15) score += 1
  }
  return score
}

export function rankLinkMatches<T>(
  source: LinkMatchSide,
  candidates: T[],
  read: (candidate: T) => LinkMatchSide,
  limit = 6,
): T[] {
  return candidates
    .map((candidate) => ({ candidate, score: linkMatchScore(source, read(candidate)) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.candidate)
}
