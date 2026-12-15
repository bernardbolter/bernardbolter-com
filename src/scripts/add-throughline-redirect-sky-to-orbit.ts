/**
 * One-shot: 308 /statement/throughlines/from-painted-sky-to-orbit → sky-to-orbit
 * (and reaffirm the pre-short-title long slug). Purges both URLs at Cloudflare.
 *
 *   npx tsx src/scripts/add-throughline-redirect-sky-to-orbit.ts
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

import { getPayload } from 'payload'
import config from '@/payload.config'
import { pathsToAbsoluteUrls, purgeCloudflareCache } from '@/lib/cache/purgeCloudflare'
import { recordSlugRedirect } from '@/lib/redirects/recordSlugRedirect'

const NEW = '/statement/throughlines/sky-to-orbit'
const FROM_TITLE_SLUG = '/statement/throughlines/from-painted-sky-to-orbit'
const FROM_LONG_SLUG = '/statement/throughlines/sky-vantage-migration-traceable-across-three'

async function main() {
  const payload = await getPayload({ config })

  await recordSlugRedirect(payload, {
    fromPath: FROM_TITLE_SLUG,
    toPath: NEW,
    source: 'throughline',
  })
  await recordSlugRedirect(payload, {
    fromPath: FROM_LONG_SLUG,
    toPath: NEW,
    source: 'throughline',
  })

  for (const from of [FROM_TITLE_SLUG, FROM_LONG_SLUG]) {
    const row = await payload.find({
      collection: 'redirects',
      where: { fromPath: { equals: from } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const doc = row.docs[0]
    console.log(
      JSON.stringify({
        from,
        to: doc?.toPath ?? null,
        source: doc?.source ?? null,
        id: doc?.id ?? null,
      }),
    )
  }

  const files = pathsToAbsoluteUrls([FROM_TITLE_SLUG, FROM_LONG_SLUG, NEW])
  const purge = await purgeCloudflareCache(files)
  console.log('purge', purge, files)
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
