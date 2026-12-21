import type { Payload } from 'payload'

import type { Artwork, User } from '@/payload-types'

import { colorfulFactColumnExists } from '@/lib/studio/colorfulFactColumn'

export async function loadArtworkForStudioEdit(
  payload: Payload,
  user: User,
  id: number,
): Promise<Artwork> {
  const hasColumn = await colorfulFactColumnExists(payload)
  if (hasColumn) {
    return payload.findByID({
      collection: 'artworks',
      id,
      depth: 2,
      locale: 'en',
      overrideAccess: false,
      user,
    })
  }

  return payload.findByID({
    collection: 'artworks',
    id,
    depth: 2,
    locale: 'en',
    overrideAccess: false,
    user,
    select: {
      title: true,
      yearCreated: true,
      series: true,
      medium: true,
      status: true,
      finalReferenceImage: true,
      timelapseFile: true,
      locationCreated: true,
      ach: {
        sourcePhotoLinks: true,
        sourcePhotograph: true,
        sourcePhotographs: true,
        location: {
          keyHistoricalDates: true,
          wikipediaUrl: true,
        },
        mapAndTour: true,
        neighborhoodCommission: {
          revisitedSubjectAvailable: true,
        },
      },
    },
  }) as Promise<Artwork>
}
