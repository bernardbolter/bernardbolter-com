import type { CollectionAfterReadHook } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'
import { linkedArtworksForPhoto } from '@/lib/sourcePhotos/recomputeStatus'
import { computeSourcePhotoStatus } from '@/lib/sourcePhotos/status'

export const sourcePhotosAfterRead: CollectionAfterReadHook = async ({ doc, req }) => {
  if (!doc?.id || !req?.payload) return doc
  if (!isArtistOrAdmin(req.user)) {
    delete doc.storyNotes
    delete doc.notes
  }
  try {
    const linked = await linkedArtworksForPhoto(req.payload, Number(doc.id), req)
    const computed = computeSourcePhotoStatus({
      holdState: doc.hold?.state ?? 'none',
      holdUntil: doc.hold?.until,
      linked,
    })
    doc.linkedArtworks = linked.map((item) => ({
      id: item.id,
      title: item.title,
      slug: item.slug ?? null,
      year: item.year ?? null,
      thumbnail: item.thumbnail ?? null,
      role: item.role,
      revisitedSubjectAvailable: item.revisitedSubjectAvailable === true,
    }))
    doc.statusReason = computed.reason
  } catch {
    doc.linkedArtworks = []
    doc.statusReason = typeof doc.status === 'string' ? doc.status : 'available'
  }
  return doc
}
