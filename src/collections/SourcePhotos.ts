import type { CollectionConfig } from 'payload'

import { isAdmin, isArtistOrAdmin } from '@/access/isArtistOrAdmin'
import {
  SOURCE_PHOTO_CITY_OPTIONS,
  SOURCE_PHOTO_LICENCE_OPTIONS,
  SOURCE_PHOTO_STATUS_OPTIONS,
  SOURCE_PHOTO_USE_OPTIONS,
} from '@/fields/sourcePhotoShared'
import { sourcePhotosAfterChange } from '@/hooks/sourcePhotosAfterChange'
import { sourcePhotosBeforeChange } from '@/hooks/sourcePhotosBeforeChange'

export const SourcePhotos: CollectionConfig = {
  slug: 'source-photos',
  labels: { singular: 'Source photo', plural: 'Source photos' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'city', 'use', 'status', 'fitsA4', 'fitsA3'],
    description:
      'Central photo archive. Originals stay on local disk; webImage is the R2 JPEG used by the catalogue.',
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
    beforeChange: [sourcePhotosBeforeChange],
    afterChange: [sourcePhotosAfterChange],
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
      localized: true,
    },
    {
      name: 'altText',
      type: 'text',
      localized: true,
    },
    {
      name: 'original',
      type: 'upload',
      relationTo: 'source-photo-originals',
      access: {
        read: ({ req: { user } }) => isAdmin(user),
        update: ({ req: { user } }) => isAdmin(user),
        create: ({ req: { user } }) => isAdmin(user),
      },
      admin: {
        description: 'Full-resolution original on local disk. Admin only. Never public.',
      },
    },
    {
      name: 'webImage',
      type: 'upload',
      relationTo: 'media',
      admin: {
        readOnly: true,
        description:
          'JPEG web copy on R2, generated from the original (long side 2000 px, quality 82, sRGB). Regenerated when the original changes. 400/800/1200 derivatives are written beside it.',
      },
    },
    {
      name: 'pixelWidth',
      type: 'number',
      admin: { readOnly: true },
    },
    {
      name: 'pixelHeight',
      type: 'number',
      admin: { readOnly: true },
    },
    {
      name: 'fitsA4',
      type: 'checkbox',
      admin: {
        description:
          'Set from the original long side (≥ 1500 px). Editable afterwards; a manual value is kept until the original file changes.',
      },
    },
    {
      name: 'fitsA3',
      type: 'checkbox',
      admin: {
        description:
          'Set from the original long side (≥ 2120 px). Editable afterwards; a manual value is kept until the original file changes.',
      },
    },
    {
      name: 'sharpEnough',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: 'Set by hand after inspecting the original.' },
    },
    {
      name: 'use',
      type: 'select',
      options: [...SOURCE_PHOTO_USE_OPTIONS],
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'available',
      options: [...SOURCE_PHOTO_STATUS_OPTIONS],
    },
    {
      name: 'creator',
      type: 'text',
    },
    {
      name: 'creatorWikidataUri',
      type: 'text',
    },
    {
      name: 'approximateDate',
      type: 'text',
      admin: { description: 'Human-readable date. e.g. c. 1861 or 1895–1900.' },
    },
    {
      name: 'approximateDateYear',
      type: 'number',
      admin: { readOnly: true },
    },
    {
      name: 'imageCaptureType',
      type: 'relationship',
      relationTo: 'image-capture-technologies',
    },
    {
      name: 'wikidataUri',
      type: 'text',
    },
    {
      name: 'sourceUrl',
      type: 'text',
      admin: { description: 'Commons file page or museum catalogue page.' },
    },
    {
      name: 'institution',
      type: 'text',
    },
    {
      name: 'institutionWikidataUri',
      type: 'text',
    },
    {
      name: 'institutionUrl',
      type: 'text',
    },
    {
      name: 'licence',
      type: 'select',
      options: [...SOURCE_PHOTO_LICENCE_OPTIONS],
    },
    {
      name: 'licenceUrl',
      type: 'text',
    },
    {
      name: 'credit',
      type: 'text',
      admin: {
        readOnly: true,
        description: 'Assembled from creator, title, date, institution, licence.',
      },
    },
    {
      name: 'city',
      type: 'select',
      options: [...SOURCE_PHOTO_CITY_OPTIONS],
      index: true,
    },
    {
      name: 'neighbourhood',
      type: 'relationship',
      relationTo: 'neighbourhoods',
      admin: {
        description:
          'Filled from the object point against neighbourhood boundaries unless set by hand.',
      },
    },
    {
      name: 'objectLat',
      type: 'number',
    },
    {
      name: 'objectLng',
      type: 'number',
    },
    {
      name: 'viewpointLat',
      type: 'number',
    },
    {
      name: 'viewpointLng',
      type: 'number',
    },
    {
      name: 'bearing',
      type: 'number',
      min: 0,
      max: 360,
      admin: {
        description:
          'Degrees 0–360. Computed from viewpoint → object when both points exist and bearing is empty or unlocked.',
      },
    },
    {
      name: 'bearingLocked',
      type: 'checkbox',
      defaultValue: false,
    },
    {
      name: 'streetView',
      type: 'group',
      fields: [
        { name: 'panoId', type: 'text' },
        { name: 'heading', type: 'number' },
        { name: 'pitch', type: 'number' },
        { name: 'fov', type: 'number' },
      ],
    },
    {
      name: 'storyNotes',
      type: 'richText',
      localized: true,
      admin: {
        description: 'Offbeat story candidates and sources.',
      },
    },
    {
      name: 'notes',
      type: 'textarea',
    },
    {
      name: 'artworks',
      type: 'join',
      collection: 'artworks',
      on: 'ach.sourcePhotos',
      admin: {
        description:
          'Artworks whose ACH source-photo list includes this photograph. Edit membership on the artwork.',
      },
    },
  ],
}
