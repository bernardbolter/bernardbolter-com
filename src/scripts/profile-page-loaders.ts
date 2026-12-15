/**
 * Time statement/vision loaders against the configured DB (no Next cache).
 *
 *   npx tsx src/scripts/profile-page-loaders.ts
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

import { getPayload } from 'payload'
import config from '@/payload.config'
import { attachPublicSessionRefs } from '@/lib/artist/attachPublicSessionRefs'
import { getPublishedArtworkForPage } from '@/lib/payload/artworkPage'
import { fetchArtworkClipEmbeddingRecord } from '@/lib/payload/clipEmbedding'
import { fetchArtworkDinov2EmbeddingRecord } from '@/lib/payload/dinov2Embedding'
import { getSimilarArtworksForPage } from '@/lib/payload/similarArtworksPage'
import type { Artist } from '@/payload-types'

async function timed<T>(label: string, fn: () => Promise<T>): Promise<T> {
  const t0 = performance.now()
  try {
    const value = await fn()
    console.log(JSON.stringify({ label, ms: Math.round(performance.now() - t0), ok: true }))
    return value
  } catch (err) {
    console.log(
      JSON.stringify({
        label,
        ms: Math.round(performance.now() - t0),
        ok: false,
        err: err instanceof Error ? err.message : String(err),
      }),
    )
    throw err
  }
}

async function main() {
  // Bypass Next unstable_cache wrappers used by public loaders.
  process.env.NODE_ENV = 'development'

  const payload = await timed('getPayload', () => getPayload({ config }))

  const artistRaw = await timed('artists.find depth=3', async () => {
    const result = await payload.find({
      collection: 'artists',
      locale: 'en',
      limit: 1,
      depth: 3,
      overrideAccess: false,
    })
    return result.docs[0] as Artist | undefined
  })

  if (!artistRaw) {
    console.log(JSON.stringify({ error: 'no artist' }))
    return
  }

  const artist = await timed('attachPublicSessionRefs', () =>
    attachPublicSessionRefs(artistRaw),
  )

  const through = (artist.statementThroughlines ?? []).find((e) => e.slug === 'sky-to-orbit')
  console.log(
    JSON.stringify({
      throughlines: artist.statementThroughlines?.length ?? 0,
      bioEntries: artist.bioTimelineEntries?.length ?? 0,
      skyToOrbit: Boolean(through),
      linkedArtworks: through?.linkedArtworkSlugs?.length ?? 0,
      reinforcingSessions: through?.reinforcingSessions?.length ?? 0,
    }),
  )

  await timed('artists.find depth=0', async () => {
    const result = await payload.find({
      collection: 'artists',
      locale: 'en',
      limit: 1,
      depth: 0,
      overrideAccess: false,
    })
    return result.docs[0]
  })

  await timed('artists.find depth=2', async () => {
    const result = await payload.find({
      collection: 'artists',
      locale: 'en',
      limit: 1,
      depth: 2,
      overrideAccess: false,
    })
    return result.docs[0]
  })

  const artwork = await timed('artworkPage the-thinker', () =>
    getPublishedArtworkForPage('the-thinker'),
  )
  if (!artwork || typeof artwork.id !== 'number') {
    console.log(JSON.stringify({ error: 'no artwork' }))
    return
  }

  await timed('clipEmbeddingRecord', () => fetchArtworkClipEmbeddingRecord(artwork.id))
  await timed('dinov2EmbeddingRecord', () => fetchArtworkDinov2EmbeddingRecord(artwork.id))
  await timed('similar clip', () => getSimilarArtworksForPage(artwork.id, 3, 'clip_embedding'))
  await timed('similar dinov2', () =>
    getSimilarArtworksForPage(artwork.id, 3, 'dinov2_embedding'),
  )

  await timed('artworkPage venice-biennale-2007', () =>
    getPublishedArtworkForPage('venice-biennale-2007'),
  )
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
