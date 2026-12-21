/**
 * Import prepared San Francisco, Amsterdam, and Rotterdam neighbourhoods.
 * All records stay unpublished. Do not run until the live go.
 *
 *   npx tsx src/scripts/import-neighbourhoods-v2.ts --go
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

import { getPayload } from 'payload'
import config from '@/payload.config'

import {
  assertBoundaries,
  prepareDutchCity,
  prepareSanFrancisco,
  readFeatureCollection,
  type CityImportPlan,
  type PreparedPlace,
} from '@/lib/sourcePhotos/neighbourhoodImport'
import { recomputeNeighboursForCity } from '@/lib/studio/neighbourhoodsBulk'

const CACHE = process.env.NEIGHBOURHOOD_IMPORT_CACHE || '/tmp/nbhd-v2'

async function upsertCity(payload: Awaited<ReturnType<typeof getPayload>>, plan: CityImportPlan) {
  const existing = await payload.find({
    collection: 'neighbourhoods',
    where: {
      and: [{ slug: { equals: plan.citySlug } }, { level: { equals: 'city' } }],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const cityPlace = plan.places.find((place) => place.level === 'city')
  const data = {
    name: plan.cityName,
    slug: plan.citySlug,
    level: 'city' as const,
    primaryLevel: plan.primaryLevel,
    centreLat: plan.centreLat,
    centreLng: plan.centreLng,
    defaultZoom: plan.defaultZoom,
    attribution: plan.attribution,
    licence: plan.licence,
    sourceName: plan.sourceName,
    sourceUrl: plan.sourceUrl,
    importedAt: new Date().toISOString(),
    published: false,
    releaseState: 'researching' as const,
    boundary: cityPlace?.boundary,
    externalId: cityPlace?.externalId ?? plan.citySlug,
  }
  if (existing.docs[0]) {
    return payload.update({
      collection: 'neighbourhoods',
      id: existing.docs[0].id,
      data,
      locale: 'en',
      overrideAccess: true,
    })
  }
  return payload.create({
    collection: 'neighbourhoods',
    data,
    locale: 'en',
    overrideAccess: true,
  })
}

async function upsertPlace(
  payload: Awaited<ReturnType<typeof getPayload>>,
  cityId: number,
  plan: CityImportPlan,
  place: PreparedPlace,
  parentId: number | null,
) {
  const existing = await payload.find({
    collection: 'neighbourhoods',
    where: {
      and: [
        { city: { equals: cityId } },
        {
          or: [{ externalId: { equals: place.externalId } }, { slug: { equals: place.slug } }],
        },
      ],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const data = {
    name: place.name,
    slug: place.slug,
    city: cityId,
    level: place.level,
    parent: parentId,
    boundary: place.boundary,
    externalId: place.externalId,
    sourceName: plan.sourceName,
    sourceUrl: plan.sourceUrl,
    licence: plan.licence,
    attribution: plan.attribution,
    importedAt: new Date().toISOString(),
    published: false,
    releaseState: 'researching' as const,
    hidden: place.hidden,
    aliases: place.aliases.map((alias) => ({ alias })),
  }
  if (existing.docs[0]) {
    return payload.update({
      collection: 'neighbourhoods',
      id: existing.docs[0].id,
      data,
      locale: 'en',
      overrideAccess: true,
    })
  }
  return payload.create({
    collection: 'neighbourhoods',
    data,
    locale: 'en',
    overrideAccess: true,
  })
}

async function importPlan(payload: Awaited<ReturnType<typeof getPayload>>, plan: CityImportPlan) {
  const city = await upsertCity(payload, plan)
  const cityId = city.id
  await payload.update({
    collection: 'neighbourhoods',
    id: cityId,
    data: { city: cityId },
    overrideAccess: true,
  })

  const idByExternal = new Map<string, number>()
  idByExternal.set(plan.places.find((place) => place.level === 'city')?.externalId ?? plan.citySlug, cityId)

  for (const place of plan.places.filter((item) => item.level === 'district')) {
    const saved = await upsertPlace(payload, cityId, plan, place, cityId)
    idByExternal.set(place.externalId, saved.id)
  }
  for (const place of plan.places.filter((item) => item.level === 'neighbourhood')) {
    const parentId = place.parentExternalId ? idByExternal.get(place.parentExternalId) ?? cityId : cityId
    const saved = await upsertPlace(payload, cityId, plan, place, parentId)
    idByExternal.set(place.externalId, saved.id)
  }

  const admin = { id: 0, role: 'admin' } as never
  const neighbours = await recomputeNeighboursForCity(payload, admin, cityId)
  console.log(
    `${plan.cityName}: imported ${plan.places.length} places, neighbours ${neighbours.updated} in ${neighbours.elapsedMs}ms`,
  )
}

async function reassignPhotos(payload: Awaited<ReturnType<typeof getPayload>>) {
  const photos = await payload.find({
    collection: 'source-photos',
    where: {
      and: [
        { neighbourhoodOverride: { not_equals: true } },
        { objectLat: { exists: true } },
        { objectLng: { exists: true } },
      ],
    },
    limit: 2000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  let updated = 0
  for (const photo of photos.docs) {
    await payload.update({
      collection: 'source-photos',
      id: photo.id,
      data: {
        objectLat: photo.objectLat,
        objectLng: photo.objectLng,
        neighbourhoodOverride: false,
      },
      overrideAccess: true,
    })
    updated += 1
  }
  console.log(`Re-assigned ${updated} photos from object pins.`)
}

async function main() {
  if (!process.argv.includes('--go')) {
    throw new Error('Refusing to write. Re-run with --go after the import go.')
  }

  const [analysis, find, amsterdam, rotterdam, gemeenten] = await Promise.all([
    readFeatureCollection(`${CACHE}/analysis.geojson`),
    readFeatureCollection(`${CACHE}/sffind.geojson`),
    readFeatureCollection(`${CACHE}/amsterdam-wijken.geojson`),
    readFeatureCollection(`${CACHE}/rotterdam-wijken.geojson`),
    readFeatureCollection(`${CACHE}/nl-gemeenten.geojson`),
  ])

  const plans = [
    prepareSanFrancisco({ analysis, find }),
    prepareDutchCity({
      citySlug: 'amsterdam',
      cityName: 'Amsterdam',
      gemeenteCode: 'GM0363',
      centreLat: 52.3676,
      centreLng: 4.9041,
      wijken: amsterdam,
      gemeenten,
    }),
    prepareDutchCity({
      citySlug: 'rotterdam',
      cityName: 'Rotterdam',
      gemeenteCode: 'GM0599',
      centreLat: 51.9225,
      centreLng: 4.4792,
      wijken: rotterdam,
      gemeenten,
    }),
  ]
  for (const plan of plans) assertBoundaries(plan)

  const payload = await getPayload({ config })
  for (const plan of plans) await importPlan(payload, plan)
  await reassignPhotos(payload)
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
