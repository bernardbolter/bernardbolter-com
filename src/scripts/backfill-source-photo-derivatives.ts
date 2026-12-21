/**
 * Backfill 400/800/1200 derivatives for existing source-photo web images.
 * Reuses resizeArtworkDerivatives. Safe to re-run: existing keys are skipped
 * unless --force is passed.
 *
 *   npx tsx src/scripts/backfill-source-photo-derivatives.ts
 *   npx tsx src/scripts/backfill-source-photo-derivatives.ts --force
 *   npx tsx src/scripts/backfill-source-photo-derivatives.ts --dry-run
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env' })
dotenv.config({ path: '.env.local' })

import { getPayload } from 'payload'

import config from '@payload-config'
import {
  generateSourcePhotoWebDerivatives,
  sourcePhotoWebImageUrl,
} from '@/lib/sourcePhotos/webDerivatives'

async function main() {
  const force = process.argv.includes('--force')
  const dryRun = process.argv.includes('--dry-run')
  const payload = await getPayload({ config })

  const found = await payload.find({
    collection: 'source-photos',
    depth: 1,
    limit: 500,
    pagination: false,
    overrideAccess: true,
  })

  let processed = 0
  let skipped = 0
  let errored = 0

  for (const photo of found.docs) {
    const media = photo.webImage && typeof photo.webImage === 'object' ? photo.webImage : null
    const imageUrl = sourcePhotoWebImageUrl(media)
    if (!imageUrl) {
      skipped += 1
      console.log(`skip ${photo.id}: no web image`)
      continue
    }
    if (dryRun) {
      processed += 1
      console.log(`list ${photo.id}: ${imageUrl}`)
      continue
    }
    try {
      const result = await generateSourcePhotoWebDerivatives(photo.id, imageUrl, { force })
      processed += 1
      console.log(
        `photo ${photo.id}: generated ${result.generated.join(',') || '—'} skipped ${result.skipped.join(',') || '—'}`,
      )
      if (result.errors.length > 0) {
        errored += 1
        console.error(`photo ${photo.id} errors`, result.errors)
      }
    } catch (error) {
      errored += 1
      console.error(`photo ${photo.id} failed`, error)
    }
  }

  console.log(
    JSON.stringify({
      total: found.docs.length,
      processed,
      skipped,
      errored,
      dryRun,
      force,
    }),
  )

  const destroy = (payload.db as { destroy?: () => Promise<void> } | undefined)?.destroy
  if (destroy) await destroy.call(payload.db)

  process.exit(errored > 0 ? 1 : 0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
