/**
 * Set Cache-Control on the known non-image R2 keys (corpus/* + robots.txt).
 *
 *   npx tsx src/scripts/applyNonMediaR2CacheControl.ts
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env' })
dotenv.config({ path: '.env.local' })

import {
  R2_CORPUS_ARTIFACT_CACHE_CONTROL,
  R2_ROBOTS_CACHE_CONTROL,
} from '@/lib/media/r2CacheControl'
import { setR2ObjectCacheControl } from '@/lib/media/r2Object'
import { corpusR2ObjectKey } from '@/lib/corpus/artifact/paths'

const CORPUS_KEYS = [
  corpusR2ObjectKey('corpus.json'),
  corpusR2ObjectKey('briefing.json'),
  corpusR2ObjectKey('build-report.json'),
  corpusR2ObjectKey('contract.json'),
  corpusR2ObjectKey('protocol.txt'),
] as const

async function main() {
  const results: Array<{ key: string; cacheControl: string; ok: boolean; error?: string }> =
    []

  for (const key of CORPUS_KEYS) {
    try {
      await setR2ObjectCacheControl(key, R2_CORPUS_ARTIFACT_CACHE_CONTROL)
      results.push({ key, cacheControl: R2_CORPUS_ARTIFACT_CACHE_CONTROL, ok: true })
    } catch (error) {
      results.push({
        key,
        cacheControl: R2_CORPUS_ARTIFACT_CACHE_CONTROL,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  try {
    await setR2ObjectCacheControl('robots.txt', R2_ROBOTS_CACHE_CONTROL)
    results.push({ key: 'robots.txt', cacheControl: R2_ROBOTS_CACHE_CONTROL, ok: true })
  } catch (error) {
    results.push({
      key: 'robots.txt',
      cacheControl: R2_ROBOTS_CACHE_CONTROL,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    })
  }

  console.log(JSON.stringify({ results }, null, 2))
  if (results.some((r) => !r.ok)) process.exit(1)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
