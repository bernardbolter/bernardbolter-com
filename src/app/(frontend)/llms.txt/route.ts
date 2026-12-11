import { getSiteBaseUrl } from '@/lib/jsonld/site'
import { buildLlmsTxt } from '@/lib/seo/llmsTxt'

export const dynamic = 'force-static'
export const revalidate = 3600

/** Generated llms.txt — HTML-first archive orientation. */
export function GET() {
  const body = buildLlmsTxt(getSiteBaseUrl())
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
