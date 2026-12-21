import type { CollectionConfig } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'
import { slugifyStudioTitle } from '@/lib/studio/slugify'

export const PhotoCollections: CollectionConfig = {
  slug: 'photo-collections',
  labels: { singular: 'Photo collection', plural: 'Photo collections' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug'],
    description: 'Ordered sets of source photographs.',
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
    beforeChange: [
      ({ data, operation, originalDoc }) => {
        if (!data) return data
        if (operation === 'create' && (!data.slug || !String(data.slug).trim())) {
          const title = typeof data.title === 'string' ? data.title : 'collection'
          data.slug = slugifyStudioTitle(title)
        }
        if (operation === 'update' && originalDoc?.slug) {
          data.slug = originalDoc.slug
        }
        return data
      },
    ],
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
      name: 'description',
      type: 'textarea',
      localized: true,
    },
    {
      name: 'photos',
      type: 'relationship',
      relationTo: 'source-photos',
      hasMany: true,
      admin: { description: 'Ordered. Drag in admin, or use the Studio collection editor.' },
    },
  ],
}
