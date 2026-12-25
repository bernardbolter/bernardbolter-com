import type { CollectionConfig } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'
import { toursBeforeValidate } from '@/hooks/toursBeforeChange'
import { validateGeoJsonLine } from '@/lib/sourcePhotos/outline'

export const Tours: CollectionConfig = {
  slug: 'tours',
  labels: { singular: 'Tour', plural: 'Tours' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'published', 'updatedAt'],
    description: 'Ordered walks for acolorfulhistory.com. The stop order lives here, not on the painting.',
  },
  access: {
    read: ({ req: { user } }) => {
      if (isArtistOrAdmin(user)) return true
      return { published: { equals: true } }
    },
    create: ({ req: { user } }) => isArtistOrAdmin(user),
    update: ({ req: { user } }) => isArtistOrAdmin(user),
    delete: ({ req: { user } }) => isArtistOrAdmin(user),
  },
  hooks: {
    beforeValidate: [toursBeforeValidate],
  },
  fields: [
    {
      name: 'published',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
    {
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'idea',
      type: 'textarea',
      localized: true,
    },
    {
      name: 'introduction',
      type: 'textarea',
      localized: true,
    },
    {
      name: 'closing',
      type: 'textarea',
      localized: true,
    },
    {
      name: 'stops',
      type: 'array',
      labels: { singular: 'Stop', plural: 'Stops' },
      admin: {
        description: 'Tour order. The same painting cannot appear twice.',
      },
      fields: [
        {
          name: 'artwork',
          type: 'relationship',
          relationTo: 'artworks',
          required: true,
        },
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          admin: { description: 'One extra picture, for example a detail of an old map.' },
        },
        {
          name: 'caption',
          type: 'text',
          localized: true,
        },
        {
          name: 'credit',
          type: 'text',
        },
      ],
    },
    {
      name: 'stopReadiness',
      type: 'ui',
      admin: {
        components: {
          Field: '/components/admin/TourStopReadinessField#TourStopReadinessField',
        },
      },
    },
    {
      name: 'line',
      type: 'json',
      admin: {
        description: 'GeoJSON LineString or MultiLineString, for example the customs wall. Coordinates are [lng, lat].',
      },
      validate: (value: unknown) => validateGeoJsonLine(value),
    },
    {
      name: 'lineLabel',
      type: 'text',
      localized: true,
    },
    {
      name: 'lineCredit',
      type: 'text',
    },
  ],
}
