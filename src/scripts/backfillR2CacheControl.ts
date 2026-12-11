/**
 * One-off: set Cache-Control on existing R2 public media objects.
 *
 * Default is dry-run (count only). Do not apply without Bernard's approval.
 *
 * Usage:
 *   npx tsx src/scripts/backfillR2CacheControl.ts
 *   npx tsx src/scripts/backfillR2CacheControl.ts --apply
 *   npx tsx src/scripts/backfillR2CacheControl.ts --prefix=powell-street
 */
import dotenv from 'dotenv'
import { ListObjectsV2Command } from '@aws-sdk/client-s3'
import { HeadObjectCommand } from '@aws-sdk/client-s3'

dotenv.config({ path: '.env' })
dotenv.config({ path: '.env.local' })

import { R2_PUBLIC_CACHE_CONTROL } from '@/lib/media/r2CacheControl'
import { setR2ObjectCacheControl } from '@/lib/media/r2Object'
import { getR2Bucket, getS3Client } from '@/lib/studio/r2'

function parseArgs(argv: string[]) {
  const apply = argv.includes('--apply')
  const prefixArg = argv.find((a) => a.startsWith('--prefix='))
  const prefix = prefixArg ? prefixArg.slice('--prefix='.length).trim() : undefined
  return { apply, prefix }
}

async function* listAllKeys(prefix?: string): AsyncGenerator<string> {
  const bucket = getR2Bucket()
  let continuationToken: string | undefined
  do {
    const page = await getS3Client().send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix || undefined,
        ContinuationToken: continuationToken,
        MaxKeys: 1000,
      }),
    )
    for (const obj of page.Contents ?? []) {
      if (obj.Key) yield obj.Key
    }
    continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined
  } while (continuationToken)
}

async function main() {
  const { apply, prefix } = parseArgs(process.argv.slice(2))
  const target = R2_PUBLIC_CACHE_CONTROL

  let listed = 0
  let alreadyOk = 0
  let needsUpdate = 0
  let missing = 0
  let updated = 0
  let failed = 0
  const sampleNeeds: string[] = []

  console.log(
    JSON.stringify(
      {
        mode: apply ? 'apply' : 'dry-run',
        targetCacheControl: target,
        prefix: prefix ?? null,
      },
      null,
      2,
    ),
  )

  for await (const key of listAllKeys(prefix)) {
    listed += 1
    try {
      const head = await getS3Client().send(
        new HeadObjectCommand({
          Bucket: getR2Bucket(),
          Key: key,
        }),
      )
      const current = head.CacheControl?.trim() || null
      if (current === target) {
        alreadyOk += 1
        continue
      }
      needsUpdate += 1
      if (sampleNeeds.length < 15) sampleNeeds.push(key)

      if (apply) {
        try {
          await setR2ObjectCacheControl(key, target)
          updated += 1
        } catch (error) {
          failed += 1
          console.error('[backfillR2CacheControl] update failed', key, error)
        }
      }
    } catch (error) {
      missing += 1
      console.error('[backfillR2CacheControl] head failed', key, error)
    }
  }

  console.log(
    JSON.stringify(
      {
        listed,
        alreadyOk,
        needsUpdate,
        missing,
        updated: apply ? updated : 0,
        failed: apply ? failed : 0,
        sampleNeedsUpdate: sampleNeeds,
        note: apply
          ? 'Applied Cache-Control where needed.'
          : 'Dry-run only. Re-run with --apply after approval.',
      },
      null,
      2,
    ),
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
