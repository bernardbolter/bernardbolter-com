import type { UIFieldServerComponent } from 'payload'

import { firstMainPhotoId, sourcePhotoLinksFromAch } from '@/lib/sourcePhotos/links'
import {
  artworkIdFromStop,
  missingStopLabels,
  missingStopParts,
} from '@/lib/tours/stops'

export const TourStopReadinessField: UIFieldServerComponent = async ({ data, req }) => {
  const stops = Array.isArray(data?.stops) ? data.stops : []
  if (stops.length === 0) {
    return <p>Add stops to see what each one still needs.</p>
  }

  const rows = []
  for (const [index, stop] of stops.entries()) {
    const artworkId = artworkIdFromStop(stop)
    if (artworkId == null || !req?.payload) {
      rows.push({ index, title: `Stop ${index + 1}`, missing: ['painting'] })
      continue
    }

    const artwork = (await req.payload.findByID({
      collection: 'artworks',
      id: artworkId,
      depth: 0,
      overrideAccess: true,
      select: {
        title: true,
        ach: {
          mapAndTour: { lat: true, lng: true, tourStopCopy: true },
          sourcePhotoLinks: { photo: true, role: true },
          location: { keyHistoricalDates: { year: true } },
        },
      },
    })) as unknown as Record<string, unknown>

    const ach = (artwork.ach ?? {}) as Record<string, unknown>
    const map = (ach.mapAndTour ?? {}) as Record<string, unknown>
    const location = (ach.location ?? {}) as Record<string, unknown>
    const dates = Array.isArray(location.keyHistoricalDates) ? location.keyHistoricalDates.length : 0
    const photoId = firstMainPhotoId(sourcePhotoLinksFromAch(ach))
    let photo: Record<string, unknown> | null = null
    if (photoId != null) {
      photo = (await req.payload.findByID({
        collection: 'source-photos',
        id: photoId,
        depth: 0,
        overrideAccess: true,
        select: {
          approximateDate: true,
          approximateDateYear: true,
          objectLat: true,
          objectLng: true,
        },
      })) as unknown as Record<string, unknown>
    }

    const missing = missingStopLabels(
      missingStopParts({
        paintingLat: typeof map.lat === 'number' ? map.lat : null,
        paintingLng: typeof map.lng === 'number' ? map.lng : null,
        photoId,
        photoLat: typeof photo?.objectLat === 'number' ? photo.objectLat : null,
        photoLng: typeof photo?.objectLng === 'number' ? photo.objectLng : null,
        photoYear: typeof photo?.approximateDate === 'string' ? photo.approximateDate : null,
        photoYearNumber: typeof photo?.approximateDateYear === 'number' ? photo.approximateDateYear : null,
        tourStopCopy: map.tourStopCopy,
        dateCount: dates,
      }),
    )

    rows.push({
      index,
      title: typeof artwork.title === 'string' ? artwork.title : `Painting ${artworkId}`,
      missing,
    })
  }

  return (
    <div>
      <p>Missing pieces warn. They do not stop saving.</p>
      <ul>
        {rows.map((row) => (
          <li key={`${row.index}-${row.title}`}>
            {row.index + 1}. {row.title}: {row.missing.length === 0 ? 'ready' : `missing ${row.missing.join(', ')}`}
          </li>
        ))}
      </ul>
    </div>
  )
}
