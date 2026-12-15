import {
  objectKeyFromPublicUrl,
  publicUrlForObjectKey,
  stripMediaUrlVersion,
} from '@/lib/media/r2Object'

/** Minimal media shape for derivative URL resolution (full Media or catalogue slim). */
type ImageMediaLike = {
  url?: string | null
  filename?: string | null
  width?: number | null
  height?: number | null
}

type ArtworkImageSource = {
  primaryImage?: (number | ImageMediaLike) | null
  posterImage?: (number | ImageMediaLike) | null
  slug?: string | null
}

export type ArtworkImageContext =
  | 'grid'
  | 'timeline'
  | 'slideshow'
  | 'artwork-page'
  | 'vision-page'
  | 'similar-works'

export const ARTWORK_DERIVATIVE_SIZES = [
  { suffix: '400w', width: 400 },
  { suffix: '800w', width: 800 },
  { suffix: '1200w', width: 1200 },
] as const

export type ArtworkDerivativeSuffix = (typeof ARTWORK_DERIVATIVE_SIZES)[number]['suffix']

export type ArtworkImageSources = {
  /** Default `src` when srcSet is ignored — mid-size derivative for the context. */
  src: string
  /** Responsive candidates, e.g. `…-400w.jpg 400w, …-800w.jpg 800w`. */
  srcSet?: string
  fallback: string
}

const CONTEXT_SUFFIX: Record<ArtworkImageContext, ArtworkDerivativeSuffix> = {
  grid: '400w',
  'similar-works': '400w',
  // Timeline slots often 400–750 CSS px; default 800w, srcSet covers 1x–3x.
  timeline: '800w',
  slideshow: '800w',
  'artwork-page': '800w',
  'vision-page': '1200w',
}

/** Contexts that expose a width-descriptor srcSet (pair with `sizes` on the img). */
const RESPONSIVE_SRCSET_CONTEXTS = new Set<ArtworkImageContext>(['timeline'])

function readPrimaryMedia(artwork: ArtworkImageSource): ImageMediaLike | null {
  const primary = artwork.primaryImage
  if (primary && typeof primary === 'object') return primary

  const poster = artwork.posterImage
  if (poster && typeof poster === 'object') return poster

  return null
}

/** Direct R2 original URL — spec `imageUrl` field equivalent (from `primaryImage.url`). */
export function getArtworkOriginalImageUrl(artwork: ArtworkImageSource): string | null {
  const media = readPrimaryMedia(artwork)
  if (!media?.url?.trim()) return null
  return stripMediaUrlVersion(media.url.trim())
}

/**
 * Basename of a primary (or other) image object key / URL, without extension.
 * Derivatives are `{base}-400w.jpg` etc. — for `{slug}.jpg` this equals the slug.
 */
export function imageBasenameFromUrlOrKey(urlOrKey: string | null | undefined): string | null {
  if (!urlOrKey?.trim()) return null
  const raw = urlOrKey.trim()
  let key = raw
  try {
    if (/^https?:\/\//i.test(raw) || raw.includes('?')) {
      key = objectKeyFromPublicUrl(raw)
    } else {
      key = raw.replace(/^\//, '')
    }
  } catch {
    key = raw.split('?')[0]?.replace(/^\//, '') ?? ''
  }
  const file = key.split('/').pop() ?? ''
  const base = file.replace(/\.[^.]+$/u, '').trim()
  return base || null
}

/** Prefer primary image basename; fall back to artwork slug (legacy slug-canonical names). */
export function resolveDerivativeBaseName(artwork: ArtworkImageSource): string | null {
  const media = readPrimaryMedia(artwork)
  const fromUrl = imageBasenameFromUrlOrKey(media?.url ?? null)
  if (fromUrl) return fromUrl
  const fromFilename = imageBasenameFromUrlOrKey(media?.filename ?? null)
  if (fromFilename) return fromFilename
  const slug = artwork.slug?.trim()
  return slug || null
}

export function derivativeObjectKey(baseName: string, suffix: ArtworkDerivativeSuffix): string {
  return `${baseName.trim()}-${suffix}.jpg`
}

export function derivativePublicUrl(baseName: string, suffix: ArtworkDerivativeSuffix): string {
  return publicUrlForObjectKey(derivativeObjectKey(baseName, suffix))
}

export function getArtworkImageUrl(
  baseName: string,
  context: ArtworkImageContext,
): string {
  return derivativePublicUrl(baseName, CONTEXT_SUFFIX[context])
}

export function getArtworkImageSources(
  artwork: ArtworkImageSource,
  context: ArtworkImageContext,
): ArtworkImageSources | null {
  const fallback = getArtworkOriginalImageUrl(artwork)
  if (!fallback) return null

  const baseName = resolveDerivativeBaseName(artwork)
  if (!baseName) {
    return { src: fallback, fallback }
  }

  const src = getArtworkImageUrl(baseName, context)
  if (!RESPONSIVE_SRCSET_CONTEXTS.has(context)) {
    return { src, fallback }
  }

  const src400 = derivativePublicUrl(baseName, '400w')
  const src800 = derivativePublicUrl(baseName, '800w')
  const src1200 = derivativePublicUrl(baseName, '1200w')
  // Width descriptors + exact `sizes` (display CSS px) so DPR × slot picks
  // 400 / 800 / 1200 correctly. Density 1x/2x alone underserves large xl slots.
  return {
    src: src800,
    srcSet: `${src400} 400w, ${src800} 800w, ${src1200} 1200w`,
    fallback,
  }
}
