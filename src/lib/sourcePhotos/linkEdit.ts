import { relationId } from '@/lib/sourcePhotos/fits'
import type { SourcePhotoLink, SourcePhotoLinkRole } from '@/lib/sourcePhotos/links'

export type SourcePhotoLinkWrite = {
  photo: number
  role: SourcePhotoLinkRole
}

export function normalizeSourcePhotoLinks(raw: SourcePhotoLink[]): SourcePhotoLinkWrite[] {
  const links: SourcePhotoLinkWrite[] = []
  for (const link of raw) {
    const photo = relationId(link.photo)
    if (photo == null) continue
    const role: SourcePhotoLinkRole =
      link.role === 'main' || link.role === 'secondary' || link.role === 'reference'
        ? link.role
        : 'secondary'
    const existing = links.find((item) => item.photo === photo)
    if (existing) existing.role = role
    else links.push({ photo, role })
  }
  return links
}

export function mainPhotoId(links: SourcePhotoLinkWrite[]): number | null {
  return links.find((link) => link.role === 'main')?.photo ?? null
}

export type SourcePhotoLinkEdit =
  | { ok: true; links: SourcePhotoLinkWrite[]; replacedPhotoId: number | null }
  | { ok: false; code: 'main-exists'; existingMainPhotoId: number }

/** One main photo per painting. Replacing demotes the previous main to secondary. */
export function upsertSourcePhotoLink(
  links: SourcePhotoLinkWrite[],
  photoId: number,
  role: SourcePhotoLinkRole,
  replaceMain: boolean,
): SourcePhotoLinkEdit {
  const existingMain = links.find((link) => link.role === 'main' && link.photo !== photoId)
  if (role === 'main' && existingMain && !replaceMain) {
    return { ok: false, code: 'main-exists', existingMainPhotoId: existingMain.photo }
  }

  let next = links.map((link) => ({ ...link }))
  let replacedPhotoId: number | null = null
  if (role === 'main' && existingMain && replaceMain) {
    next = next.map((link) =>
      link.photo === existingMain.photo ? { ...link, role: 'secondary' } : link,
    )
    replacedPhotoId = existingMain.photo
  }

  const index = next.findIndex((link) => link.photo === photoId)
  if (index >= 0) next[index] = { photo: photoId, role }
  else next.push({ photo: photoId, role })
  return { ok: true, links: next, replacedPhotoId }
}

export function removeSourcePhotoLink(
  links: SourcePhotoLinkWrite[],
  photoId: number,
): SourcePhotoLinkWrite[] {
  return links.filter((link) => link.photo !== photoId)
}

export function reorderSourcePhotoLinks(links: SourcePhotoLinkWrite[]): SourcePhotoLinkEdit {
  const mains = links.filter((link) => link.role === 'main')
  if (mains.length > 1) {
    return { ok: false, code: 'main-exists', existingMainPhotoId: mains[0].photo }
  }
  return { ok: true, links: links.map((link) => ({ ...link })), replacedPhotoId: null }
}
