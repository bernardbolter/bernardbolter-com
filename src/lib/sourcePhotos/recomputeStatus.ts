import type { Payload, PayloadRequest } from 'payload'

import { relationId } from '@/lib/sourcePhotos/fits'
import {
  photoIdsFromLinks,
  roleForPhoto,
  sourcePhotoLinksFromAch,
} from '@/lib/sourcePhotos/links'
import {
  computeSourcePhotoStatus,
  type LinkedArtworkForStatus,
} from '@/lib/sourcePhotos/status'

export async function linkedArtworksForPhoto(
  payload: Payload,
  photoId: number,
  req?: PayloadRequest,
): Promise<LinkedArtworkForStatus[]> {
  const found = await payload.find({
    collection: 'artworks',
    where: { 'ach.sourcePhotoLinks.photo': { equals: photoId } },
    depth: 0,
    limit: 200,
    pagination: false,
    overrideAccess: true,
    req,
  })

  return found.docs.map((artwork) => {
    const links = sourcePhotoLinksFromAch(artwork.ach)
    return {
      id: artwork.id as number,
      title: typeof artwork.title === 'string' ? artwork.title : null,
      role: roleForPhoto(links, photoId) ?? 'secondary',
      revisitedSubjectAvailable: Boolean(
        artwork.ach &&
          typeof artwork.ach === 'object' &&
          (artwork.ach as { neighborhoodCommission?: { revisitedSubjectAvailable?: boolean } })
            .neighborhoodCommission?.revisitedSubjectAvailable,
      ),
    }
  })
}

export async function recomputeSourcePhotoStatus(
  payload: Payload,
  photoId: number,
  req?: PayloadRequest,
): Promise<void> {
  const photo = await payload.findByID({
    collection: 'source-photos',
    id: photoId,
    depth: 0,
    overrideAccess: true,
    req,
  })
  const linked = await linkedArtworksForPhoto(payload, photoId, req)
  const computed = computeSourcePhotoStatus({
    holdState:
      photo.hold && typeof photo.hold === 'object'
        ? ((photo.hold as { state?: string | null }).state ?? 'none')
        : 'none',
    holdUntil:
      photo.hold && typeof photo.hold === 'object'
        ? (photo.hold as { until?: unknown }).until
        : null,
    linked,
  })
  if (photo.status === computed.status) return
  await payload.update({
    collection: 'source-photos',
    id: photoId,
    data: { status: computed.status },
    overrideAccess: true,
    req,
    context: { skipSourcePhotoStatus: true, skipSourcePhotoDerivatives: true },
  })
}

export async function recomputeStatusesForPhotoIds(
  payload: Payload,
  ids: number[],
  req?: PayloadRequest,
): Promise<void> {
  for (const id of [...new Set(ids)]) {
    await recomputeSourcePhotoStatus(payload, id, req)
  }
}

export function photoIdsFromArtwork(doc: { ach?: unknown } | null | undefined): number[] {
  return photoIdsFromLinks(sourcePhotoLinksFromAch(doc?.ach))
}

export function relationIds(value: unknown): number[] {
  if (!Array.isArray(value)) {
    const id = relationId(value)
    return id != null ? [id] : []
  }
  return value.map((item) => relationId(item)).filter((id): id is number => id != null)
}
