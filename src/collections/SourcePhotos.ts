import type { CollectionConfig, Where } from 'payload'

import { isAdmin, isArtistOrAdmin, privateFieldAccess } from '@/access/isArtistOrAdmin'
import {
  SOURCE_PHOTO_CROP_ASPECT_OPTIONS,
  SOURCE_PHOTO_DATE_PRECISION_OPTIONS,
  SOURCE_PHOTO_HOLD_STATE_OPTIONS,
  SOURCE_PHOTO_LICENCE_OPTIONS,
  SOURCE_PHOTO_SKY_ROOM_OPTIONS,
  SOURCE_PHOTO_SOURCE_TYPE_OPTIONS,
  SOURCE_PHOTO_STATUS_OPTIONS,
  SOURCE_PHOTO_USE_OPTIONS,
  SOURCE_PHOTO_USED_IN_KIND_OPTIONS,
} from '@/fields/sourcePhotoShared'
import { sourcePhotosAfterChange } from '@/hooks/sourcePhotosAfterChange'
import { sourcePhotosAfterRead } from '@/hooks/sourcePhotosAfterRead'
import { sourcePhotosBeforeChange } from '@/hooks/sourcePhotosBeforeChange'

export const SourcePhotos: CollectionConfig = {
  slug: 'source-photos',
  labels: { singular: 'Source photo', plural: 'Source photos' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'city', 'use', 'status', 'sourceType', 'fitsA4', 'fitsA3'],
    description:
      'Central photo archive. Originals stay on local disk; webImage is the R2 JPEG used by the catalogue.',
  },
  access: {
    read: ({ req: { user } }) => {
      if (isArtistOrAdmin(user)) return true
      const publishedOnly: Where = {
        and: [{ published: { equals: true } }, { sourceType: { not_equals: 'client' } }],
      }
      return publishedOnly
    },
    create: ({ req: { user } }) => isArtistOrAdmin(user),
    update: ({ req: { user } }) => isArtistOrAdmin(user),
    delete: ({ req: { user } }) => isArtistOrAdmin(user),
  },
  hooks: {
    beforeChange: [sourcePhotosBeforeChange],
    afterChange: [sourcePhotosAfterChange],
    afterRead: [sourcePhotosAfterRead],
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
      admin: {
        readOnly: true,
        description: 'Computed from hold state and linked paintings.',
      },
    },
    {
      name: 'sourceType',
      type: 'select',
      options: [...SOURCE_PHOTO_SOURCE_TYPE_OPTIONS],
      index: true,
    },
    {
      name: 'clientPermission',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        condition: (data) => data?.sourceType === 'client',
      },
    },
    {
      name: 'clientPermissionNote',
      type: 'textarea',
      admin: {
        condition: (data) => data?.sourceType === 'client',
      },
    },
    {
      name: 'copies',
      type: 'array',
      labels: { singular: 'Copy', plural: 'Copies' },
      fields: [
        { name: 'sourceUrl', type: 'text' },
        { name: 'institution', type: 'text' },
        { name: 'licence', type: 'text' },
        { name: 'pixelWidth', type: 'number' },
        { name: 'pixelHeight', type: 'number' },
        { name: 'note', type: 'textarea' },
        { name: 'isOriginal', type: 'checkbox', defaultValue: false },
      ],
    },
    {
      name: 'phash',
      type: 'text',
      admin: {
        readOnly: true,
        description: '64-bit dHash of the original, hex. Used for duplicate warnings.',
      },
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
      name: 'dateFrom',
      type: 'number',
    },
    {
      name: 'dateTo',
      type: 'number',
    },
    {
      name: 'datePrecision',
      type: 'select',
      options: [...SOURCE_PHOTO_DATE_PRECISION_OPTIONS],
    },
    {
      name: 'imageCaptureType',
      type: 'relationship',
      relationTo: 'image-capture-technologies',
    },
    {
      name: 'captureNote',
      type: 'text',
      localized: true,
      admin: {
        description:
          'What you can see in this picture because of how it was made. Only if the process is known.',
      },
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
      type: 'relationship',
      relationTo: 'neighbourhoods',
      index: true,
      filterOptions: {
        level: { equals: 'city' },
      },
    },
    {
      name: 'neighbourhood',
      type: 'relationship',
      relationTo: 'neighbourhoods',
      admin: {
        description:
          'Filled from the object point against neighbourhood boundaries unless overridden.',
      },
    },
    {
      name: 'neighbourhoodOverride',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'When set, the neighbourhood was chosen by hand. Clear it to return to auto.',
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
      name: 'depicts',
      type: 'relationship',
      relationTo: 'subjects',
      hasMany: true,
    },
    {
      name: 'skyRoom',
      type: 'select',
      options: [...SOURCE_PHOTO_SKY_ROOM_OPTIONS],
    },
    {
      name: 'conditionNotes',
      type: 'textarea',
    },
    {
      name: 'crops',
      type: 'array',
      labels: { singular: 'Crop', plural: 'Crops' },
      admin: {
        hidden: true,
        description:
          'Unused. Bernard transfers the whole photo; placement lives on the painting photoRect. Drop this field in the next schema cleanup.',
      },
      fields: [
        {
          name: 'aspect',
          type: 'select',
          options: [...SOURCE_PHOTO_CROP_ASPECT_OPTIONS],
          required: true,
        },
        { name: 'x', type: 'number', min: 0, max: 1, required: true },
        { name: 'y', type: 'number', min: 0, max: 1, required: true },
        { name: 'w', type: 'number', min: 0, max: 1, required: true },
        { name: 'h', type: 'number', min: 0, max: 1, required: true },
      ],
    },
    {
      name: 'hold',
      type: 'group',
      fields: [
        {
          name: 'state',
          type: 'select',
          defaultValue: 'none',
          options: [...SOURCE_PHOTO_HOLD_STATE_OPTIONS],
        },
        { name: 'inquiryRef', type: 'text' },
        { name: 'until', type: 'date' },
      ],
    },
    {
      name: 'usedIn',
      type: 'array',
      labels: { singular: 'Use', plural: 'Used in' },
      fields: [
        {
          name: 'kind',
          type: 'select',
          options: [...SOURCE_PHOTO_USED_IN_KIND_OPTIONS],
          required: true,
        },
        { name: 'url', type: 'text' },
        { name: 'date', type: 'date' },
        { name: 'note', type: 'textarea' },
      ],
    },
    {
      name: 'storyNotes',
      type: 'richText',
      localized: true,
      access: privateFieldAccess,
      admin: {
        description: 'Offbeat story candidates and sources. Private.',
      },
    },
    {
      name: 'notes',
      type: 'textarea',
      access: privateFieldAccess,
    },
    {
      name: 'linkedArtworks',
      type: 'json',
      virtual: true,
      admin: {
        readOnly: true,
        description:
          'Paintings linked through ach.sourcePhotoLinks, with role. Payload join cannot carry the array-row role.',
      },
    },
    {
      name: 'statusReason',
      type: 'text',
      virtual: true,
      admin: { readOnly: true },
    },
  ],
}
