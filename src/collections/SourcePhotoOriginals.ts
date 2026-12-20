import fs from 'node:fs'

import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access/isArtistOrAdmin'
import { getSourcePhotosRoot, studioSourcePhotoOriginalApiPath } from '@/lib/sourcePhotos/paths'

const originalsRoot = getSourcePhotosRoot()
fs.mkdirSync(originalsRoot, { recursive: true })

/**
 * Local-disk originals for the central photo archive.
 * No cloud adapter — files live under SOURCE_PHOTOS_ROOT (default ~/data/source-photos).
 * Never public. Served only through the auth-gated Studio route.
 */
export const SourcePhotoOriginals: CollectionConfig = {
  slug: 'source-photo-originals',
  labels: {
    singular: 'Source photo original',
    plural: 'Source photo originals',
  },
  admin: {
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'mimeType', 'filesize', 'updatedAt'],
    description:
      'Full-resolution source photographs on local disk. Admin only. Not stored on R2.',
    hidden: ({ user }) => !isAdmin(user),
  },
  access: {
    read: ({ req: { user } }) => isAdmin(user),
    create: ({ req: { user } }) => isAdmin(user),
    update: ({ req: { user } }) => isAdmin(user),
    delete: ({ req: { user } }) => isAdmin(user),
  },
  upload: {
    staticDir: originalsRoot,
    mimeTypes: ['image/*'],
    crop: false,
    focalPoint: false,
  },
  hooks: {
    afterRead: [
      ({ doc }) => {
        if (doc?.filename) {
          doc.url = studioSourcePhotoOriginalApiPath(String(doc.filename))
        }
        return doc
      },
    ],
  },
  fields: [],
}
