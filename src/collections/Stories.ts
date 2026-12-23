import type { CollectionConfig } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'

export const STORY_STATUS_OPTIONS = [
  { label: 'Idea', value: 'idea' },
  { label: 'Chosen', value: 'chosen' },
  { label: 'Ready', value: 'ready' },
  { label: 'Filmed', value: 'filmed' },
] as const

export const STORY_CLAIM_STATUS_OPTIONS = [
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Single source', value: 'single-source' },
  { label: 'Legend', value: 'legend' },
  { label: 'Unchecked', value: 'unchecked' },
] as const

export const Stories: CollectionConfig = {
  slug: 'stories',
  labels: { singular: 'Story', plural: 'Stories' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'artwork', 'neighbourhood', 'updatedAt'],
    description:
      'Private stories about a place. Optional — never required to finish a painting.',
  },
  access: {
    read: ({ req: { user } }) => Boolean(user),
    create: ({ req: { user } }) => isArtistOrAdmin(user),
    update: ({ req: { user } }) => isArtistOrAdmin(user),
    delete: ({ req: { user } }) => isArtistOrAdmin(user),
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'idea',
      options: [...STORY_STATUS_OPTIONS],
      admin: { position: 'sidebar' },
    },
    {
      name: 'artwork',
      type: 'relationship',
      relationTo: 'artworks',
    },
    {
      name: 'neighbourhood',
      type: 'relationship',
      relationTo: 'neighbourhoods',
    },
    {
      name: 'oneLine',
      type: 'text',
    },
    {
      name: 'teaser',
      type: 'textarea',
      localized: true,
    },
    {
      name: 'story',
      type: 'textarea',
      admin: {
        description: 'The order of events, for Bernard to tell in his own way.',
      },
    },
    {
      name: 'personalTouches',
      type: 'array',
      labels: { singular: 'Personal touch', plural: 'Personal touches' },
      fields: [
        {
          name: 'quote',
          type: 'textarea',
          admin: { description: 'Saved exactly as said.' },
        },
      ],
    },
    {
      name: 'claims',
      type: 'array',
      labels: { singular: 'Claim', plural: 'Claims' },
      fields: [
        { name: 'claim', type: 'textarea' },
        { name: 'sourceName', type: 'text' },
        { name: 'sourceUrl', type: 'text' },
        { name: 'page', type: 'text' },
        {
          name: 'status',
          type: 'select',
          defaultValue: 'unchecked',
          options: [...STORY_CLAIM_STATUS_OPTIONS],
        },
      ],
    },
    {
      name: 'visuals',
      type: 'array',
      labels: { singular: 'Visual', plural: 'Visuals' },
      fields: [
        {
          name: 'photo',
          type: 'relationship',
          relationTo: 'source-photos',
        },
        { name: 'note', type: 'textarea' },
      ],
    },
    {
      name: 'missing',
      type: 'textarea',
    },
  ],
}
