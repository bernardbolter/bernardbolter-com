import os from 'node:os'
import path from 'node:path'

/** Root directory for original source-photo files. Never served publicly. */
export function getSourcePhotosRoot(): string {
  const root = process.env.SOURCE_PHOTOS_ROOT?.trim()
  if (root) return path.resolve(root)
  return path.join(os.homedir(), 'data', 'source-photos')
}

export function resolveAbsolutePathUnderRoot(root: string, relativePath: string): string {
  const resolvedRoot = path.resolve(root)
  const absolute = path.resolve(resolvedRoot, relativePath)
  if (absolute !== resolvedRoot && !absolute.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error('Invalid source photo path')
  }
  return absolute
}

export function studioSourcePhotoOriginalApiPath(filename: string): string {
  return `/api/studio/source-photo-originals/${filename
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')}`
}
