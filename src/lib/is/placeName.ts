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
