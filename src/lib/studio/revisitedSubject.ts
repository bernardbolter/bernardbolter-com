import type { Payload } from 'payload'
import type { Pool } from 'pg'

import { recomputeSourcePhotoStatus } from '@/lib/sourcePhotos/recomputeStatus'

type PhotoStatusSnapshot = {
  id: number
  status: string | null
  statusReason: string | null
}

function dbPool(payload: Payload): Pool {
  const pool = (payload.db as { pool?: Pool }).pool
  if (!pool) throw new Error('Database pool is unavailable.')
  return pool
}

export async function readRevisitedSubjectAvailable(payload: Payload, artworkId: number): Promise<boolean> {
  try {
    const result = await dbPool(payload).query<{ revisited: boolean | null }>(
      `select ach_neighborhood_commission_revisited_subject_available as revisited
       from artworks
       where id = $1`,
      [artworkId],
    )
    return result.rows[0]?.revisited === true
  } catch {
    return false
  }
}

/**
 * Writes the live artwork column. A Local API artwork update reads the whole
 * row first, and that read does not return on this database.
 */
export async function setRevisitedSubjectAvailable(
  payload: Payload,
  artworkId: number,
  revisitedSubjectAvailable: boolean,
): Promise<{ revisitedSubjectAvailable: boolean; photos: PhotoStatusSnapshot[] }> {
  const updated = await dbPool(payload).query(
    `update artworks
     set ach_neighborhood_commission_revisited_subject_available = $2,
         updated_at = now()
     where id = $1`,
    [artworkId, revisitedSubjectAvailable],
  )
  if ((updated.rowCount ?? 0) === 0) throw new Error('Painting not found.')

  const linked = await dbPool(payload).query<{ photo_id: number }>(
    `select distinct photo_id
     from artworks_ach_source_photo_links
     where _parent_id = $1`,
    [artworkId],
  )
  const photos: PhotoStatusSnapshot[] = []
  for (const row of linked.rows) {
    const photoId = Number(row.photo_id)
    if (!Number.isFinite(photoId)) continue
    const computed = await recomputeSourcePhotoStatus(payload, photoId)
    photos.push({ id: photoId, status: computed.status, statusReason: computed.reason })
  }
  return { revisitedSubjectAvailable, photos }
}
