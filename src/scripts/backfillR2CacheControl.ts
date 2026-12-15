/**
 * One-off: set Cache-Control on existing R2 public media objects.
 *
 * Default is dry-run (count only). Do not apply without Bernard's approval.
 *
 * Usage:
 *   npx tsx src/scripts/backfillR2CacheControl.ts
 *   npx tsx src/scripts/backfillR2CacheControl.ts --apply
 *   npx tsx src/scripts/backfillR2CacheControl.ts --apply --limit=3
 *   npx tsx src/scripts/backfillR2CacheControl.ts --prefix=powell-street
 */
import dotenv from 'dotenv'
import { ListObjectsV2Command, HeadObjectCommand } from '@aws-sdk/client-s3'
import { writeFileSync } from 'node:fs'
import path from 'node:path'

dotenv.config({ path: '.env' })
dotenv.config({ path: '.env.local' })

import { R2_PUBLIC_CACHE_CONTROL } from '@/lib/media/r2CacheControl'
import { setR2ObjectCacheControl } from '@/lib/media/r2Object'
import { getR2Bucket, getS3Client } from '@/lib/studio/r2'

function parseArgs(argv: string[]) {
  const apply = argv.includes('--apply')
  const prefixArg = argv.find((a) => a.startsWith('--prefix='))
  const prefix = prefixArg ? prefixArg.slice('--prefix='.length).trim() : undefined
  const limitArg = argv.find((a) => a.startsWith('--limit='))
  const limitRaw = limitArg ? Number(limitArg.slice('--limit='.length)) : undefined
  const limit =
    typeof limitRaw === 'number' && Number.isFinite(limitRaw) && limitRaw > 0
      ? Math.floor(limitRaw)
      : undefined
  return { apply, prefix, limit }
}

function contentTypeBucket(contentType: string | null | undefined): string {
  const ct = (contentType || '').trim().toLowerCase()
  if (!ct) return 'other'
  if (ct === 'image/jpeg' || ct === 'image/jpg') return 'image/jpeg'
  if (ct === 'image/png') return 'image/png'
  if (ct === 'image/webp') return 'image/webp'
  if (ct.startsWith('video/')) return 'video/*'
  return 'other'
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
  const { apply, prefix, limit } = parseArgs(process.argv.slice(2))
  const target = R2_PUBLIC_CACHE_CONTROL

  let listed = 0
  let alreadyOk = 0
  let needsUpdate = 0
  let missing = 0
  let updated = 0
  let failed = 0
  const sampleNeeds: string[] = []
  const updatedKeys: string[] = []
  const failures: Array<{ key: string; error: string }> = []
  const guessedContentTypes: Array<{ key: string; guessedType: string }> = []
  const byContentType: Record<string, number> = {
    'image/jpeg': 0,
    'image/png': 0,
    'image/webp': 0,
    'video/*': 0,
    other: 0,
  }
  const otherContentTypes: Record<string, number> = {}
  const examplesByBucket: Record<string, string[]> = {
    'image/jpeg': [],
    'image/png': [],
    'image/webp': [],
    'video/*': [],
    other: [],
  }

  console.log(
    JSON.stringify(
      {
        mode: apply ? 'apply' : 'dry-run',
        targetCacheControl: target,
        prefix: prefix ?? null,
        limit: limit ?? null,
      },
      null,
      2,
    ),
  )

  for await (const key of listAllKeys(prefix)) {
    if (limit != null && updated >= limit) break

    listed += 1
    try {
      const head = await getS3Client().send(
        new HeadObjectCommand({
          Bucket: getR2Bucket(),
          Key: key,
        }),
      )
      const current = head.CacheControl?.trim() || null
      const headType = head.ContentType?.trim() || null

      if (current === target) {
        alreadyOk += 1
        const bucket = contentTypeBucket(headType)
        byContentType[bucket] = (byContentType[bucket] ?? 0) + 1
        if (bucket === 'other' && headType) {
          otherContentTypes[headType] = (otherContentTypes[headType] ?? 0) + 1
        }
        if ((examplesByBucket[bucket]?.length ?? 0) < 3) {
          examplesByBucket[bucket]?.push(key)
        }
        continue
      }

      needsUpdate += 1
      if (sampleNeeds.length < 15) sampleNeeds.push(key)

      if (apply) {
        if (limit != null && updated >= limit) break
        try {
          const result = await setR2ObjectCacheControl(key, target)
          updated += 1
          updatedKeys.push(key)
          if (result.contentTypeGuessed) {
            guessedContentTypes.push({ key, guessedType: result.contentType })
          }
          const bucket = contentTypeBucket(result.contentType)
          byContentType[bucket] = (byContentType[bucket] ?? 0) + 1
          if (bucket === 'other') {
            otherContentTypes[result.contentType] =
              (otherContentTypes[result.contentType] ?? 0) + 1
          }
          if ((examplesByBucket[bucket]?.length ?? 0) < 3) {
            examplesByBucket[bucket]?.push(key)
          }
        } catch (error) {
          failed += 1
          const message = error instanceof Error ? error.message : String(error)
          failures.push({ key, error: message })
          console.error('[backfillR2CacheControl] update failed', key, error)
        }
      } else if (limit != null && needsUpdate >= limit) {
        break
      }
    } catch (error) {
      missing += 1
      const message = error instanceof Error ? error.message : String(error)
      failures.push({ key, error: `head: ${message}` })
      console.error('[backfillR2CacheControl] head failed', key, error)
    }

    if (listed % 100 === 0) {
      console.error(`[backfillR2CacheControl] progress listed=${listed} updated=${updated} failed=${failed}`)
    }
  }

  const report = {
    listed,
    alreadyOk,
    needsUpdate,
    missing,
    updated: apply ? updated : 0,
    failed: apply ? failed : 0,
    byContentType,
    otherContentTypes,
    examplesByBucket,
    guessedContentTypes,
    failures,
    sampleNeedsUpdate: sampleNeeds,
    note: apply
      ? limit
        ? `Applied Cache-Control to ${updated} object(s) (limit=${limit}).`
        : 'Applied Cache-Control where needed.'
      : 'Dry-run only. Re-run with --apply after approval.',
  }

  console.log(JSON.stringify(report, null, 2))

  const outPath = path.resolve(
    process.cwd(),
    `backups/r2-cache-control-backfill-${apply ? 'apply' : 'dry'}-${Date.now()}.json`,
  )
  try {
    writeFileSync(outPath, JSON.stringify(report, null, 2))
    console.error(`[backfillR2CacheControl] wrote ${outPath}`)
  } catch {
    // report already printed
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
