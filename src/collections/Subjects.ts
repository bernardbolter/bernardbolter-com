import type { CollectionConfig } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'
import { SUBJECT_TYPE_OPTIONS } from '@/fields/sourcePhotoShared'

export const Subjects: CollectionConfig = {
  slug: 'subjects',
  labels: { singular: 'Subject', plural: 'Subjects' },
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'wikidataId', 'type'],
    description: 'Places and events depicted in source photographs and paintings.',
  },
  access: {
    read: () => true,
    create: ({ req: { user } }) => isArtistOrAdmin(user),
    update: ({ req: { user } }) => isArtistOrAdmin(user),
    delete: ({ req: { user } }) => isArtistOrAdmin(user),
  },
  fields: [
    {
      name: 'label',
      type: 'text',
      required: true,
      localized: true,
    },
    {
      name: 'wikidataId',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { description: 'Wikidata item id, e.g. Q82425.' },
    },
    {
      name: 'type',
      type: 'select',
      options: [...SUBJECT_TYPE_OPTIONS],
      defaultValue: 'other',
    },
    { name: 'lat', type: 'number' },
    { name: 'lng', type: 'number' },
    { name: 'notes', type: 'textarea' },
  ],
}
