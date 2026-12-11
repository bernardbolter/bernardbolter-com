/**
 * Browser/CDN Cache-Control for public media objects on images.bernardbolter.com.
 * Not `immutable`: slug-canonical keys (e.g. `powell-street-1895.jpg`) change
 * bytes when a newer remake version becomes primary.
 */
export const R2_PUBLIC_CACHE_CONTROL = 'public, max-age=86400'
