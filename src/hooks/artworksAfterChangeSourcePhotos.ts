import type { CollectionAfterChangeHook } from 'payload'

import {
  photoIdsFromArtwork,
  recomputeStatusesForPhotoIds,
} from '@/lib/sourcePhotos/recomputeStatus'

export const artworksAfterChangeSourcePhotos: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  req,
  context,
}) => {
  if (context?.skipSourcePhotoStatus) return doc
  const ids = [...photoIdsFromArtwork(previousDoc), ...photoIdsFromArtwork(doc)]
  if (ids.length === 0) return doc
  await recomputeStatusesForPhotoIds(req.payload, ids, req)
  return doc
}
