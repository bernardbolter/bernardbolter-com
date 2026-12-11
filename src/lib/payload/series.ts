import { unstable_cache } from 'next/cache'
import { getPayload, type Payload } from 'payload'
import config from '@payload-config'

import { getSeriesColor } from '@/helpers/seriesColor'
import type { SeriesMention } from '@/lib/bio/linkSeriesMentions'
import { withDbUnavailableFallback } from '@/lib/payload/buildSafeDb'
import { withDbRetry } from '@/lib/payload/withDbRetry'
import type { FilterCategory } from '@/types/frontend'
import type { Series } from '@/payload-types'

const getPayloadInstance = async () => getPayload({ config })

/** Minimal series projection for nav / bio links — avoids edition tier + locale joins. */
const SERIES_NAV_SELECT = {
  id: true,
  slug: true,
  name: true,
} as const

type SeriesNavDoc = Pick<Series, 'id' | 'slug' | 'name'>

function mapSeriesToFilterCategory(doc: SeriesNavDoc): FilterCategory {
  return {
    id: String(doc.id),
    slug: doc.slug,
    name: doc.name,
    color: getSeriesColor(doc.slug),
  }
}

export async function fetchFilterSeriesWithPayload(payload: Payload): Promise<FilterCategory[]> {
  // All published series — including ACH sub-series (Mediums / Gates of Perception).
  // Root-only filtering hid works whose series relation points at a child series.
  const result = await payload.find({
    collection: 'series',
    where: { status: { equals: 'published' } },
    sort: 'name',
    depth: 0,
    limit: 100,
    select: SERIES_NAV_SELECT,
    overrideAccess: false,
  })

  return result.docs.map(mapSeriesToFilterCategory)
}

async function fetchFilterSeries(): Promise<FilterCategory[]> {
  return withDbRetry(async () => {
    const payload = await getPayloadInstance()
    return fetchFilterSeriesWithPayload(payload)
  })
}

/** Published series for the filter drawer (includes sub-series). */
export async function getFilterSeries(): Promise<FilterCategory[]> {
  return withDbUnavailableFallback(fetchFilterSeries, [])
}

async function fetchPublishedSeriesMentions(): Promise<SeriesMention[]> {
  return withDbRetry(async () => {
    const payload = await getPayloadInstance()

    const result = await payload.find({
      collection: 'series',
      where: { status: { equals: 'published' } },
      sort: 'name',
      depth: 0,
      limit: 100,
      select: SERIES_NAV_SELECT,
      overrideAccess: false,
    })

    return result.docs
      .filter((doc) => doc.name?.trim() && doc.slug?.trim())
      .map((doc) => ({ name: doc.name.trim(), slug: doc.slug.trim() }))
  })
}

export type { SeriesMention }

const getCachedPublishedSeriesMentions = unstable_cache(
  fetchPublishedSeriesMentions,
  ['series-mentions'],
  { revalidate: 3600, tags: ['series'] },
)

/** Published series names/slugs for auto-linking mentions in bio prose. */
export async function getPublishedSeriesMentions(): Promise<SeriesMention[]> {
  if (process.env.NODE_ENV === 'development') {
    return withDbUnavailableFallback(fetchPublishedSeriesMentions, [])
  }
  return withDbUnavailableFallback(getCachedPublishedSeriesMentions, [])
}
