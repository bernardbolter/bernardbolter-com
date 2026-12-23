export type HistoricalDateRow = {
  year?: number | null
  event?: string | null
  wikiLink?: string | null
  sourceUrl?: string | null
  sourceName?: string | null
  kind?: string | null
  sourceType?: string | null
  singleSource?: boolean | null
}

/** Public readers use sourceUrl when present; otherwise the existing wikiLink. */
export function historicalDateSourceUrl(row: HistoricalDateRow | null | undefined): string | null {
  const sourceUrl = typeof row?.sourceUrl === 'string' ? row.sourceUrl.trim() : ''
  if (sourceUrl) return sourceUrl
  const wikiLink = typeof row?.wikiLink === 'string' ? row.wikiLink.trim() : ''
  return wikiLink || null
}
