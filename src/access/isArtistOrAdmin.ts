import type { FieldAccess } from 'payload'

function userRoles(user: unknown): string[] {
  if (!user || typeof user !== 'object') return []
  const roles = (user as { roles?: string[] | null }).roles
  return Array.isArray(roles) ? roles : []
}

/** Logged-in CMS users with `admin` or `artist` role may read/update private artwork fields. */
export function isArtistOrAdmin(user: unknown): boolean {
  const roles = userRoles(user)
  return roles.includes('admin') || roles.includes('artist')
}

/** Admin role only — used for source-photo originals, which are never public. */
export function isAdmin(user: unknown): boolean {
  return userRoles(user).includes('admin')
}

/**
 * Staff plus API `reader` role — full collection read (incl. drafts).
 * Does not grant create/update/delete or private field access.
 */
export function isStaffOrReader(user: unknown): boolean {
  const roles = userRoles(user)
  return roles.includes('admin') || roles.includes('artist') || roles.includes('reader')
}

/** Hide pricing, sales, and provenance from anonymous/API consumers; staff only. */
export const privateFieldAccess: {
  read: FieldAccess
  update: FieldAccess
} = {
  read: ({ req: { user } }) => isArtistOrAdmin(user),
  update: ({ req: { user } }) => isArtistOrAdmin(user),
}

/** Admin-only (e.g. collector acquisition price — never staff/artist read via API). */
export const adminOnlyFieldAccess: {
  read: FieldAccess
  update: FieldAccess
} = {
  read: ({ req: { user } }) =>
    Boolean(
      user &&
        Array.isArray((user as { roles?: string[] }).roles) &&
        (user as { roles: string[] }).roles.includes('admin'),
    ),
  update: ({ req: { user } }) => isArtistOrAdmin(user),
}

/** Public read (e.g. editions on the website); CMS edits still staff-only. */
export const publicReadStaffWriteAccess: {
  read: FieldAccess
  update: FieldAccess
} = {
  read: () => true,
  update: ({ req: { user } }) => isArtistOrAdmin(user),
}
