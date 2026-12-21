import { resizeArtworkDerivatives } from '@/lib/media/resizeArtworkDerivatives'
import { publicUrlForObjectKey, stripMediaUrlVersion } from '@/lib/media/r2Object'

export function sourcePhotoWebImageUrl(media: {
  url?: string | null
  filename?: string | null
} | null): string | null {
  if (!media) return null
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

/** Reuse the artwork 400/800/1200 pipeline on the source-photo web JPEG. */
export async function generateSourcePhotoWebDerivatives(
  photoId: number,
  imageUrl: string,
  options: { force?: boolean } = {},
) {
  return resizeArtworkDerivatives(`source-photo-${photoId}`, imageUrl, options)
}
