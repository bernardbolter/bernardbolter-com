import type { CollectionConfig } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'

export const ProtocolNotes: CollectionConfig = {
  slug: 'protocol-notes',
  labels: { singular: 'Protocol note', plural: 'Protocol notes' },
  admin: {
    useAsTitle: 'note',
    defaultColumns: ['note', 'status', 'date', 'artwork'],
    description: 'Things to change in the protocol next time, noted after a session.',
  },
  access: {
    read: ({ req: { user } }) => Boolean(user),
    create: ({ req: { user } }) => isArtistOrAdmin(user),
    update: ({ req: { user } }) => isArtistOrAdmin(user),
    delete: ({ req: { user } }) => isArtistOrAdmin(user),
  },
  fields: [
    {
      name: 'note',
      type: 'textarea',
      required: true,
    },
    {
      name: 'date',
      type: 'date',
      required: true,
      defaultValue: () => new Date().toISOString(),
      admin: { date: { pickerAppearance: 'dayOnly' } },
    },
    {
      name: 'artwork',
      type: 'relationship',
      relationTo: 'artworks',
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'open',
      options: [
        { label: 'Open', value: 'open' },
        { label: 'Used', value: 'used' },
        { label: 'Dropped', value: 'dropped' },
      ],
    },
  ],
}
