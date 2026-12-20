import type { Access, FieldAccess } from 'payload'

import { isArtistOrAdmin, isStaffOrReader } from '@/access/isArtistOrAdmin'

/** Field-level `read` / `update` for private data (artist or admin only). */
export const artistOrAdmin: FieldAccess = ({ req: { user } }) => isArtistOrAdmin(user)

/** Collection `read`: staff/reader see all; anonymous/public see published rows only. */
export const isPublished: Access = ({ req: { user } }) => {
  if (isStaffOrReader(user)) return true
  return { status: { equals: 'published' } }
}
