import { getPayload } from 'payload'
import config from '@payload-config'

import { feedError, feedJson } from '@/lib/mapFeeds/http'
import { parseFeedLocale } from '@/lib/mapFeeds/locale'
import { buildTourFeed } from '@/lib/mapFeeds/tour'

export const dynamic = 'force-dynamic'

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params
    const payload = await getPayload({ config })
    const feed = await buildTourFeed(payload, parseFeedLocale(new URL(request.url)), slug)
    if (!feed) return feedError('No published tour at that address.', 404)
    return feedJson(feed)
  } catch (error) {
    console.error('[api/tour]', error)
    return feedError('Could not read the tour feed.', 503)
  }
}
