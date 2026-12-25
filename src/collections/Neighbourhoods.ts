import type { CollectionConfig } from 'payload'

import { isArtistOrAdmin, privateFieldAccess } from '@/access/isArtistOrAdmin'
import {
  NEIGHBOURHOOD_LEVEL_OPTIONS,
  NEIGHBOURHOOD_PRIMARY_LEVEL_OPTIONS,
  NEIGHBOURHOOD_RELEASE_STATE_OPTIONS,
} from '@/fields/sourcePhotoShared'
import {
  neighbourhoodsAfterChange,
  neighbourhoodsBeforeChange,
  neighbourhoodsValidateBoundary,
} from '@/hooks/neighbourhoodsBeforeChange'
import { validateIanaTimeZone } from '@/fields/ianaTimeZone'
import { validateGeoJsonBoundary } from '@/lib/sourcePhotos/geo'
import { validateStreets } from '@/lib/sourcePhotos/outline'

export const Neighbourhoods: CollectionConfig = {
  slug: 'neighbourhoods',
  labels: { singular: 'Neighbourhood', plural: 'Neighbourhoods' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'city', 'level', 'releaseState', 'published'],
    description: 'City, district, and neighbourhood records used to place source photographs.',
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
    afterChange: [neighbourhoodsAfterChange],
  },
  fields: [
    {
      name: 'published',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
    {
      name: 'hidden',
      type: 'checkbox',
      defaultValue: false,
      access: privateFieldAccess,
      admin: {
        position: 'sidebar',
        description: 'Water-only or otherwise excluded from Studio lists, the pool, and neighbour lists.',
      },
    },
    {
      name: 'releaseState',
      type: 'select',
      defaultValue: 'researching',
      options: [...NEIGHBOURHOOD_RELEASE_STATE_OPTIONS],
      access: privateFieldAccess,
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
      index: true,
      admin: {
        description: 'Unique per city. Auto-generated from name on create. Locked thereafter.',
      },
    },
    {
      name: 'city',
      type: 'relationship',
      relationTo: 'neighbourhoods',
      index: true,
      filterOptions: {
        level: { equals: 'city' },
      },
      admin: {
        description: 'City record. Empty on a city record itself until the schema script sets it.',
      },
    },
    {
      name: 'level',
      type: 'select',
      defaultValue: 'neighbourhood',
      options: [...NEIGHBOURHOOD_LEVEL_OPTIONS],
      index: true,
    },
    {
      name: 'primaryLevel',
      type: 'select',
      options: [...NEIGHBOURHOOD_PRIMARY_LEVEL_OPTIONS],
      admin: {
        condition: (data) => data?.level === 'city',
        description: 'The level used as the working neighbourhood for this city.',
      },
    },
    {
      name: 'centreLat',
      type: 'number',
      admin: { condition: (data) => data?.level === 'city' },
    },
    {
      name: 'centreLng',
      type: 'number',
      admin: { condition: (data) => data?.level === 'city' },
    },
    {
      name: 'defaultZoom',
      type: 'number',
      admin: { condition: (data) => data?.level === 'city' },
    },
    {
      name: 'timeZone',
      type: 'text',
      validate: (value: unknown) => validateIanaTimeZone(value),
      admin: {
        condition: (data) => data?.level === 'city',
        description: 'IANA time zone, for example Europe/Berlin. City records only.',
      },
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
      name: 'outline',
      type: 'json',
      admin: {
        description:
          'Simplified boundary for maps. Made from boundary. Shared borders are simplified the same way on both sides.',
      },
      validate: (value: unknown) => validateGeoJsonBoundary(value),
    },
    {
      name: 'streets',
      type: 'json',
      admin: {
        description: 'A few main streets as GeoJSON lines. Coordinates are [lng, lat].',
      },
      validate: (value: unknown) => validateStreets(value),
    },
    {
      name: 'streetsCredit',
      type: 'text',
    },
    {
      name: 'aliases',
      type: 'array',
      labels: { singular: 'Alias', plural: 'Aliases' },
      fields: [{ name: 'alias', type: 'text', required: true }],
    },
    {
      name: 'externalId',
      type: 'text',
      index: true,
      access: privateFieldAccess,
      admin: { description: 'Source code used for re-imports, e.g. ALKIS id, SF name, CBS wijkcode.' },
    },
    {
      name: 'sourceName',
      type: 'text',
    },
    {
      name: 'sourceUrl',
      type: 'text',
    },
    {
      name: 'licence',
      type: 'text',
    },
    {
      name: 'attribution',
      type: 'text',
      admin: {
        description: 'Shown wherever this city’s boundaries are shown.',
      },
    },
    {
      name: 'importedAt',
      type: 'date',
      access: privateFieldAccess,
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
      admin: {
        description: 'One video per neighbourhood, shared by all its paintings.',
      },
    },
    {
      name: 'videoPoster',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'videoCaptions',
      type: 'upload',
      relationTo: 'media',
      admin: { description: 'VTT caption file.' },
    },
  ],
}
