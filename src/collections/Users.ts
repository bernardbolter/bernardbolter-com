import type { CollectionConfig } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
  },
  auth: {
    useAPIKey: true,
  },
  access: {
    // Admin UI is staff-only; readers authenticate via API key only.
    admin: ({ req: { user } }) => isArtistOrAdmin(user),
    create: ({ req: { user } }) => isArtistOrAdmin(user),
    read: ({ req: { user } }) => isArtistOrAdmin(user),
    update: ({ req: { user } }) => isArtistOrAdmin(user),
    delete: ({ req: { user } }) => isArtistOrAdmin(user),
  },
  fields: [
    {
      name: 'roles',
      type: 'select',
      hasMany: true,
      required: true,
      defaultValue: ['artist'],
      saveToJWT: true,
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Artist', value: 'artist' },
        { label: 'Reader', value: 'reader' },
      ],
      access: {
        read: () => true,
        update: ({ req: { user } }) =>
          Boolean(
            user &&
              Array.isArray((user as { roles?: string[] }).roles) &&
              (user as { roles: string[] }).roles.includes('admin'),
          ),
      },
    },
  ],
}
