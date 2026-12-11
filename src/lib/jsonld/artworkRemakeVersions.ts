import { buildRemakeVersionDisplayItems } from '@/lib/artwork/remakeVersionsDisplay'
import { parseRemakeLocalId } from '@/lib/artwork/remakeVersions'
import type { Artwork } from '@/payload-types'

function remakeRowHasOwnSize(
  row: NonNullable<Artwork['remakeVersions']>[number] | undefined,
): boolean {
  if (!row) return false
  return (
    row.widthWhole != null ||
    row.heightWhole != null ||
    Boolean(row.widthFraction?.trim()) ||
    Boolean(row.heightFraction?.trim())
  )
}

/** schema.org QuantitativeValue in CMT — mirrors buildArtworkJsonLd parent dims. */
function dimensionQuantitativeValue(
  whole: number | null | undefined,
  unit: Artwork['dimensionUnit'],
): Record<string, unknown> | undefined {
  if (whole == null || Number.isNaN(Number(whole))) return undefined
  const value = unit === 'in' ? Math.round(Number(whole) * 2.54 * 100) / 100 : Number(whole)
  return {
    '@type': 'QuantitativeValue',
    value,
    unitCode: 'CMT',
  }
}

/**
 * Project remakeVersions as schema.org workExample entries (D7).
 * Uses workExample / exampleOfWork — not hasPart (reserved for triptych components).
 * All versions included; highest position = current (primaryImage still max vN).
 * Never emits private remake fields (currentLocation, ownershipHistory, notes).
 */
export function buildArtworkRemakeWorkExamples(
  artwork: Artwork,
  baseUrl: string,
): Array<Record<string, unknown>> | null {
  const items = buildRemakeVersionDisplayItems(artwork)
  if (items.length === 0) return null

  const slug = artwork.slug?.trim()
  if (!slug) return null
  const workId = `${baseUrl.replace(/\/$/, '')}/${slug}`
  const rows = Array.isArray(artwork.remakeVersions) ? artwork.remakeVersions : []

  return items.map((item, index) => {
    const position = parseRemakeLocalId(item.localId) ?? index + 1
    const row = rows.find((r) => r.localId?.trim() === item.localId)

    const example: Record<string, unknown> = {
      '@type': 'VisualArtwork',
      '@id': `${workId}#${item.localId}`,
      exampleOfWork: { '@id': workId },
      version: item.localId,
      position,
      image: item.galleryImage.magnifyUrl || item.galleryImage.url,
    }

    if (item.yearLabel) example.dateCreated = item.yearLabel
    if (item.mediumLabel) example.artMedium = item.mediumLabel

    if (remakeRowHasOwnSize(row)) {
      const width = dimensionQuantitativeValue(row?.widthWhole, artwork.dimensionUnit)
      const height = dimensionQuantitativeValue(row?.heightWhole, artwork.dimensionUnit)
      if (width) example.width = width
      if (height) example.height = height
    }

    if (item.catalogueNumber) {
      example.identifier = {
        '@type': 'PropertyValue',
        propertyID: 'art-official:catalogueNumber',
        value: item.catalogueNumber,
      }
    }

    return example
  })
}
