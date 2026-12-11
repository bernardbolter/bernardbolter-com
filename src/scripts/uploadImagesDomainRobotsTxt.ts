/**
 * Upload / refresh images.bernardbolter.com/robots.txt (bucket root).
 *
 *   npx tsx src/scripts/uploadImagesDomainRobotsTxt.ts
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env' })
dotenv.config({ path: '.env.local' })

import { R2_ROBOTS_CACHE_CONTROL } from '@/lib/media/r2CacheControl'
import { putBufferToR2 } from '@/lib/studio/r2'

const BODY = 'User-agent: *\nAllow: /\n'

async function main() {
  await putBufferToR2(
    'robots.txt',
    Buffer.from(BODY, 'utf8'),
    'text/plain',
    R2_ROBOTS_CACHE_CONTROL,
  )
  console.log(
    JSON.stringify(
      {
        key: 'robots.txt',
        contentType: 'text/plain',
        cacheControl: R2_ROBOTS_CACHE_CONTROL,
        body: BODY,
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
