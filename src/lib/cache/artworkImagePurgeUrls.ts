import {
  ARTWORK_DERIVATIVE_SIZES,
  derivativePublicUrl,
  imageBasenameFromUrlOrKey,
} from '@/lib/media/artworkR2Images'
import { isNonMediaR2ObjectKey } from '@/lib/media/r2CacheControl'
import {
  getR2PublicBase,
  objectKeyFromPublicUrl,
  publicUrlForObjectKey,
  stripMediaUrlVersion,
} from '@/lib/media/r2Object'
import type { Artwork, Media } from '@/payload-types'

type MediaLike = Pick<Media, 'url' | 'filename'> | number | null | undefined

function mediaPublicUrl(media: MediaLike): string | null {
  if (!media || typeof media === 'number') return null
  if (typeof media.url === 'string' && media.url.trim()) {
    return stripMediaUrlVersion(media.url.trim())
  }
  if (typeof media.filename === 'string' && media.filename.trim()) {
    try {
      return publicUrlForObjectKey(media.filename.trim().replace(/^\//, ''))
    } catch {
      return null
    }
  }
  return null
}

/**
 * Original + 400w/800w/1200w CDN URLs for an image basename
 * (artwork slug when primary is `{slug}.jpg`; `{slug}--first-edition` when that is primary).
 */
export function artworkSlugImagePurgeUrls(baseName: string): string[] {
  const trimmed = baseName.trim()
  if (!trimmed) return []
  const urls = new Set<string>()
  try {
    const base = getR2PublicBase()
    urls.add(`${base}/${trimmed}.jpg`)
    for (const size of ARTWORK_DERIVATIVE_SIZES) {
      urls.add(derivativePublicUrl(trimmed, size.suffix))
    }
  } catch {
    // IMAGE_DOMAIN unset in some script contexts
  }
  return [...urls]
}

/** Absolute CDN URLs to purge for a media row (filename / url). */
export function mediaObjectPurgeUrls(media: MediaLike): string[] {
  const url = mediaPublicUrl(media)
  if (!url) return []
  try {
    const key = objectKeyFromPublicUrl(url)
    // Never purge corpus mirrors or image-host robots.txt via artwork hooks.
    if (isNonMediaR2ObjectKey(key)) return []
    return [publicUrlForObjectKey(key)]
  } catch {
    return [url]
  }
}

type ArtworkImagePurgeSource = {
  slug?: string | null
  primaryImage?: MediaLike
  posterImage?: MediaLike
  remakeVersions?: Artwork['remakeVersions']
}

/**
 * HTML-adjacent image URLs for Cloudflare files purge when primary or
 * remake-version images change: slug derivatives + every remake media object.
 */
export function collectArtworkImagePurgeUrls(artwork: ArtworkImagePurgeSource): string[] {
  const urls = new Set<string>()
  const slug = artwork.slug?.trim()
  if (slug) {
    for (const url of artworkSlugImagePurgeUrls(slug)) urls.add(url)
  }
  for (const media of [artwork.primaryImage, artwork.posterImage]) {
    for (const url of mediaObjectPurgeUrls(media)) urls.add(url)
    const mediaUrl = mediaPublicUrl(media)
    const stem = imageBasenameFromUrlOrKey(mediaUrl)
    if (stem && stem !== slug) {
      for (const url of artworkSlugImagePurgeUrls(stem)) urls.add(url)
    }
  }
  for (const row of artwork.remakeVersions ?? []) {
    for (const url of mediaObjectPurgeUrls(row?.image as MediaLike)) urls.add(url)
  }
  return [...urls]
}

export function primaryOrRemakeImagesChanged(
  doc: ArtworkImagePurgeSource,
  previousDoc: ArtworkImagePurgeSource | null | undefined,
  operation: string,
): boolean {
  if (operation === 'create') return true
  if (!previousDoc) return true

  const idOf = (value: MediaLike): number | null => {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (value && typeof value === 'object' && 'id' in value) {
      const id = (value as { id?: unknown }).id
      return typeof id === 'number' && Number.isFinite(id) ? id : null
    }
    return null
  }

  if (idOf(doc.primaryImage) !== idOf(previousDoc.primaryImage)) return true
  if (idOf(doc.posterImage) !== idOf(previousDoc.posterImage)) return true

  const serializeRemakes = (rows: Artwork['remakeVersions']) =>
    JSON.stringify(
      (rows ?? []).map((row) => ({
        localId: row?.localId ?? null,
        image: idOf(row?.image as MediaLike),
      })),
    )

  return serializeRemakes(doc.remakeVersions) !== serializeRemakes(previousDoc.remakeVersions)
}
