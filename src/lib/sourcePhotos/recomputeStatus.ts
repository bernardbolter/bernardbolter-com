import { sql, type SQL } from 'drizzle-orm'
import type { Payload, PayloadRequest } from 'payload'
import type { Pool } from 'pg'

import { relationId } from '@/lib/sourcePhotos/fits'
import { photoIdsFromLinks, sourcePhotoLinksFromAch } from '@/lib/sourcePhotos/links'
import {
  computeSourcePhotoStatus,
  type LinkedArtworkForStatus,
  type StatusComputation,
} from '@/lib/sourcePhotos/status'
import { resolveMediaUrl } from '@/lib/studio/media'
import type { Media } from '@/payload-types'

type QueryRows = Record<string, unknown>[]

function dbPool(payload: Payload): Pool {
  const pool = (payload.db as { pool?: Pool }).pool
  if (!pool) throw new Error('Database pool is unavailable.')
  return pool
}

function transactionDb(payload: Payload, req?: PayloadRequest): { execute: (query: SQL) => Promise<unknown> } | null {
  const id = req?.transactionID
  if (id == null) return null
  const sessions = (payload.db as { sessions?: Record<string, { db?: { execute: (query: SQL) => Promise<unknown> } }> })
    .sessions
  return sessions?.[String(id)]?.db ?? null
}

function queryRows(result: unknown): QueryRows {
  if (Array.isArray(result)) return result as QueryRows
  if (result && typeof result === 'object' && 'rows' in result && Array.isArray((result as { rows: unknown }).rows)) {
    return (result as { rows: QueryRows }).rows
  }
  return []
}

async function selectRows(
  payload: Payload,
  req: PayloadRequest | undefined,
  statement: SQL,
  text: string,
  values: unknown[],
): Promise<QueryRows> {
  const tx = transactionDb(payload, req)
  if (tx) return queryRows(await tx.execute(statement))
  return queryRows(await dbPool(payload).query(text, values))
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value)
  return null
}

function asRole(value: unknown): LinkedArtworkForStatus['role'] {
  return value === 'main' || value === 'reference' || value === 'secondary' ? value : 'secondary'
}

/**
 * Reads the link table and the few artwork columns status needs.
 * A Payload artwork find loads the whole row and does not return on this database.
 */
export async function linkedArtworksForPhoto(
  payload: Payload,
  photoId: number,
  req?: PayloadRequest,
): Promise<LinkedArtworkForStatus[]> {
  const linkRows = await selectRows(
    payload,
    req,
    sql`select _parent_id as artwork_id, role::text as role, _order
        from artworks_ach_source_photo_links
        where photo_id = ${photoId}
        order by _order`,
    `select _parent_id as artwork_id, role::text as role, _order
     from artworks_ach_source_photo_links
     where photo_id = $1
     order by _order`,
    [photoId],
  )
  const artworkIds = [...new Set(linkRows.map((row) => asNumber(row.artwork_id)).filter((id): id is number => id != null))]
  if (artworkIds.length === 0) return []

  const idList = sql.join(artworkIds.map((id) => sql`${id}`), sql`, `)
  const artRows = await selectRows(
    payload,
    req,
    sql`select a.id, a.slug, a.year_created, l.title,
               a.ach_neighborhood_commission_revisited_subject_available as revisited,
               a.primary_image_id, a.final_reference_image_id
        from artworks a
        left join artworks_locales l on l._parent_id = a.id and l._locale = 'en'
        where a.id in (${idList})`,
    `select a.id, a.slug, a.year_created, l.title,
            a.ach_neighborhood_commission_revisited_subject_available as revisited,
            a.primary_image_id, a.final_reference_image_id
     from artworks a
     left join artworks_locales l on l._parent_id = a.id and l._locale = 'en'
     where a.id = any($1::int[])`,
    [artworkIds],
  )
  const artById = new Map(artRows.map((row) => [asNumber(row.id), row]))
  const mediaIds = [
    ...new Set(
      artRows
        .flatMap((row) => [asNumber(row.primary_image_id), asNumber(row.final_reference_image_id)])
        .filter((id): id is number => id != null),
    ),
  ]
  const mediaList = sql.join(mediaIds.map((id) => sql`${id}`), sql`, `)
  const mediaRows =
    mediaIds.length === 0
      ? []
      : await selectRows(
          payload,
          req,
          sql`select id, url, filename from media where id in (${mediaList})`,
          `select id, url, filename from media where id = any($1::int[])`,
          [mediaIds],
        )
  const mediaById = new Map(mediaRows.map((row) => [asNumber(row.id), row]))

  const seen = new Set<number>()
  const linked: LinkedArtworkForStatus[] = []
  for (const row of linkRows) {
    const artworkId = asNumber(row.artwork_id)
    if (artworkId == null || seen.has(artworkId)) continue
    seen.add(artworkId)
    const art = artById.get(artworkId)
    const imageId = asNumber(art?.primary_image_id) ?? asNumber(art?.final_reference_image_id)
    const media = imageId != null ? mediaById.get(imageId) : undefined
    linked.push({
      id: artworkId,
      title: typeof art?.title === 'string' ? art.title : null,
      slug: typeof art?.slug === 'string' ? art.slug : null,
      year: asNumber(art?.year_created),
      thumbnail: media
        ? resolveMediaUrl({ url: media.url, filename: media.filename } as Media)
        : null,
      role: asRole(row.role),
      revisitedSubjectAvailable: art?.revisited === true,
    })
  }
  return linked
}

export async function recomputeSourcePhotoStatus(
  payload: Payload,
  photoId: number,
  req?: PayloadRequest,
): Promise<StatusComputation> {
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
  if (photo.status !== computed.status) {
    await payload.update({
      collection: 'source-photos',
      id: photoId,
      data: { status: computed.status },
      overrideAccess: true,
      req,
      context: { skipSourcePhotoStatus: true, skipSourcePhotoDerivatives: true },
    })
  }
  return computed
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
