import type { CollectionConfig } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'
import { WEEKDAYS } from '@/lib/is/types'

export const NowLines: CollectionConfig = {
  slug: 'now-lines',
  labels: { singular: 'Now line', plural: 'Now lines' },
  admin: {
    useAsTitle: 'text',
    defaultColumns: ['text', 'active', 'updatedAt'],
    description: 'Lines for the ACH “Is” layer. Matching is done when the page is viewed.',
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
      name: 'places',
      type: 'relationship',
      relationTo: 'neighbourhoods',
      hasMany: true,
      admin: {
        description:
          'City, district, or neighbourhood records. Empty means anywhere.',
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
      name: 'moments',
      type: 'relationship',
      relationTo: 'moments',
      hasMany: true,
      admin: {
        description: 'Empty means any time. Several means any of them.',
      },
    },
    {
      name: 'onlyDays',
      type: 'select',
      hasMany: true,
      options: WEEKDAYS.map((day) => ({ label: day, value: day })),
      admin: {
        description: 'Replaces the days of the moment. Rush hour plus Saturday can use this.',
      },
    },
    {
      name: 'light',
      type: 'select',
      defaultValue: 'any',
      options: [
        { label: 'Any', value: 'any' },
        { label: 'Light', value: 'light' },
        { label: 'Dark', value: 'dark' },
      ],
    },
    {
      name: 'howOften',
      type: 'select',
      defaultValue: 'normal',
      options: [
        { label: 'Often', value: 'often' },
        { label: 'Normal', value: 'normal' },
        { label: 'Rare', value: 'rare' },
      ],
    },
    {
      name: 'active',
      type: 'checkbox',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
  ],
}
