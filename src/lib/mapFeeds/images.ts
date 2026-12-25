import {
  derivativePublicUrl,
  imageBasenameFromUrlOrKey,
  resolveDerivativeBaseName,
} from '@/lib/media/artworkR2Images'
import { sourcePhotoWebImageUrl } from '@/lib/sourcePhotos/webDerivatives'
import type { Media } from '@/payload-types'

export function smallArtworkImage(artwork: {
  slug?: string | null
  primaryImage?: number | Media | null
}): string | null {
  const base = resolveDerivativeBaseName(artwork)
  return base ? derivativePublicUrl(base, '400w') : null
}

function photoImageBase(photo: {
  id: number
  webImage?: number | Media | null
}): { url: string | null; base: string | null } {
  const media = photo.webImage && typeof photo.webImage === 'object' ? photo.webImage : null
  const url = sourcePhotoWebImageUrl(media)
  const base = imageBasenameFromUrlOrKey(url) || (url ? `source-photo-${photo.id}-web` : null)
  return { url, base }
}

export function smallPhotoImage(photo: {
  id: number
  webImage?: number | Media | null
}): string | null {
  const { url, base } = photoImageBase(photo)
  return base ? derivativePublicUrl(base, '400w') : url ?? null
}

export function photoImageSizes(photo: {
  id: number
  webImage?: number | Media | null
}): { image: string | null; image800: string | null; image1200: string | null } {
  const { url, base } = photoImageBase(photo)
  return {
    image: base ? derivativePublicUrl(base, '400w') : url ?? null,
    image800: base ? derivativePublicUrl(base, '800w') : url ?? null,
    image1200: base ? derivativePublicUrl(base, '1200w') : url ?? null,
  }
}

export function smallMediaImage(media: unknown): string | null {
  if (!media || typeof media !== 'object') return null
  const url = typeof (media as Media).url === 'string' ? (media as Media).url : null
  const filename = typeof (media as Media).filename === 'string' ? (media as Media).filename : null
  const base = imageBasenameFromUrlOrKey(url) || imageBasenameFromUrlOrKey(filename)
  return base ? derivativePublicUrl(base, '400w') : url ?? null
}
