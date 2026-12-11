/**
 * Browser/CDN Cache-Control for public objects on images.bernardbolter.com.
 *
 * Images/video — not `immutable`: slug-canonical keys change bytes when a newer
 * remake version becomes primary.
 */
export const R2_PUBLIC_CACHE_CONTROL = 'public, max-age=86400'

/**
 * Nightly corpus artifact mirror under `corpus/` (written by `corpus:build`).
 * Site serves from local disk; R2 is the public mirror for agents/tools.
 * 5 minutes keeps post-build edge stale short without hammering origin.
 */
export const R2_CORPUS_ARTIFACT_CACHE_CONTROL = 'public, max-age=300'

/**
 * Image-host crawler policy (`robots.txt` at bucket root). Rarely rewritten;
 * day-long browser/CDN cache is fine. Lives outside `/corpus/` — exclude from
 * the Cloudflare images Cache Rule or it inherits the image edge TTL.
 */
export const R2_ROBOTS_CACHE_CONTROL = 'public, max-age=86400'

/** Object keys that are not artwork media (must not use image Cache-Control / purge). */
export function isNonMediaR2ObjectKey(objectKey: string): boolean {
  const key = objectKey.replace(/^\//, '')
  if (key === 'robots.txt') return true
  if (key === 'corpus' || key.startsWith('corpus/')) return true
  return false
}
