import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import config from '@payload-config'

import { withDbRetry } from '@/lib/payload/withDbRetry'
import type { Series } from '@/payload-types'

const defaultLocale = 'en' as const

async function fetchSeriesBySlug(slug: string): Promise<Series | null> {
  return withDbRetry(async () => {
    const payload = await getPayload({ config })
    const result = await payload.find({
      collection: 'series',
      locale: defaultLocale,
      where: {
        and: [{ slug: { equals: slug } }, { status: { equals: 'published' } }],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    return result.docs[0] ?? null
  })
}

/**
 * Published series row for /series/[slug].
 * Uncached Payload IO marks the route dynamic → private, no-store.
 */
export async function getSeriesBySlug(slug: string): Promise<Series | null> {
  const trimmed = slug.trim()
  if (!trimmed) return null
  if (process.env.NODE_ENV === 'development') {
    return fetchSeriesBySlug(trimmed)
  }
  return unstable_cache(
    () => fetchSeriesBySlug(trimmed),
    ['series-page', trimmed],
    { revalidate: 3600, tags: ['series', `series-${trimmed}`] },
  )()
}
