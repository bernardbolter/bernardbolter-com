import { randomBytes } from 'crypto'

import type { Payload } from 'payload'
import type { Pool } from 'pg'

import {
  normalizeSourcePhotoLinks,
  removeSourcePhotoLink,
  reorderSourcePhotoLinks,
  upsertSourcePhotoLink,
  type SourcePhotoLinkWrite,
} from '@/lib/sourcePhotos/linkEdit'
import { sourcePhotoLinksFromAch, type SourcePhotoLinkRole } from '@/lib/sourcePhotos/links'
import { recomputeSourcePhotoStatus } from '@/lib/sourcePhotos/recomputeStatus'
import type { StatusComputation } from '@/lib/sourcePhotos/status'
import { readRevisitedSubjectAvailable } from '@/lib/studio/revisitedSubject'
import type { User } from '@/payload-types'

export type PhotoStatusSnapshot = {
  id: number
  status: string | null
  statusReason: string | null
}

export type SourcePhotoLinkMutation =
  | {
      ok: true
      links: SourcePhotoLinkWrite[]
      photoStatus: PhotoStatusSnapshot | null
      replacedPhotoStatus: PhotoStatusSnapshot | null
      revisitedSubjectAvailable: boolean
    }
  | { ok: false; status: number; error: string; code?: 'main-exists'; existingMainPhotoId?: number }

function snapshot(
  photoId: number | null,
  computed: Map<number, StatusComputation>,
): PhotoStatusSnapshot | null {
  if (photoId == null) return null
  const value = computed.get(photoId)
  if (!value) return null
  return { id: photoId, status: value.status, statusReason: value.reason }
}

async function loadAch(payload: Payload, user: User, artworkId: number) {
  const artwork = await payload.findByID({
    collection: 'artworks',
    id: artworkId,
    depth: 0,
    locale: 'en',
    overrideAccess: false,
    user,
    select: { ach: true },
  })
  return (
    artwork.ach && typeof artwork.ach === 'object' ? artwork.ach : {}
  ) as Record<string, unknown>
}

function dbPool(payload: Payload): Pool {
  const pool = (payload.db as { pool?: Pool }).pool
  if (!pool) throw new Error('Database pool is unavailable.')
  return pool
}

/**
 * Writes only `artworks_ach_source_photo_links`. A Local API artwork update
 * reads the whole artwork row first, and that read does not return on this
 * database. Status is recomputed afterwards with the same function the
 * artwork afterChange hook uses.
 */
async function persistSourcePhotoLinks(
  payload: Payload,
  artworkId: number,
  previousIds: number[],
  nextLinks: SourcePhotoLinkWrite[],
): Promise<Map<number, StatusComputation>> {
  const client = await dbPool(payload).connect()
  try {
    await client.query('begin')
    await client.query('delete from artworks_ach_source_photo_links where _parent_id = $1', [
      artworkId,
    ])
    for (let index = 0; index < nextLinks.length; index++) {
      const link = nextLinks[index]
      await client.query(
        `insert into artworks_ach_source_photo_links (id, _order, _parent_id, photo_id, role)
         values ($1, $2, $3, $4, $5)`,
        [randomBytes(12).toString('hex'), index + 1, artworkId, link.photo, link.role],
      )
    }
    await client.query('update artworks set updated_at = now() where id = $1', [artworkId])
    await client.query('commit')
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }

  const ids = [...new Set([...previousIds, ...nextLinks.map((link) => link.photo)])]
  const computed = new Map<number, StatusComputation>()
  for (const id of ids) {
    computed.set(id, await recomputeSourcePhotoStatus(payload, id))
  }
  return computed
}

async function writeLinks(
  payload: Payload,
  user: User,
  artworkId: number,
  ach: Record<string, unknown>,
  nextLinks: SourcePhotoLinkWrite[],
  affectedPhotoId: number | null,
  replacedPhotoId: number | null,
): Promise<SourcePhotoLinkMutation> {
  const computed = await persistSourcePhotoLinks(
    payload,
    artworkId,
    currentLinks(ach).map((link) => link.photo),
    nextLinks,
  )
  return {
    ok: true,
    links: nextLinks,
    photoStatus: snapshot(affectedPhotoId, computed),
    replacedPhotoStatus: snapshot(replacedPhotoId, computed),
    revisitedSubjectAvailable: await readRevisitedSubjectAvailable(payload, artworkId),
  }
}

function currentLinks(ach: unknown): SourcePhotoLinkWrite[] {
  return normalizeSourcePhotoLinks(sourcePhotoLinksFromAch(ach))
}

export async function addArtworkSourcePhotoLink(
  payload: Payload,
  user: User,
  artworkId: number,
  photoId: number,
  role: SourcePhotoLinkRole,
  replaceMain: boolean,
): Promise<SourcePhotoLinkMutation> {
  try {
    await payload.findByID({
      collection: 'source-photos',
      id: photoId,
      depth: 0,
      overrideAccess: false,
      user,
    })
    const ach = await loadAch(payload, user, artworkId)
    const edited = upsertSourcePhotoLink(currentLinks(ach), photoId, role, replaceMain)
    if (!edited.ok) {
      return {
        ok: false,
        status: 409,
        code: 'main-exists',
        existingMainPhotoId: edited.existingMainPhotoId,
        error: 'This painting already has a main photo. Replace it? The current main becomes secondary.',
      }
    }
    return writeLinks(payload, user, artworkId, ach, edited.links, photoId, edited.replacedPhotoId)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not link the photo.'
    return { ok: false, status: 400, error: message }
  }
}

export async function removeArtworkSourcePhotoLink(
  payload: Payload,
  user: User,
  artworkId: number,
  photoId: number,
): Promise<SourcePhotoLinkMutation> {
  try {
    const ach = await loadAch(payload, user, artworkId)
    const next = removeSourcePhotoLink(currentLinks(ach), photoId)
    return writeLinks(payload, user, artworkId, ach, next, photoId, null)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not remove the link.'
    return { ok: false, status: 400, error: message }
  }
}

export async function replaceArtworkSourcePhotoLinks(
  payload: Payload,
  user: User,
  artworkId: number,
  links: SourcePhotoLinkWrite[],
): Promise<SourcePhotoLinkMutation> {
  const edited = reorderSourcePhotoLinks(normalizeSourcePhotoLinks(links))
  if (!edited.ok) {
    return {
      ok: false,
      status: 409,
      code: 'main-exists',
      existingMainPhotoId: edited.existingMainPhotoId,
      error: 'A painting can have only one main photo.',
    }
  }
  try {
    const ach = await loadAch(payload, user, artworkId)
    return writeLinks(payload, user, artworkId, ach, edited.links, null, null)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save the links.'
    return { ok: false, status: 400, error: message }
  }
}
