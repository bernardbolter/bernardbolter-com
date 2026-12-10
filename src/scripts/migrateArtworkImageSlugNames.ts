/**
 * Canonicalize primary-image object keys to `{slug}.jpg` (or mime-native ext).
 *
 * - Copies in R2 (source key kept for snapshots / old links)
 * - Updates media.filename + media.url only
 * - Does not delete legacy keys
 * - Holds shared media rows and destination collisions for manual review
 *
 * Usage:
 *   npx tsx src/scripts/migrateArtworkImageSlugNames.ts
 *   npx tsx src/scripts/migrateArtworkImageSlugNames.ts --apply
 *   npx tsx src/scripts/migrateArtworkImageSlugNames.ts --apply --slug=venice-in-the-middle
 */
import dotenv from 'dotenv'
import pg from 'pg'

dotenv.config({ path: '.env' })
dotenv.config({ path: '.env.local' })

import {
  copyR2Object,
  getR2PublicBase,
  objectKeyFromPublicUrl,
  publicUrlForObjectKey,
  r2ObjectExists,
} from '@/lib/media/r2Object'

type Row = {
  slug: string
  media_id: number
  filename: string | null
  mime_type: string | null
  url: string
  share_count: number
}

type PlanItem = {
  slug: string
  mediaId: number
  sourceKey: string
  targetKey: string
  action: 'skip_canonical' | 'migrate' | 'hold_shared' | 'hold_collision' | 'hold_missing_url'
  note?: string
}

function extensionForMime(mime: string | null | undefined, sourceKey: string): string {
  const fromKey = sourceKey.split('.').pop()?.toLowerCase()
  const normalized = (mime || '').toLowerCase()
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') return 'jpg'
  if (normalized === 'image/png') return 'png'
  if (normalized === 'image/webp') return 'webp'
  if (normalized === 'image/gif') return 'gif'
  if (fromKey === 'jpeg' || fromKey === 'jpg') return 'jpg'
  if (fromKey === 'png' || fromKey === 'webp' || fromKey === 'gif') return fromKey
  return 'jpg'
}

function classify(rows: Row[]): PlanItem[] {
  const byTarget = new Map<string, string[]>()
  const plans: PlanItem[] = []

  for (const row of rows) {
    if (!row.url?.trim()) {
      plans.push({
        slug: row.slug,
        mediaId: row.media_id,
        sourceKey: '',
        targetKey: '',
        action: 'hold_missing_url',
        note: 'media.url empty',
      })
      continue
    }

    const sourceKey = objectKeyFromPublicUrl(row.url)
    const ext = extensionForMime(row.mime_type, sourceKey)
    const targetKey = `${row.slug}.${ext}`

    const bucket = byTarget.get(targetKey) ?? []
    bucket.push(row.slug)
    byTarget.set(targetKey, bucket)

    if (row.share_count > 1) {
      plans.push({
        slug: row.slug,
        mediaId: row.media_id,
        sourceKey,
        targetKey,
        action: 'hold_shared',
        note: `media #${row.media_id} shared by ${row.share_count} artworks`,
      })
      continue
    }

    if (sourceKey === targetKey) {
      plans.push({
        slug: row.slug,
        mediaId: row.media_id,
        sourceKey,
        targetKey,
        action: 'skip_canonical',
      })
      continue
    }

    plans.push({
      slug: row.slug,
      mediaId: row.media_id,
      sourceKey,
      targetKey,
      action: 'migrate',
    })
  }

  // Destination claimed by more than one migrate/skip row → hold collisions
  return plans.map((item) => {
    if (item.action !== 'migrate') return item
    const claimants = byTarget.get(item.targetKey) ?? []
    if (claimants.length > 1) {
      return {
        ...item,
        action: 'hold_collision' as const,
        note: `target ${item.targetKey} claimed by ${claimants.join(', ')}`,
      }
    }
    return item
  })
}

async function main() {
  const apply = process.argv.includes('--apply')
  const slugArg = process.argv.find((a) => a.startsWith('--slug='))?.slice('--slug='.length)?.trim()

  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error('DATABASE_URL is not configured')

  // Ensure IMAGE_DOMAIN is the custom host before rewriting media.url
  const base = getR2PublicBase()
  if (!base.includes('images.bernardbolter.com')) {
    throw new Error(
      `Refusing to run: NEXT_PUBLIC_IMAGE_DOMAIN is ${base} (expected images.bernardbolter.com)`,
    )
  }

  const client = new pg.Client({ connectionString: databaseUrl })
  await client.connect()

  try {
    const result = await client.query<Row>(
      `
      SELECT
        a.slug,
        m.id AS media_id,
        m.filename,
        m.mime_type,
        m.url,
        share.share_count::int AS share_count
      FROM artworks a
      JOIN media m ON m.id = a.primary_image_id
      JOIN (
        SELECT primary_image_id, count(*)::int AS share_count
        FROM artworks
        WHERE status = 'published' AND primary_image_id IS NOT NULL
        GROUP BY primary_image_id
      ) share ON share.primary_image_id = m.id
      WHERE a.status = 'published'
        AND a.primary_image_id IS NOT NULL
        ${slugArg ? 'AND a.slug = $1' : ''}
      ORDER BY a.slug
      `,
      slugArg ? [slugArg] : [],
    )

    const plans = classify(result.rows)
    const counts = plans.reduce<Record<string, number>>((acc, p) => {
      acc[p.action] = (acc[p.action] ?? 0) + 1
      return acc
    }, {})

    console.log(`public base: ${base}`)
    console.log(`mode: ${apply ? 'APPLY' : 'dry-run'}`)
    console.log(`rows: ${plans.length}`)
    console.log('counts:', counts)
    console.log('')

    for (const action of ['hold_shared', 'hold_collision', 'hold_missing_url', 'migrate', 'skip_canonical'] as const) {
      const items = plans.filter((p) => p.action === action)
      if (items.length === 0) continue
      console.log(`--- ${action} (${items.length}) ---`)
      for (const item of items) {
        if (action === 'skip_canonical') continue
        console.log(
          `${item.slug}: ${item.sourceKey || '(none)'} → ${item.targetKey || '(none)'}${item.note ? ` [${item.note}]` : ''}`,
        )
      }
      if (action === 'skip_canonical') {
        console.log(`(${items.length} already ${'{slug}.{ext}'})`)
      }
      console.log('')
    }

    if (!apply) {
      console.log('Dry-run only. Re-run with --apply to copy + update media rows.')
      return
    }

    let copied = 0
    let updated = 0
    let errors = 0

    for (const item of plans) {
      if (item.action !== 'migrate') continue

      try {
        const targetExists = await r2ObjectExists(item.targetKey)
        if (!targetExists) {
          const sourceExists = await r2ObjectExists(item.sourceKey)
          if (!sourceExists) {
            console.error(`MISSING source ${item.slug}: ${item.sourceKey}`)
            errors += 1
            continue
          }
          await copyR2Object(item.sourceKey, item.targetKey)
          copied += 1
        }

        const newUrl = publicUrlForObjectKey(item.targetKey)
        await client.query(
          `UPDATE media
           SET filename = $1,
               url = $2,
               updated_at = NOW()
           WHERE id = $3`,
          [item.targetKey, newUrl, item.mediaId],
        )
        updated += 1
        console.log(`OK ${item.slug}: ${item.sourceKey} → ${item.targetKey}`)
      } catch (error) {
        errors += 1
        const message = error instanceof Error ? error.message : String(error)
        console.error(`FAIL ${item.slug}: ${message}`)
      }
    }

    console.log(`\nDone. copied=${copied} updated=${updated} errors=${errors}`)
    console.log('Legacy source keys were not deleted.')
    console.log('Rebuild corpus artifact on Netcup after verify: npm run corpus:build')
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
