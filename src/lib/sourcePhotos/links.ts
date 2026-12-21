import { relationId } from '@/lib/sourcePhotos/fits'

export type SourcePhotoLinkRole = 'main' | 'secondary' | 'reference'

export type SourcePhotoLink = {
  photo?: unknown
  role?: string | null
}

export function sourcePhotoLinksFromAch(ach: unknown): SourcePhotoLink[] {
  if (!ach || typeof ach !== 'object') return []
  const links = (ach as { sourcePhotoLinks?: unknown }).sourcePhotoLinks
  return Array.isArray(links) ? (links as SourcePhotoLink[]) : []
}

export function photoIdsFromLinks(links: SourcePhotoLink[]): number[] {
  const ids: number[] = []
  for (const link of links) {
    const id = relationId(link.photo)
    if (id != null && !ids.includes(id)) ids.push(id)
  }
  return ids
}

export function roleForPhoto(links: SourcePhotoLink[], photoId: number): SourcePhotoLinkRole | null {
  for (const link of links) {
    if (relationId(link.photo) !== photoId) continue
    if (link.role === 'main' || link.role === 'secondary' || link.role === 'reference') {
      return link.role
    }
    return 'secondary'
  }
  return null
}

export function firstMainPhotoId(links: SourcePhotoLink[]): number | null {
  for (const link of links) {
    if (link.role === 'main') {
      const id = relationId(link.photo)
      if (id != null) return id
    }
  }
  return photoIdsFromLinks(links)[0] ?? null
}
