/**
 * Fill neighbourhoods.outline from boundary, simplifying shared borders together.
 * Does not change boundary. Do not run on production until the live go.
 *
 * Usage:
 *   npx tsx src/scripts/fill-neighbourhood-outlines.ts
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

import { getPayload } from 'payload'
import config from '@/payload.config'
import { outlineByteSize, simplifySharedOutlines } from '@/lib/sourcePhotos/outline'
import { cityRelationId } from '@/lib/sourcePhotos/cityRelation'

async function main() {
  const payload = await getPayload({ config })
  const found = await payload.find({
    collection: 'neighbourhoods',
    limit: 2000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })

  const byCity = new Map<string, typeof found.docs>()
  for (const doc of found.docs) {
    const cityId =
      doc.level === 'city' ? String(doc.id) : String(cityRelationId(doc.city) ?? 'none')
    const list = byCity.get(cityId) ?? []
    list.push(doc)
    byCity.set(cityId, list)
  }

  let written = 0
  for (const [cityId, docs] of byCity) {
    const outlines = simplifySharedOutlines(
      docs.map((doc) => ({ id: doc.id, boundary: doc.boundary })),
    )
    const citySlug = docs.find((doc) => doc.level === 'city')?.slug ?? cityId
    console.log(`${citySlug} outlines ${outlineByteSize(outlines.values())} bytes across ${outlines.size} records`)
    for (const doc of docs) {
      const outline = outlines.get(doc.id) ?? null
      await payload.update({
        collection: 'neighbourhoods',
        id: doc.id,
        data: { outline },
        overrideAccess: true,
        context: { skipNeighbourhoodHooks: true },
      })
      written += 1
    }
  }

  console.log(`wrote ${written} outlines`)
  const destroy = (payload.db as { destroy?: () => Promise<void> } | undefined)?.destroy
  if (destroy) await destroy.call(payload.db)
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
