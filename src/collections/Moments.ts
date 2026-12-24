import type { CollectionConfig } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'
import { HOLIDAYS } from '@/lib/is/holidays'
import { WEEKDAYS } from '@/lib/is/types'

export const Moments: CollectionConfig = {
  slug: 'moments',
  labels: { singular: 'Moment', plural: 'Moments' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'specialDay', 'updatedAt'],
    description: 'Named, reusable “when” for Is sentences.',
  },
  access: {
    read: ({ req: { user } }) => Boolean(user),
    create: ({ req: { user } }) => isArtistOrAdmin(user),
    update: ({ req: { user } }) => isArtistOrAdmin(user),
    delete: ({ req: { user } }) => isArtistOrAdmin(user),
  },
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        const used = await req.payload.find({
          collection: 'now-lines',
          where: { moments: { contains: id } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })
        if (used.totalDocs > 0) {
          throw new Error('This moment is used by a sentence and cannot be deleted.')
        }
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true },
    { name: 'slug', type: 'text', required: true, unique: true, index: true },
    { name: 'note', type: 'textarea' },
    {
      name: 'days',
      type: 'select',
      hasMany: true,
      options: WEEKDAYS.map((day) => ({ label: day, value: day })),
      admin: { description: 'Empty means every day.' },
    },
    {
      name: 'timeRanges',
      type: 'array',
      labels: { singular: 'Time range', plural: 'Time ranges' },
      admin: { description: 'HH:MM. May cross midnight. Empty means all day.' },
      fields: [
        { name: 'from', type: 'text', required: true },
        { name: 'to', type: 'text', required: true },
      ],
    },
    {
      name: 'dateRanges',
      type: 'array',
      labels: { singular: 'Date range', plural: 'Date ranges' },
      admin: { description: 'Month and day, every year. May cross New Year.' },
      fields: [
        { name: 'fromMonth', type: 'number', required: true, min: 1, max: 12 },
        { name: 'fromDay', type: 'number', required: true, min: 1, max: 31 },
        { name: 'toMonth', type: 'number', required: true, min: 1, max: 12 },
        { name: 'toDay', type: 'number', required: true, min: 1, max: 31 },
      ],
    },
    {
      name: 'dates',
      type: 'array',
      labels: { singular: 'Exact date', plural: 'Exact dates' },
      fields: [{ name: 'date', type: 'date', required: true }],
    },
    {
      name: 'holidays',
      type: 'select',
      hasMany: true,
      options: HOLIDAYS.map((holiday) => ({
        label: `${holiday.name.en} (${holiday.place})`,
        value: holiday.key,
      })),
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
      name: 'places',
      type: 'relationship',
      relationTo: 'neighbourhoods',
      hasMany: true,
      admin: {
        description:
          'Empty means everywhere. With a place, the moment counts there and in the areas inside it.',
      },
    },
    {
      name: 'specialDay',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Treat like a holiday, for a neighbourhood’s own days.',
      },
    },
  ],
}
