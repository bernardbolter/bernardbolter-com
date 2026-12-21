/**
 * Prepare San Francisco, Amsterdam, and Rotterdam neighbourhood imports.
 * Reads local GeoJSON only. Does not write the database.
 *
 *   npx tsx src/scripts/prepare-neighbourhoods-v2-import.ts
 */
import {
  assertBoundaries,
  prepareDutchCity,
  prepareSanFrancisco,
  readFeatureCollection,
  reportCity,
} from '@/lib/sourcePhotos/neighbourhoodImport'

const CACHE = process.env.NEIGHBOURHOOD_IMPORT_CACHE || '/tmp/nbhd-v2'

async function main() {
  const [analysis, find, amsterdam, rotterdam, gemeenten] = await Promise.all([
    readFeatureCollection(`${CACHE}/analysis.geojson`),
    readFeatureCollection(`${CACHE}/sffind.geojson`),
    readFeatureCollection(`${CACHE}/amsterdam-wijken.geojson`),
    readFeatureCollection(`${CACHE}/rotterdam-wijken.geojson`),
    readFeatureCollection(`${CACHE}/nl-gemeenten.geojson`),
  ])

  const sf = prepareSanFrancisco({ analysis, find })
  const adam = prepareDutchCity({
    citySlug: 'amsterdam',
    cityName: 'Amsterdam',
    gemeenteCode: 'GM0363',
    centreLat: 52.3676,
    centreLng: 4.9041,
    wijken: amsterdam,
    gemeenten,
  })
  const rd = prepareDutchCity({
    citySlug: 'rotterdam',
    cityName: 'Rotterdam',
    gemeenteCode: 'GM0599',
    centreLat: 51.9225,
    centreLng: 4.4792,
    wijken: rotterdam,
    gemeenten,
  })

  for (const plan of [sf, adam, rd]) assertBoundaries(plan)

  const reports = [
    reportCity(sf, [
      'https://data.sf.gov/Geographic-Locations-and-Boundaries/Analysis-Neighborhoods/j2bu-swwd',
      'https://data.sf.gov/api/geospatial/j2bu-swwd?method=export&format=GeoJSON',
      'https://data.sf.gov/Geographic-Locations-and-Boundaries/SF-Find-Neighborhoods/gfpk-269f',
      'https://data.sf.gov/api/geospatial/gfpk-269f?method=export&format=GeoJSON',
    ]),
    reportCity(adam, [
      'https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1',
      'https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1/collections/wijken/items?f=json&limit=1000',
      'https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1/collections/gemeenten/items?f=json&limit=1000',
    ]),
    reportCity(rd, [
      'https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1',
      'https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1/collections/wijken/items?f=json&limit=1000',
      'https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1/collections/gemeenten/items?f=json&limit=1000',
    ]),
  ]

  const slugOwners = new Map<string, string[]>()
  for (const plan of [sf, adam, rd]) {
    for (const place of plan.places) {
      if (place.level === 'city') continue
      const owners = slugOwners.get(place.slug) ?? []
      owners.push(plan.cityName)
      slugOwners.set(place.slug, owners)
    }
  }
  const crossCity = [...slugOwners.entries()]
    .filter(([, cities]) => new Set(cities).size > 1)
    .map(([slug, cities]) => `${slug}: ${[...new Set(cities)].join(', ')}`)

  console.log(JSON.stringify({ reports, crossCitySlugOverlap: crossCity }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
