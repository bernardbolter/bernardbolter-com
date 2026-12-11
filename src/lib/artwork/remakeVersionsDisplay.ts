import { getArtworkSizeInput, resolveCatalogueImageAlt } from '@/lib/artwork/catalogueIdentity'
import { galleryImageFromMedia, type ArtworkGalleryImage } from '@/lib/artwork/artworkGalleryImages'
import type { Layer0SizeInput } from '@/lib/artwork/layer0HeroProps'
import { resolveMediumLabel } from '@/lib/artwork/mediumVocabulary'
import {
  parseRemakeLocalId,
  resolveCurrentRemakeVersion,
  type RemakeVersionLike,
} from '@/lib/artwork/remakeVersions'
import type { Artwork } from '@/payload-types'

export type RemakeVersionDisplayItem = {
  localId: string
  isCurrent: boolean
  yearLabel: string
  mediumLabel: string
  catalogueNumber: string | null
  sizeInput: Layer0SizeInput | null
  thumbUrl: string
  galleryImage: ArtworkGalleryImage
}

type RemakeRow = NonNullable<Artwork['remakeVersions']>[number]

function remakeYearLabel(row: RemakeRow, artwork: Artwork): string {
  if (typeof row.yearCompleted === 'number' && Number.isFinite(row.yearCompleted)) {
    return String(row.yearCompleted)
  }
  if (typeof artwork.yearCreated === 'number') return String(artwork.yearCreated)
  return ''
}

function remakeSizeInput(row: RemakeRow, artwork: Artwork): Layer0SizeInput | null {
  const hasRemakeSize =
    row.widthWhole != null ||
    row.heightWhole != null ||
    Boolean(row.widthFraction?.trim()) ||
    Boolean(row.heightFraction?.trim())
  if (hasRemakeSize) {
    return getArtworkSizeInput({
      measurementType: artwork.measurementType,
      dimensionUnit: artwork.dimensionUnit,
      widthWhole: row.widthWhole,
      widthFraction: row.widthFraction,
      heightWhole: row.heightWhole,
      heightFraction: row.heightFraction,
      widthMm: null,
      heightMm: null,
      widthPx: null,
      heightPx: null,
    })
  }
  return getArtworkSizeInput(artwork)
}

/** All remake versions newest-last (v1…vN), slim props for the record-column rail. */
export function buildRemakeVersionDisplayItems(
  artwork: Artwork,
  options: { artistName?: string | null } = {},
): RemakeVersionDisplayItem[] {
  const rows = Array.isArray(artwork.remakeVersions) ? artwork.remakeVersions : []
  if (rows.length === 0) return []

  const current = resolveCurrentRemakeVersion(rows as RemakeVersionLike[])
  const currentLocalId = current?.localId?.trim() ?? null

  const items: RemakeVersionDisplayItem[] = []
  for (const row of rows) {
    const localId = row.localId?.trim()
    if (!localId || parseRemakeLocalId(localId) == null) continue
    const alt = resolveCatalogueImageAlt(artwork, {
      artistName: options.artistName,
      remakeLocalId: localId,
    })
    const galleryImage = galleryImageFromMedia(row.image, alt)
    if (!galleryImage) continue

    items.push({
      localId,
      isCurrent: currentLocalId === localId,
      yearLabel: remakeYearLabel(row, artwork),
      mediumLabel: resolveMediumLabel({
        medium: (row.medium?.trim() || artwork.medium) as Artwork['medium'],
        mediumOther: artwork.mediumOther,
      }),
      catalogueNumber: row.catalogueNumber?.trim() || null,
      sizeInput: remakeSizeInput(row, artwork),
      thumbUrl: galleryImage.url,
      galleryImage,
    })
  }

  items.sort((a, b) => (parseRemakeLocalId(a.localId) ?? 0) - (parseRemakeLocalId(b.localId) ?? 0))
  return items
}
