import { MEGACITIES_ROOT_SERIES_SLUG } from '@/lib/artOfficial/catalogScope'

type EditionRow = {
  seriesTierKey?: string | null
  available?: boolean | null
  isOriginalTier?: boolean | null
  [key: string]: unknown
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asEditionRows(value: unknown): EditionRow[] {
  return Array.isArray(value) ? (value as EditionRow[]) : []
}

function resolveSeriesSlug(
  data: Record<string, unknown>,
  prev: Record<string, unknown>,
): string | null {
  const fromData = typeof data.seriesSlug === 'string' ? data.seriesSlug.trim() : ''
  if (fromData) return fromData
  const fromPrev = typeof prev.seriesSlug === 'string' ? prev.seriesSlug.trim() : ''
  return fromPrev || null
}

/**
 * Keep Megacities printAvailable / hasEditions / full-size isOriginalTier aligned with
 * megacities.print.editions[] so flags cannot contradict the rows.
 */
export function syncMegacitiesEditionFlags(
  data: Record<string, unknown>,
  prev: Record<string, unknown> = {},
): void {
  if (resolveSeriesSlug(data, prev) !== MEGACITIES_ROOT_SERIES_SLUG) return

  const prevMegacities = asObject(prev.megacities)
  const nextMegacities = {
    ...prevMegacities,
    ...asObject(data.megacities),
  }
  const prevPrint = asObject(prevMegacities.print)
  const dataPrint = asObject(asObject(data.megacities).print)
  const print = {
    ...prevPrint,
    ...dataPrint,
  }

  const editionsSource =
    'editions' in dataPrint
      ? dataPrint.editions
      : 'editions' in print
        ? print.editions
        : prevPrint.editions

  const editions = asEditionRows(editionsSource).map((row) => {
    if (row?.seriesTierKey?.trim() === 'full-size') {
      return { ...row, isOriginalTier: true }
    }
    return row
  })

  const anyAvailable = editions.some((row) => row?.available !== false)

  print.editions = editions
  print.printAvailable = editions.length > 0 && anyAvailable
  nextMegacities.print = print
  data.megacities = nextMegacities
  data.hasEditions = editions.length > 0 ? 'limited' : 'none'
}
