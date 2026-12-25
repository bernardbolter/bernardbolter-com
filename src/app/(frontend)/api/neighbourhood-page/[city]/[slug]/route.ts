import { getPayload } from 'payload'
import config from '@payload-config'

import { feedError, feedJson } from '@/lib/mapFeeds/http'
import { parseFeedLocale, parseNear } from '@/lib/mapFeeds/locale'
import { buildNeighbourhoodPage } from '@/lib/mapFeeds/neighbourhoodPage'

export const dynamic = 'force-dynamic'

export async function GET(
  request: Request,
  context: { params: Promise<{ city: string; slug: string }> },
) {
  try {
    const { city, slug } = await context.params
    const url = new URL(request.url)
    const payload = await getPayload({ config })
    const page = await buildNeighbourhoodPage({
      payload,
      locale: parseFeedLocale(url),
      citySlug: city,
      neighbourhoodSlug: slug,
      near: parseNear(url.searchParams.get('near')),
    })
    if (!page) return feedError('No published neighbourhood at that address.', 404)
    return feedJson(page)
  } catch (error) {
    console.error('[api/neighbourhood-page]', error)
    return feedError('Could not read the neighbourhood page.', 503)
  }
}
