import type { CollectionConfig } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'

export const NOW_LINE_TIME_OF_DAY_OPTIONS = [
  { label: 'Dawn', value: 'dawn' },
  { label: 'Morning', value: 'morning' },
  { label: 'Afternoon', value: 'afternoon' },
  { label: 'Evening', value: 'evening' },
  { label: 'Night', value: 'night' },
] as const

export const NOW_LINE_SEASON_OPTIONS = [
  { label: 'Spring', value: 'spring' },
  { label: 'Summer', value: 'summer' },
  { label: 'Autumn', value: 'autumn' },
  { label: 'Winter', value: 'winter' },
] as const

export const NowLines: CollectionConfig = {
  slug: 'now-lines',
  labels: { singular: 'Now line', plural: 'Now lines' },
  admin: {
    useAsTitle: 'text',
    defaultColumns: ['text', 'active', 'updatedAt'],
    description:
      'Lines for the ACH “Is” layer. Payload stores the lines; the site picks the most specific match.',
  },
  access: {
    read: ({ req: { user } }) => {
      if (user) return true
      return { active: { equals: true } }
    },
    create: ({ req: { user } }) => isArtistOrAdmin(user),
    update: ({ req: { user } }) => isArtistOrAdmin(user),
    delete: ({ req: { user } }) => isArtistOrAdmin(user),
  },
  fields: [
    {
      name: 'text',
      type: 'textarea',
      required: true,
      localized: true,
      admin: {
        description:
          "Must be true whenever it shows: what's usual at this hour, never what's happening right now.",
      },
    },
    {
      name: 'timeOfDay',
      type: 'select',
      hasMany: true,
      options: [...NOW_LINE_TIME_OF_DAY_OPTIONS],
      admin: {
        description: 'Empty means any time of day.',
      },
    },
    {
      name: 'season',
      type: 'select',
      hasMany: true,
      options: [...NOW_LINE_SEASON_OPTIONS],
      admin: {
        description: 'Empty means any season.',
      },
    },
    {
      name: 'places',
      type: 'relationship',
      relationTo: 'neighbourhoods',
      hasMany: true,
      admin: {
        description:
          'City, district, or neighbourhood records. Empty means anywhere. The site prefers artwork, then neighbourhood, district, city, anywhere.',
      },
    },
    {
      name: 'artworks',
      type: 'relationship',
      relationTo: 'artworks',
      hasMany: true,
      admin: {
        description: 'Lines about one spot. Empty unless the line belongs to specific paintings.',
      },
    },
    {
      name: 'active',
      type: 'checkbox',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
  ],
}
