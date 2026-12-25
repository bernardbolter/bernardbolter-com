import { getPayload } from 'payload'
import config from '@payload-config'

import { feedError, feedJson } from '@/lib/mapFeeds/http'
import { parseFeedLocale } from '@/lib/mapFeeds/locale'
import { buildOutlinesFeed } from '@/lib/mapFeeds/outlines'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    const city = url.searchParams.get('city')?.trim()
    if (!city) return feedError('Provide city=slug.', 400)
    const payload = await getPayload({ config })
    const feed = await buildOutlinesFeed(payload, parseFeedLocale(url), city)
    if (!feed) return feedError('No published outlines for that city.', 404)
    return feedJson(feed)
  } catch (error) {
    console.error('[api/map/outlines]', error)
    return feedError('Could not read the outlines feed.', 503)
  }
}
