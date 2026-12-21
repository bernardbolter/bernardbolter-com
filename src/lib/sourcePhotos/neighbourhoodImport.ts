import { readFile } from 'node:fs/promises'

import { largestOverlapParentId, parseGeoJsonBoundary } from '@/lib/sourcePhotos/geo'

export type ImportLevel = 'city' | 'district' | 'neighbourhood'

export type PreparedPlace = {
  name: string
  slug: string
  level: ImportLevel
  externalId: string
  parentExternalId: string | null
  parentName: string | null
  boundary: unknown
  aliases: string[]
  hidden: boolean
}

export type CityImportPlan = {
  citySlug: string
  cityName: string
  primaryLevel: 'district' | 'neighbourhood'
  centreLat: number
  centreLng: number
  defaultZoom: number
  attribution: string
  licence: string
  sourceName: string
  sourceUrl: string
  places: PreparedPlace[]
}

export type CityImportReport = {
  city: string
  sourceUrls: string[]
  licence: string
  counts: Record<string, number>
  slugCollisions: string[]
  sampleNames: string[]
  parksideParent?: string | null
}

function slugifyName(input: string): string {
  return input
    .toString()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

function featureName(feature: Record<string, unknown>, keys: string[]): string | null {
  const props = feature.properties
  if (!props || typeof props !== 'object') return null
  for (const key of keys) {
    const value = (props as Record<string, unknown>)[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

function featureProp(feature: Record<string, unknown>, key: string): string | null {
  const props = feature.properties
  if (!props || typeof props !== 'object') return null
  const value = (props as Record<string, unknown>)[key]
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

export async function readFeatureCollection(path: string): Promise<Array<Record<string, unknown>>> {
  const raw = JSON.parse(await readFile(path, 'utf8')) as { features?: unknown[] }
  if (!Array.isArray(raw.features)) throw new Error(`No features in ${path}`)
  return raw.features.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
}

function collisions(places: PreparedPlace[]): string[] {
  const seen = new Map<string, string[]>()
  for (const place of places) {
    const list = seen.get(place.slug) ?? []
    list.push(`${place.level}:${place.name}`)
    seen.set(place.slug, list)
  }
  return [...seen.entries()]
    .filter(([, names]) => names.length > 1)
    .map(([slug, names]) => `${slug} (${names.join(', ')})`)
}

export function prepareSanFrancisco(args: {
  analysis: Array<Record<string, unknown>>
  find: Array<Record<string, unknown>>
}): CityImportPlan {
  const districts: PreparedPlace[] = args.analysis.map((feature, index) => {
    const name = featureName(feature, ['nhood']) ?? `District ${index + 1}`
    return {
      name,
      slug: `district-${slugifyName(name)}`,
      level: 'district',
      externalId: featureProp(feature, ':id') ?? name,
      parentExternalId: null,
      parentName: null,
      boundary: feature.geometry,
      aliases: [],
      hidden: false,
    }
  })

  const parents = districts.map((district, index) => ({
    id: index + 1,
    name: district.name,
    externalId: district.externalId,
    boundary: district.boundary,
  }))

  const neighbourhoods: PreparedPlace[] = args.find.map((feature, index) => {
    const name = featureName(feature, ['name']) ?? `Neighbourhood ${index + 1}`
    const parentId = largestOverlapParentId(
      feature.geometry,
      parents.map((parent) => ({ id: parent.id, boundary: parent.boundary })),
    )
    const parent = parents.find((item) => item.id === parentId) ?? null
    return {
      name,
      slug: slugifyName(name),
      level: 'neighbourhood',
      externalId: featureProp(feature, ':id') ?? name,
      parentExternalId: parent?.externalId ?? null,
      parentName: parent?.name ?? null,
      boundary: feature.geometry,
      aliases: [],
      hidden: false,
    }
  })

  return {
    citySlug: 'san-francisco',
    cityName: 'San Francisco',
    primaryLevel: 'neighbourhood',
    centreLat: 37.7749,
    centreLng: -122.4194,
    defaultZoom: 12,
    attribution: 'DataSF, City and County of San Francisco',
    licence: 'Analysis Neighborhoods: ODC PDDL; SF Find Neighborhoods: Public Domain U.S. Government',
    sourceName: 'DataSF',
    sourceUrl: 'https://data.sf.gov/Geographic-Locations-and-Boundaries/SF-Find-Neighborhoods/gfpk-269f',
    places: [...districts, ...neighbourhoods],
  }
}

function landFeature(
  features: Array<Record<string, unknown>>,
  gemeenteCode: string,
): Record<string, unknown> | null {
  return (
    features.find(
      (feature) =>
        featureProp(feature, 'gemeentecode') === gemeenteCode && featureProp(feature, 'water') === 'NEE',
    ) ??
    features.find((feature) => featureProp(feature, 'gemeentecode') === gemeenteCode) ??
    null
  )
}

export function prepareDutchCity(args: {
  citySlug: string
  cityName: string
  gemeenteCode: string
  centreLat: number
  centreLng: number
  wijken: Array<Record<string, unknown>>
  gemeenten: Array<Record<string, unknown>>
}): CityImportPlan {
  const gemeente = landFeature(args.gemeenten, args.gemeenteCode)
  const cityPlace: PreparedPlace | null = gemeente
    ? {
        name: args.cityName,
        slug: args.citySlug,
        level: 'city',
        externalId: args.gemeenteCode,
        parentExternalId: null,
        parentName: null,
        boundary: gemeente.geometry,
        aliases: [],
        hidden: false,
      }
    : null

  const wijken = args.wijken
    .filter((feature) => featureProp(feature, 'gemeentecode') === args.gemeenteCode)
    .map((feature, index) => {
      const name = featureName(feature, ['wijknaam']) ?? `Wijk ${index + 1}`
      const hidden = featureProp(feature, 'water') === 'JA' || name.toLowerCase() === 'groot water'
      return {
        name,
        slug: slugifyName(name),
        level: 'neighbourhood' as const,
        externalId: featureProp(feature, 'wijkcode') ?? name,
        parentExternalId: args.gemeenteCode,
        parentName: args.cityName,
        boundary: feature.geometry,
        aliases: [],
        hidden,
      }
    })

  return {
    citySlug: args.citySlug,
    cityName: args.cityName,
    primaryLevel: 'neighbourhood',
    centreLat: args.centreLat,
    centreLng: args.centreLng,
    defaultZoom: 12,
    attribution: 'CBS, Kadaster',
    licence: 'CC BY 4.0',
    sourceName: 'CBS Wijk- en Buurtkaart 2025 via PDOK',
    sourceUrl: 'https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1',
    places: [...(cityPlace ? [cityPlace] : []), ...wijken],
  }
}

export function reportCity(plan: CityImportPlan, sourceUrls: string[]): CityImportReport {
  const counts: Record<string, number> = { city: 0, district: 0, neighbourhood: 0 }
  for (const place of plan.places) counts[place.level] = (counts[place.level] ?? 0) + 1
  if (plan.places.every((place) => place.level !== 'city')) counts.city = 1
  const parkside = plan.places.find((place) => place.name === 'Parkside' && place.level === 'neighbourhood')
  return {
    city: plan.cityName,
    sourceUrls,
    licence: plan.licence,
    counts,
    slugCollisions: collisions(plan.places.filter((place) => place.level !== 'city')),
    sampleNames: plan.places
      .filter((place) => place.level === 'neighbourhood')
      .slice(0, 5)
      .map((place) => place.name),
    parksideParent: parkside ? parkside.parentName : undefined,
  }
}

export function assertBoundaries(plan: CityImportPlan) {
  for (const place of plan.places) {
    if (!parseGeoJsonBoundary(place.boundary)) {
      throw new Error(`${plan.cityName} / ${place.name} is not a Polygon or MultiPolygon.`)
    }
  }
}
