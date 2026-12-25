import { getPayload } from 'payload'
import config from '@payload-config'

import { feedError, feedJson } from '@/lib/mapFeeds/http'
import { parseFeedLocale } from '@/lib/mapFeeds/locale'
import { buildPhotographsFeed } from '@/lib/mapFeeds/photographs'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const locale = parseFeedLocale(new URL(request.url))
    const payload = await getPayload({ config })
    return feedJson(await buildPhotographsFeed(payload, locale))
  } catch (error) {
    console.error('[api/map/photographs]', error)
    return feedError('Could not read the photographs feed.', 503)
  }
}
