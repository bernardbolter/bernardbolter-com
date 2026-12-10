import { buildRemakeVersionDisplayItems } from '@/lib/artwork/remakeVersionsDisplay'
import { parseRemakeLocalId } from '@/lib/artwork/remakeVersions'
import type { Artwork } from '@/payload-types'

/**
 * Project remakeVersions as schema.org hasPart entries (no new art-official: terms).
 * Current remake is still the parent VisualArtwork.image (max vN → primaryImage).
 * Empty / single-absent remakeVersions → null (omit).
 */
export function buildArtworkRemakeHasPart(
  artwork: Artwork,
): Array<Record<string, unknown>> | null {
  const items = buildRemakeVersionDisplayItems(artwork)
  if (items.length === 0) return null

  return items.map((item, index) => {
    const part: Record<string, unknown> = {
      '@type': 'VisualArtwork',
      alternateName: item.localId,
      position: parseRemakeLocalId(item.localId) ?? index + 1,
      image: item.galleryImage.magnifyUrl || item.galleryImage.url,
    }
    if (item.yearLabel) part.dateCreated = item.yearLabel
    if (item.mediumLabel) part.artMedium = item.mediumLabel
    if (item.catalogueNumber) {
      part.identifier = {
        '@type': 'PropertyValue',
        propertyID: 'art-official:catalogueNumber',
        value: item.catalogueNumber,
      }
    }
    return part
  })
}
