import type { Payload } from 'payload'

import { cityRelationSlug } from '@/lib/sourcePhotos/cityRelation'
import type { FeedLocale } from '@/lib/mapFeeds/locale'

export async function buildOutlinesFeed(payload: Payload, locale: FeedLocale, citySlug: string) {
  const cityFound = await payload.find({
    collection: 'neighbourhoods',
    where: {
      and: [{ slug: { equals: citySlug } }, { level: { equals: 'city' } }],
    },
    limit: 1,
    depth: 0,
    locale,
    fallbackLocale: 'en',
    overrideAccess: true,
    select: {
      slug: true,
      name: true,
      published: true,
      attribution: true,
    },
  })
  const city = cityFound.docs[0]
  if (!city || city.published !== true) {
    return null
  }

  const found = await payload.find({
    collection: 'neighbourhoods',
    where: {
      and: [
        { published: { equals: true } },
        { hidden: { not_equals: true } },
        { city: { equals: city.id } },
      ],
    },
    limit: 2000,
    pagination: false,
    depth: 1,
    locale,
    fallbackLocale: 'en',
    overrideAccess: true,
    select: {
      slug: true,
      name: true,
      outline: true,
      city: true,
      published: true,
    },
  })

  return {
    locale,
    city: city.slug,
    credit: typeof city.attribution === 'string' ? city.attribution : null,
    neighbourhoods: found.docs
      .filter((doc) => cityRelationSlug(doc.city) === citySlug || doc.id === city.id)
      .map((doc) => ({
        slug: doc.slug,
        name: typeof doc.name === 'string' ? doc.name : doc.slug,
        outline: doc.outline ?? null,
      })),
  }
}
