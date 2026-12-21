import type { Media } from '@/payload-types'

import { resolveMediaUrl } from '@/lib/studio/media'

export function artworkThumbnail(artwork: {
  primaryImage?: number | Media | null
  finalReferenceImage?: number | Media | null
}): string | null {
  if (artwork.primaryImage && typeof artwork.primaryImage === 'object') {
    return resolveMediaUrl(artwork.primaryImage)
  }
  if (artwork.finalReferenceImage && typeof artwork.finalReferenceImage === 'object') {
    return resolveMediaUrl(artwork.finalReferenceImage)
  }
  return null
}
