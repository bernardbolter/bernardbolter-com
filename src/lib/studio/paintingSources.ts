import type { Artwork, ImageCaptureTechnology, Media, Neighbourhood, SourcePhoto } from '@/payload-types'

import { cityRelationName } from '@/lib/sourcePhotos/cityRelation'
import { resolveMediaUrl } from '@/lib/studio/media'
import { webImageDisplayUrl } from '@/lib/studio/sourcePhotos'

function photoOption(photo: SourcePhoto) {
  const neighbourhood =
    photo.neighbourhood && typeof photo.neighbourhood === 'object'
      ? ((photo.neighbourhood as Neighbourhood).name as string | undefined) ?? null
      : null
  const capture =
    photo.imageCaptureType && typeof photo.imageCaptureType === 'object'
      ? ((photo.imageCaptureType as ImageCaptureTechnology).name as string | undefined) ??
        ((photo.imageCaptureType as { title?: string }).title ?? null)
      : null
  return {
    id: photo.id,
    title: typeof photo.title === 'string' ? photo.title : `Photo ${photo.id}`,
    city: cityRelationName(photo.city) ?? (typeof photo.city === 'string' ? photo.city : null),
    neighbourhood,
    approximateDateYear: photo.dateFrom ?? photo.approximateDateYear ?? null,
    captureLabel: capture,
    thumbnail: webImageDisplayUrl(photo),
  }
}

export function paintingSourceView(artwork: Artwork, colorfulFactReady: boolean) {
  const linkedRaw = artwork.ach?.sourcePhotoLinks
  const linked = Array.isArray(linkedRaw)
    ? linkedRaw
        .map((item) => {
          const photo = item?.photo
          if (!photo || typeof photo !== 'object') return null
          return {
            ...photoOption(photo as SourcePhoto),
            role: (item.role ?? 'main') as 'main' | 'secondary' | 'reference',
          }
        })
        .filter(
          (
            item,
          ): item is ReturnType<typeof photoOption> & {
            role: 'main' | 'secondary' | 'reference'
          } => item != null,
        )
    : []

  const dates = (artwork.ach?.location?.keyHistoricalDates ?? []).map((row) => ({
    year: row.year,
    event: typeof row.event === 'string' ? row.event : '',
    wikiLink: row.wikiLink ?? '',
  }))

  const legacy = artwork.ach?.sourcePhotograph?.sourceImage
  const legacyImageUrl =
    legacy && typeof legacy === 'object' ? resolveMediaUrl(legacy as Media) : null

  const colorfulFact =
    colorfulFactReady && typeof (artwork.ach?.location as { colorfulFact?: unknown } | undefined)?.colorfulFact === 'string'
      ? ((artwork.ach?.location as { colorfulFact?: string }).colorfulFact ?? '')
      : ''

  return {
    artworkId: artwork.id,
    yearCreated: artwork.yearCreated ?? null,
    linked,
    dates,
    colorfulFact,
    colorfulFactReady,
    legacyImageUrl,
  }
}
