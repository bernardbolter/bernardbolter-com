import type { CollectionAfterChangeHook } from 'payload'

import { revalidateArchive } from '@/lib/cache/revalidateArchive'
import type { Event } from '@/payload-types'

export const eventAfterChange: CollectionAfterChangeHook<Event> = ({ doc }) => {
  const paths = ['/cv']
  const tags = ['events']
  if (typeof doc.slug === 'string' && doc.slug) {
    paths.push(`/events/${doc.slug}`)
    tags.push(`event-${doc.slug}`)
  }
  revalidateArchive({ paths, tags })
  return doc
}
