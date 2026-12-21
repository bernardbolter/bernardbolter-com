import type { CollectionConfig } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'
import { NEIGHBOURHOOD_LEVEL_OPTIONS, SOURCE_PHOTO_CITY_OPTIONS } from '@/fields/sourcePhotoShared'
import {
  neighbourhoodsBeforeChange,
  neighbourhoodsValidateBoundary,
} from '@/hooks/neighbourhoodsBeforeChange'
import { validateGeoJsonBoundary } from '@/lib/sourcePhotos/geo'

export const Neighbourhoods: CollectionConfig = {
  slug: 'neighbourhoods',
  labels: { singular: 'Neighbourhood', plural: 'Neighbourhoods' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'city', 'level', 'published'],
    description: 'Neighbourhood boundaries used to place source photographs.',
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
    beforeValidate: [neighbourhoodsValidateBoundary],
    beforeChange: [neighbourhoodsBeforeChange],
  },
  fields: [
    {
      name: 'published',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
    {
      name: 'name',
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
      admin: {
        description: 'Auto-generated from name on create. Locked thereafter.',
      },
    },
    {
      name: 'city',
      type: 'select',
      required: true,
      options: [...SOURCE_PHOTO_CITY_OPTIONS],
      index: true,
    },
    {
      name: 'level',
      type: 'select',
      defaultValue: 'neighbourhood',
      options: [...NEIGHBOURHOOD_LEVEL_OPTIONS],
      index: true,
    },
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'neighbourhoods',
    },
    {
      name: 'neighbours',
      type: 'relationship',
      relationTo: 'neighbourhoods',
      hasMany: true,
      admin: {
        readOnly: true,
        description: 'Computed from touching or overlapping boundaries.',
      },
    },
    {
      name: 'centroidLat',
      type: 'number',
      admin: { readOnly: true },
    },
    {
      name: 'centroidLng',
      type: 'number',
      admin: { readOnly: true },
    },
    {
      name: 'boundary',
      type: 'json',
      admin: {
        description: 'GeoJSON Polygon or MultiPolygon. Coordinates are [lng, lat].',
      },
      validate: (value: unknown) => validateGeoJsonBoundary(value),
    },
    {
      name: 'intro',
      type: 'text',
      localized: true,
    },
    {
      name: 'video',
      type: 'upload',
      relationTo: 'media',
    },
  ],
}
