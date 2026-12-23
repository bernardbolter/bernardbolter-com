/**
 * `{place}` is the artwork title without its years.
 * "Hallesches Tor . 1894" → "Hallesches Tor"
 */
export function placeNameFromTitle(title: string | null | undefined): string {
  if (!title) return ''
  return title
    .replace(
      /\s*[.·]?\s*\d{4}(?:\s*[-–]\s*\d{4}){0,3}\s*$/u,
      '',
    )
    .replace(/\s*[.·]\s*$/u, '')
    .trim()
}

export function resolvePlaceName(opts: {
  override?: string | null
  title?: string | null
}): string {
  const override = opts.override?.trim()
  if (override) return override
  return placeNameFromTitle(opts.title)
}

const NOT_A_PLACE_SERIES = new Set(['mediums-of-war'])
const NOT_A_PLACE_TITLES = new Set(['World War One', 'World War Two', 'Vietnam War in Video Stills'])

/** War paintings are not places. An explicit placeName override still counts. */
export function titleIsPlace(opts: {
  title?: string | null
  seriesSlug?: string | null
  override?: string | null
}): boolean {
  if (opts.override?.trim()) return true
  if (opts.seriesSlug && NOT_A_PLACE_SERIES.has(opts.seriesSlug)) return false
  const title = opts.title?.trim() ?? ''
  if (NOT_A_PLACE_TITLES.has(title)) return false
  return Boolean(placeNameFromTitle(title))
}
