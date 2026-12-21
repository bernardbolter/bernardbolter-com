import type { Payload, Where } from 'payload'

import { relationId } from '@/lib/sourcePhotos/fits'
import { mainPhotoId, normalizeSourcePhotoLinks } from '@/lib/sourcePhotos/linkEdit'
import { sourcePhotoLinksFromAch } from '@/lib/sourcePhotos/links'
import { rankLinkMatches, significantTokens } from '@/lib/sourcePhotos/linkSuggestions'
import type { SourcePhoto, User } from '@/payload-types'
import { artworkThumbnail } from '@/lib/studio/artworkThumb'
import { webImageDisplayUrl } from '@/lib/studio/sourcePhotos'

export type PaintingLinkHit = {
  id: number
  title: string
  slug: string | null
  year: number | null
  thumbnail: string | null
  mainPhotoId: number | null
}

export type PhotoLinkHit = {
  id: number
  title: string
  year: number | null
  thumbnail: string | null
}

const paintingSelect = {
  title: true,
  slug: true,
  yearCreated: true,
  primaryImage: true,
  finalReferenceImage: true,
  ach: { sourcePhotoLinks: true },
} as const

function paintingHit(artwork: {
  id: number
  title?: string | null
  slug?: string | null
  yearCreated?: number | null
  primaryImage?: Parameters<typeof artworkThumbnail>[0]['primaryImage']
  finalReferenceImage?: Parameters<typeof artworkThumbnail>[0]['finalReferenceImage']
  ach?: unknown
}): PaintingLinkHit {
  return {
    id: artwork.id,
    title: typeof artwork.title === 'string' && artwork.title.trim() ? artwork.title : `Painting ${artwork.id}`,
    slug: typeof artwork.slug === 'string' ? artwork.slug : null,
    year: typeof artwork.yearCreated === 'number' ? artwork.yearCreated : null,
    thumbnail: artworkThumbnail(artwork),
    mainPhotoId: mainPhotoId(normalizeSourcePhotoLinks(sourcePhotoLinksFromAch(artwork.ach))),
  }
}

function tokenWhere(tokens: string[], fields: Array<'title' | 'slug'>): Where[] {
  const or: Where[] = []
  for (const token of tokens) {
    for (const field of fields) or.push({ [field]: { contains: token } })
  }
  return or
}

function photoHit(photo: {
  id: number
  title?: string | null
  dateFrom?: number | null
  approximateDateYear?: number | null
  webImage?: SourcePhoto['webImage']
}): PhotoLinkHit {
  const year =
    typeof photo.dateFrom === 'number'
      ? photo.dateFrom
      : typeof photo.approximateDateYear === 'number'
        ? photo.approximateDateYear
        : null
  return {
    id: photo.id,
    title: typeof photo.title === 'string' && photo.title.trim() ? photo.title : `Photo ${photo.id}`,
    year,
    thumbnail: webImageDisplayUrl(photo as SourcePhoto),
  }
}

export async function searchPaintingsForLink(
  payload: Payload,
  user: User,
  q: string,
): Promise<PaintingLinkHit[]> {
  const found = await payload.find({
    collection: 'artworks',
    where: {
      or: [{ title: { contains: q } }, { slug: { contains: q } }],
    },
    limit: 12,
    depth: 1,
    locale: 'en',
    overrideAccess: false,
    user,
    select: paintingSelect,
  })
  return found.docs.map((artwork) => paintingHit(artwork))
}

export async function suggestPaintingsForPhoto(
  payload: Payload,
  user: User,
  photoId: number,
): Promise<PaintingLinkHit[]> {
  const photo = await payload.findByID({
    collection: 'source-photos',
    id: photoId,
    depth: 0,
    locale: 'en',
    overrideAccess: false,
    user,
  })
  const tokens = significantTokens(typeof photo.title === 'string' ? photo.title : '').slice(0, 5)
  if (tokens.length === 0) return []
  const found = await payload.find({
    collection: 'artworks',
    where: {
      or: tokenWhere(tokens, ['title', 'slug']),
    },
    limit: 40,
    depth: 1,
    locale: 'en',
    pagination: false,
    overrideAccess: false,
    user,
    select: paintingSelect,
  })
  const year = typeof photo.dateFrom === 'number' ? photo.dateFrom : (photo.approximateDateYear ?? null)
  const ranked = rankLinkMatches(
    { title: typeof photo.title === 'string' ? photo.title : '', year },
    found.docs,
    (artwork) => ({
      title: typeof artwork.title === 'string' ? artwork.title : '',
      slug: artwork.slug,
      year: artwork.yearCreated,
    }),
  )
  return ranked
    .filter(
      (artwork) =>
        !sourcePhotoLinksFromAch(artwork.ach).some((link) => relationId(link.photo) === photoId),
    )
    .map((artwork) => paintingHit(artwork))
}

export async function searchPhotosForLink(payload: Payload, user: User, q: string): Promise<PhotoLinkHit[]> {
  const found = await payload.find({
    collection: 'source-photos',
    where: { title: { contains: q } },
    limit: 12,
    depth: 1,
    locale: 'en',
    overrideAccess: false,
    user,
    select: {
      title: true,
      dateFrom: true,
      approximateDateYear: true,
      webImage: true,
    },
  })
  return found.docs.map((photo) => photoHit(photo))
}

export async function suggestPhotosForPainting(
  payload: Payload,
  user: User,
  artworkId: number,
): Promise<PhotoLinkHit[]> {
  const artwork = await payload.findByID({
    collection: 'artworks',
    id: artworkId,
    depth: 0,
    locale: 'en',
    overrideAccess: false,
    user,
    select: {
      title: true,
      slug: true,
      yearCreated: true,
      ach: { sourcePhotoLinks: true },
    },
  })
  const title = typeof artwork.title === 'string' ? artwork.title : ''
  const slug = typeof artwork.slug === 'string' ? artwork.slug : ''
  const tokens = significantTokens(`${title} ${slug}`).slice(0, 5)
  if (tokens.length === 0) return []
  const linked = new Set(
    sourcePhotoLinksFromAch(artwork.ach)
      .map((link) => relationId(link.photo))
      .filter((id): id is number => id != null),
  )
  const found = await payload.find({
    collection: 'source-photos',
    where: { or: tokenWhere(tokens, ['title']) },
    limit: 40,
    depth: 1,
    locale: 'en',
    pagination: false,
    overrideAccess: false,
    user,
    select: {
      title: true,
      dateFrom: true,
      approximateDateYear: true,
      webImage: true,
    },
  })
  const ranked = rankLinkMatches(
    {
      title,
      slug,
      year: typeof artwork.yearCreated === 'number' ? artwork.yearCreated : null,
    },
    found.docs.filter((photo) => !linked.has(photo.id)),
    (photo) => ({
      title: typeof photo.title === 'string' ? photo.title : '',
      year: typeof photo.dateFrom === 'number' ? photo.dateFrom : (photo.approximateDateYear ?? null),
    }),
  )
  return ranked.map((photo) => photoHit(photo))
}
