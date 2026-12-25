export const FEED_CACHE_CONTROL = 'public, max-age=0, s-maxage=60, must-revalidate'
export const FEED_MAX_BYTES = 2_000_000

export function feedJson(body: unknown, status = 200): Response {
  const json = JSON.stringify(body)
  const bytes = Buffer.byteLength(json)
  return new Response(json, {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': FEED_CACHE_CONTROL,
      'X-Feed-Bytes': String(bytes),
    },
  })
}

export function feedError(message: string, status: number): Response {
  return feedJson({ error: message }, status)
}
