import type { CollectionAfterChangeHook } from 'payload'

import {
  artworkSlugImagePurgeUrls,
  mediaObjectPurgeUrls,
} from '@/lib/cache/artworkImagePurgeUrls'
import { revalidateArchive } from '@/lib/cache/revalidateArchive'
import { setR2ObjectCacheControl } from '@/lib/media/r2Object'

function revalidateFrontendArtworkPaths(slugs: string[], imageUrls: string[]) {
  const paths = ['/']
  for (const slug of slugs) {
    const path = `/${slug}`
    paths.push(path, `${path}/vision`)
  }
  revalidateArchive({ tags: ['artworks'], paths, imageUrls })
}

/** Payload s3Storage has no CacheControl option — stamp it after upload. */
async function ensureMediaObjectCacheControl(filename: unknown): Promise<void> {
  if (typeof filename !== 'string' || !filename.trim()) return
  const key = filename.trim().replace(/^\//, '')
  // Local inbox / studio paths are not on the public images host.
  if (key.startsWith('field-notes-inbox/') || key.includes('..')) return
  try {
    await setR2ObjectCacheControl(key)
  } catch (error) {
    console.error('[mediaAfterChange] Cache-Control metadata failed', { key, error })
  }
}

/** Bust frontend cache when a media file is replaced or its metadata changes. */
export const mediaAfterChange: CollectionAfterChangeHook = async ({ doc, req, operation }) => {
  if (operation !== 'create' && operation !== 'update') {
    return doc
  }

  try {
    void (async () => {
      await ensureMediaObjectCacheControl(doc.filename)

      const { docs } = await req.payload.find({
        collection: 'artworks',
        where: {
          or: [
            { primaryImage: { equals: doc.id } },
            { posterImage: { equals: doc.id } },
            { 'alternateViewImages.image': { equals: doc.id } },
            { 'detailImages.image': { equals: doc.id } },
          ],
        },
        depth: 0,
        limit: 500,
        select: { slug: true },
      })

      const slugs = docs
        .map((row) => (typeof row.slug === 'string' ? row.slug.trim() : ''))
        .filter(Boolean)

      const imageUrls = [
        ...mediaObjectPurgeUrls(doc),
        ...slugs.flatMap((slug) => artworkSlugImagePurgeUrls(slug)),
      ]

      if (slugs.length > 0 || imageUrls.length > 0) {
        revalidateFrontendArtworkPaths(slugs, imageUrls)
      }
    })()
  } catch {
    // No Next.js static generation store (seed scripts, tests)
  }

  return doc
}
