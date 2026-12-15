/**
 * Import Megacities works from the megacities repo JSON + small_comps JPEGs.
 *
 * Dry-run by default. Writes only with `--apply` (takes a Postgres backup first).
 *
 * Usage:
 *   npx tsx src/scripts/import-megacities.ts
 *   npx tsx src/scripts/import-megacities.ts --apply
 *
 * Env overrides:
 *   MEGACITIES_JSON   default: ~/Desktop/megacities/web/megacities/src/data/megacities/megacities.json
 *   MEGACITIES_COMPS  default: ~/Desktop/megacities/assets/small_comps
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import dotenv from 'dotenv'

dotenv.config({ path: '.env' })
dotenv.config({ path: '.env.local' })

import { getPayload } from 'payload'
import type { Payload } from 'payload'

import config from '@/payload.config'
import type { Artwork, Media } from '@/payload-types'

const APPLY = process.argv.includes('--apply')
const HOME = os.homedir()
const DEFAULT_JSON = path.join(
  HOME,
  'Desktop/megacities/web/megacities/src/data/megacities/megacities.json',
)
const DEFAULT_COMPS = path.join(HOME, 'Desktop/megacities/assets/small_comps')
const JSON_PATH = process.env.MEGACITIES_JSON?.trim() || DEFAULT_JSON
const COMPS_DIR = process.env.MEGACITIES_COMPS?.trim() || DEFAULT_COMPS

const IGNORE_COMP_FILES = new Set(['turkiya-sehri.jpg'])
const NO_CITY_DATA_SLUGS = new Set(['ghana-city', 'madinat-aleiraq', 'shhr-afghanstan'])
/** Only Ukraine is treated as completed full-size on create; China stays first_edition. */
const FULL_SIZE_COMPLETION_SLUGS = new Set(['misto-ukrayina'])
const YEAR_UNKNOWN_NOTE = 'YEAR UNKNOWN — set before publishing'
const CURRENT_YEAR = new Date().getFullYear()

const SKATE_SPOT_TYPES = new Set([
  'bowl',
  'street_plaza',
  'skate_park',
  'diy',
  'mega_ramp',
  'pool',
  'transition',
  'ledges',
  'other',
])

type SourceCity = {
  name: string
  englishName?: string
  slug?: string
  population?: string | number
  lat?: number
  lng?: number
  video?: string
}

type SourceSpot = {
  name: string
  slug?: string
  city?: string
  state?: string
  video?: string
  lat?: number
  lng?: number
  spotType?: string
  type?: string
}

type SourceGeo =
  | { type: 'country'; iso?: string }
  | { type: 'group'; members?: string[]; name?: string }
  | { type: 'skate' }
  | { type?: string; iso?: string; members?: string[]; name?: string }

type SourceWork = {
  name: string
  slug: string
  year?: string | number | null
  type?: string | null
  titleNative?: string | null
  lng?: string | null
  layer?: number | null
  seriesOrder?: number | null
  geo?: SourceGeo | null
  titles?: Record<string, { text?: string; reviewed?: boolean } | undefined>
  cities?: SourceCity[]
  spots?: SourceSpot[]
}

type LocationRow = {
  name: string
  nativeName?: string | null
  slug?: string | null
  population?: number | null
  populationYear?: string | null
  coordinates?: { lat?: number | null; lng?: number | null } | null
  videoUrl?: string | null
  videoType?: 'rap' | 'skate' | 'documentary' | 'none' | null
  spotName?: string | null
  spotType?:
    | 'bowl'
    | 'street_plaza'
    | 'skate_park'
    | 'diy'
    | 'mega_ramp'
    | 'pool'
    | 'transition'
    | 'ledges'
    | 'other'
    | null
  region?: string | null
  /** Source skate `city` is stored here — locations have no dedicated city field. */
  country?: string | null
  contextNote?: string | null
}

type PrintEditionRow = {
  seriesTierKey: 'full-size' | 'a0' | 'a1'
  available: boolean
  isOriginalTier: boolean
}

type PlanAction = 'create' | 'update' | 'skip'

type SlugPlan = {
  slug: string
  action: PlanAction
  title: string
  yearCreated: number
  seriesType: 'composite_country' | 'skate_city' | 'cultural_composite'
  completionStatus: 'first_edition' | 'completed_full_size'
  compositeNumber: number | null
  image: {
    path: string | null
    filename: string | null
    found: boolean
    /** When true, upload first-edition media + stateVersions but do not change primaryImage. */
    archiveFirstEditionOnly: boolean
    existingPrimary?: string | null
    existingKind?: 'first-edition' | 'full-size' | 'unknown'
  }
  yearUnknown?: boolean
  cityCount: number
  fieldsToFill: string[]
  odd: string[]
  notes: string[]
  createPayload?: Record<string, unknown>
  updatePayload?: Record<string, unknown>
  localized?: { en?: Record<string, unknown>; de?: Record<string, unknown> }
}

function isBlank(value: unknown): boolean {
  if (value == null) return true
  if (typeof value === 'string') return value.trim() === ''
  if (typeof value === 'number') return Number.isNaN(value)
  if (Array.isArray(value)) return value.length === 0
  return false
}

function parsePopulation(raw: string | number | undefined): number | null {
  if (raw == null) return null
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.round(raw)
  const digits = String(raw).replace(/[^\d]/g, '')
  if (!digits) return null
  const n = Number.parseInt(digits, 10)
  return Number.isFinite(n) ? n : null
}

function parseYear(raw: string | number | null | undefined): {
  year: number
  unknown: boolean
} {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 1900 && raw <= CURRENT_YEAR + 1) {
    return { year: Math.round(raw), unknown: false }
  }
  if (typeof raw === 'string') {
    const m = raw.match(/(19|20)\d{2}/)
    if (m) return { year: Number.parseInt(m[0], 10), unknown: false }
  }
  return { year: CURRENT_YEAR, unknown: true }
}

function resolveSeriesType(
  work: SourceWork,
): 'composite_country' | 'skate_city' | 'cultural_composite' {
  if (work.type === 'skateboarding' || work.geo?.type === 'skate' || work.slug === 'skate-city') {
    return 'skate_city'
  }
  if (work.geo?.type === 'group') return 'cultural_composite'
  return 'composite_country'
}

function isoCodesFromGeo(geo: SourceGeo | null | undefined): string[] {
  if (!geo) return []
  if (geo.type === 'country' && geo.iso) return [geo.iso]
  if (geo.type === 'group' && Array.isArray(geo.members)) {
    return geo.members.map((c) => String(c).trim()).filter(Boolean)
  }
  if ('iso' in geo && geo.iso) return [String(geo.iso)]
  return []
}

function normalizeName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

function cityToLocation(city: SourceCity): LocationRow {
  const hasEnglish = Boolean(city.englishName?.trim())
  const displayName = (hasEnglish ? city.englishName : city.name).trim()
  const nativeName = hasEnglish ? city.name.trim() : undefined
  const population = parsePopulation(city.population)
  const lat = typeof city.lat === 'number' ? city.lat : null
  const lng = typeof city.lng === 'number' ? city.lng : null
  const row: LocationRow = {
    name: displayName,
    nativeName: nativeName || null,
    slug: city.slug?.trim() || null,
    population,
    videoUrl: city.video?.trim() || null,
  }
  // Omit coordinates entirely when unknown — Payload beforeValidate crashes on coordinates: null.
  if (lat != null || lng != null) {
    row.coordinates = { lat, lng }
  }
  return row
}

function normalizeSpotType(
  raw: string | null | undefined,
): LocationRow['spotType'] {
  if (!raw?.trim()) return null
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (SKATE_SPOT_TYPES.has(key)) return key as NonNullable<LocationRow['spotType']>
  return null
}

function spotToLocation(spot: SourceSpot): LocationRow {
  const lat = typeof spot.lat === 'number' ? spot.lat : null
  const lng = typeof spot.lng === 'number' ? spot.lng : null
  const spotType = normalizeSpotType(spot.spotType || spot.type)
  const row: LocationRow = {
    name: spot.name.trim(),
    slug: spot.slug?.trim() || null,
    spotName: spot.name.trim(),
    spotType,
    region: spot.state?.trim() || null,
    // No dedicated city field on locations — source city lives in `country`.
    country: spot.city?.trim() || null,
    videoUrl: spot.video?.trim() || null,
    videoType: spot.video ? 'skate' : null,
  }
  if (lat != null || lng != null) {
    row.coordinates = { lat, lng }
  }
  return row
}

function buildLocations(work: SourceWork): { locations: LocationRow[]; note?: string } {
  const cities = Array.isArray(work.cities) ? work.cities : []
  if (cities.length > 0) {
    return { locations: cities.map(cityToLocation) }
  }
  if (work.slug === 'skate-city' && Array.isArray(work.spots) && work.spots.length > 0) {
    return {
      locations: work.spots.map(spotToLocation),
      note: `Imported ${work.spots.length} skate spots as locations (no populations)`,
    }
  }
  if (NO_CITY_DATA_SLUGS.has(work.slug)) {
    return { locations: [], note: 'No city data in source JSON — locations left empty' }
  }
  return { locations: [], note: 'No cities in source' }
}

function buildPrintEditions(slug: string): PrintEditionRow[] {
  return [
    { seriesTierKey: 'full-size', available: false, isOriginalTier: true },
    { seriesTierKey: 'a0', available: false, isOriginalTier: false },
    {
      seriesTierKey: 'a1',
      available: slug === 'misto-ukrayina',
      isOriginalTier: false,
    },
  ]
}

function altEn(title: string): string {
  return `${title} — composite satellite portrait by Bernard Bolter`
}

function altDe(title: string): string {
  return `${title} — zusammengesetztes Satellitenporträt von Bernard Bolter`
}

function translatedTitle(work: SourceWork, locale: 'en' | 'de'): string | null {
  const text = work.titles?.[locale]?.text?.trim()
  return text || null
}

function fillEmptyString(current: unknown, next: string | null | undefined): string | undefined {
  if (!isBlank(current)) return undefined
  if (isBlank(next)) return undefined
  return String(next).trim()
}

function fillEmptyNumber(current: unknown, next: number | null | undefined): number | undefined {
  if (!isBlank(current)) return undefined
  if (next == null || Number.isNaN(next)) return undefined
  return next
}

function mergeLocations(
  existing: LocationRow[] | null | undefined,
  incoming: LocationRow[],
): { locations?: LocationRow[]; filled: string[] } {
  if (!existing?.length) {
    if (!incoming.length) return { filled: [] }
    return { locations: incoming, filled: [`locations[${incoming.length}]`] }
  }

  const filled: string[] = []
  let changed = false
  const next = existing.map((row) => {
    const match =
      incoming.find(
        (c) =>
          (row.slug && c.slug && row.slug === c.slug) ||
          normalizeName(row.name) === normalizeName(c.name) ||
          (c.nativeName && normalizeName(row.name) === normalizeName(c.nativeName)),
      ) ?? null
    if (!match) return row

    const patched: LocationRow = { ...row }
    if (isBlank(patched.nativeName) && !isBlank(match.nativeName)) {
      patched.nativeName = match.nativeName
      filled.push(`location:${row.name}.nativeName`)
      changed = true
    }
    if (isBlank(patched.population) && match.population != null) {
      patched.population = match.population
      filled.push(`location:${row.name}.population`)
      changed = true
    }
    if (isBlank(patched.populationYear) && !isBlank(match.populationYear)) {
      patched.populationYear = match.populationYear
      filled.push(`location:${row.name}.populationYear`)
      changed = true
    }
    const curLat = patched.coordinates?.lat
    const curLng = patched.coordinates?.lng
    const nextLat = match.coordinates?.lat
    const nextLng = match.coordinates?.lng
    if ((isBlank(curLat) || isBlank(curLng)) && (nextLat != null || nextLng != null)) {
      patched.coordinates = {
        lat: isBlank(curLat) ? nextLat ?? null : curLat,
        lng: isBlank(curLng) ? nextLng ?? null : curLng,
      }
      filled.push(`location:${row.name}.coordinates`)
      changed = true
    }
    return patched
  })

  return changed ? { locations: next, filled } : { filled: [] }
}

function classifyExistingPrimary(
  filename: string | null | undefined,
  completionStatus: string | null | undefined,
): 'first-edition' | 'full-size' | 'unknown' {
  const stem = filename?.replace(/\.[^.]+$/u, '') ?? ''
  if (stem.endsWith('--first-edition')) return 'first-edition'
  if (completionStatus === 'completed_full_size') return 'full-size'
  if (completionStatus === 'first_edition') return 'first-edition'
  if (filename && !stem.includes('--')) return 'full-size'
  return 'unknown'
}

function mediaFilename(media: number | Media | null | undefined): string | null {
  if (!media || typeof media === 'number') return null
  return media.filename?.trim() || media.url?.split('/').pop()?.split('?')[0] || null
}

async function findMegacitiesSeriesId(payload: Payload): Promise<number> {
  const result = await payload.find({
    collection: 'series',
    where: { slug: { equals: 'megacities' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const id = result.docs[0]?.id
  if (typeof id !== 'number') throw new Error('Series "megacities" not found')
  return id
}

async function findExistingBySlug(
  payload: Payload,
  slug: string,
): Promise<Artwork | null> {
  const result = await payload.find({
    collection: 'artworks',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 1,
    overrideAccess: true,
  })
  return (result.docs[0] as Artwork | undefined) ?? null
}

function loadSourceWorks(): SourceWork[] {
  const raw = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8')) as unknown
  if (!Array.isArray(raw)) throw new Error(`Expected array in ${JSON_PATH}`)
  return raw as SourceWork[]
}

function resolveCompPath(slug: string): string | null {
  const file = `${slug}.jpg`
  if (IGNORE_COMP_FILES.has(file)) return null
  const full = path.join(COMPS_DIR, file)
  return fs.existsSync(full) ? full : null
}

function buildCreatePlan(work: SourceWork, seriesId: number): Omit<SlugPlan, 'action'> & {
  action: 'create'
} {
  const { year: yearCreated, unknown: yearUnknown } = parseYear(work.year)
  const seriesType = resolveSeriesType(work)
  const completionStatus = FULL_SIZE_COMPLETION_SLUGS.has(work.slug)
    ? 'completed_full_size'
    : 'first_edition'
  const { locations, note: locationNote } = buildLocations(work)
  const isoCodes = isoCodesFromGeo(work.geo)
  const geoType =
    seriesType === 'skate_city' ? null : work.geo?.type === 'group' ? 'group' : 'country'
  const imagePath = resolveCompPath(work.slug)
  const imageFilename = imagePath ? `${work.slug}--first-edition.jpg` : null
  const odd: string[] = []
  const notes: string[] = []
  if (yearUnknown) notes.push(YEAR_UNKNOWN_NOTE)
  notes.push(
    'Review yearCreated vs source year',
    'Review cities / locations',
    'Review nativeTitle / nativeTitleLang',
    'Translated titles en/de are draft (unreviewed source)',
  )
  if (locationNote) notes.push(locationNote)
  if (!imagePath) odd.push('small_comp image missing')
  if (yearUnknown) odd.push(`source year missing — placeholder yearCreated=${yearCreated}`)
  if (!work.titles?.de?.text) odd.push('no German translated title in source')
  if (IGNORE_COMP_FILES.has(`${work.slug}.jpg`)) {
    odd.push('ignored duplicate comp filename pattern')
  }

  const nativeTitle = work.titleNative?.trim() || work.name.trim()
  const fieldsToFill = [
    'status=draft',
    'series=megacities',
    'recordOrigin=artist-catalogued',
    `seriesType=${seriesType}`,
    `completionStatus=${completionStatus}`,
    `yearCreated=${yearCreated}`,
    `compositeNumber=${work.seriesOrder ?? 'null'}`,
    'identity.nativeTitle',
    'identity.nativeTitleLang',
    'identity.translatedTitles en/de',
    'geo',
    `locations[${locations.length}]`,
    'print.editions[full-size,a0,a1]',
    'importReview.needsReview',
  ]
  if (imagePath) {
    fieldsToFill.push(`primaryImage=${imageFilename}`, 'stateVersions[First edition]')
  }

  const enTitle = translatedTitle(work, 'en')
  const deTitle = translatedTitle(work, 'de')

  const createPayload: Record<string, unknown> = {
    title: work.name.trim(),
    slug: work.slug,
    series: seriesId,
    status: 'draft',
    recordOrigin: 'artist-catalogued',
    yearCreated,
    creator: 1,
    medium: seriesType === 'skate_city' ? 'photo-collage' : 'photo-collage',
    measurementType: ['physical'],
    megacities: {
      identity: {
        nativeTitle,
        nativeTitleLang: work.lng?.trim() || null,
      },
      series: {
        seriesType,
        completionStatus,
        compositeNumber: work.seriesOrder ?? null,
      },
      geo: {
        geoType,
        isoCodes: isoCodes.map((code) => ({ code })),
        globeLayer: typeof work.layer === 'number' ? work.layer : null,
      },
      composition: {
        locationCount: locations.length || null,
        locations,
      },
      print: {
        editions: buildPrintEditions(work.slug),
      },
      importReview: {
        needsReview: true,
        notes: notes.join('\n'),
      },
    },
  }

  return {
    slug: work.slug,
    action: 'create',
    title: work.name.trim(),
    yearCreated,
    seriesType,
    completionStatus,
    compositeNumber: work.seriesOrder ?? null,
    image: {
      path: imagePath,
      filename: imageFilename,
      found: Boolean(imagePath),
      archiveFirstEditionOnly: false,
    },
    yearUnknown,
    cityCount: locations.length,
    fieldsToFill,
    odd,
    notes,
    createPayload,
    localized: {
      en: {
        title: enTitle || work.name.trim(),
        megacities: {
          identity: {
            translatedTitles: enTitle,
          },
        },
        primaryImageAltText: altEn(work.name.trim()),
      },
      de: {
        title: deTitle || work.name.trim(),
        megacities: {
          identity: {
            translatedTitles: deTitle,
          },
        },
        primaryImageAltText: altDe(work.name.trim()),
      },
    },
  }
}

function buildUpdatePlan(work: SourceWork, existing: Artwork): SlugPlan {
  const fieldsToFill: string[] = []
  const odd: string[] = []
  const notes: string[] = []
  const megacities = (existing.megacities ?? {}) as Record<string, unknown>
  const identity = (megacities.identity ?? {}) as Record<string, unknown>
  const geo = (megacities.geo ?? {}) as Record<string, unknown>
  const composition = (megacities.composition ?? {}) as Record<string, unknown>
  const existingLocations = (composition.locations as LocationRow[] | null | undefined) ?? []

  const built = buildLocations(work)
  const incomingLocations = built.locations
  if (built.note) notes.push(built.note)
  if (work.slug === 'skate-city' && incomingLocations.length) {
    const withCoords = incomingLocations.filter(
      (row) => row.coordinates?.lat != null || row.coordinates?.lng != null,
    ).length
    const withType = incomingLocations.filter((row) => row.spotType).length
    if (withCoords === 0) {
      odd.push('skate spots have no lat/lng in source JSON')
    }
    if (withType === 0) {
      odd.push('skate spots have no spotType in source JSON')
    }
    odd.push('source city stored on locations.country (no dedicated city field)')
  }

  const nextIdentity: Record<string, unknown> = {}
  const nativeTitle = fillEmptyString(identity.nativeTitle, work.titleNative || work.name)
  if (nativeTitle !== undefined) {
    nextIdentity.nativeTitle = nativeTitle
    fieldsToFill.push('identity.nativeTitle')
  }
  const nativeTitleLang = fillEmptyString(identity.nativeTitleLang, work.lng)
  if (nativeTitleLang !== undefined) {
    nextIdentity.nativeTitleLang = nativeTitleLang
    fieldsToFill.push('identity.nativeTitleLang')
  }

  const nextGeo: Record<string, unknown> = {}
  const seriesType = resolveSeriesType(work)
  const geoType =
    seriesType === 'skate_city' ? null : work.geo?.type === 'group' ? 'group' : 'country'
  if (isBlank(geo.geoType) && geoType) {
    nextGeo.geoType = geoType
    fieldsToFill.push('geo.geoType')
  }
  const existingIso = Array.isArray(geo.isoCodes) ? geo.isoCodes : []
  if (existingIso.length === 0) {
    const codes = isoCodesFromGeo(work.geo)
    if (codes.length) {
      nextGeo.isoCodes = codes.map((code) => ({ code }))
      fieldsToFill.push(`geo.isoCodes[${codes.length}]`)
    }
  }
  const globeLayer = fillEmptyNumber(geo.globeLayer, typeof work.layer === 'number' ? work.layer : null)
  if (globeLayer !== undefined) {
    nextGeo.globeLayer = globeLayer
    fieldsToFill.push('geo.globeLayer')
  }

  const merged = mergeLocations(existingLocations, incomingLocations)
  const nextComposition: Record<string, unknown> = {}
  if (merged.locations) {
    nextComposition.locations = merged.locations
    fieldsToFill.push(...merged.filled)
  }
  const locationCount = fillEmptyNumber(
    composition.locationCount,
    (merged.locations ?? existingLocations).length || null,
  )
  if (locationCount !== undefined) {
    nextComposition.locationCount = locationCount
    fieldsToFill.push('composition.locationCount')
  }

  const primaryName = mediaFilename(existing.primaryImage as Media | number | null | undefined)
  const completion = (megacities.series as { completionStatus?: string } | undefined)
    ?.completionStatus
  const existingKind = classifyExistingPrimary(primaryName, completion ?? null)

  const enTitle = translatedTitle(work, 'en')
  const deTitle = translatedTitle(work, 'de')
  // Localized translatedTitles filled only when blank — checked at apply via locale reads.
  const localized: SlugPlan['localized'] = { en: {}, de: {} }
  if (enTitle) {
    fieldsToFill.push('identity.translatedTitles.en (if empty)')
    localized.en = {
      title: enTitle,
      megacities: { identity: { translatedTitles: enTitle } },
    }
  }
  if (deTitle) {
    fieldsToFill.push('identity.translatedTitles.de (if empty)')
    localized.de = {
      title: deTitle,
      megacities: { identity: { translatedTitles: deTitle } },
    }
  } else {
    // de title required when writing other de locale fields later
    localized.de = {
      ...(localized.de ?? {}),
      title: work.name.trim(),
    }
  }

  if (existing.status !== 'published') {
    odd.push(`existing status is ${existing.status} (will not change)`)
  }
  if (yugogradGeoMismatch(work, existing)) {
    odd.push('geo is group in source but seriesType already set — not overwriting seriesType')
  }

  const hasMegacitiesPatch =
    Object.keys(nextIdentity).length > 0 ||
    Object.keys(nextGeo).length > 0 ||
    Object.keys(nextComposition).length > 0

  const updatePayload: Record<string, unknown> = {}
  if (hasMegacitiesPatch) {
    updatePayload.megacities = {
      ...(Object.keys(nextIdentity).length ? { identity: nextIdentity } : {}),
      ...(Object.keys(nextGeo).length ? { geo: nextGeo } : {}),
      ...(Object.keys(nextComposition).length ? { composition: nextComposition } : {}),
    }
  }

  // Archive first-edition scan without changing primaryImage.
  const imagePath = resolveCompPath(work.slug)
  const imageFilename = imagePath ? `${work.slug}--first-edition.jpg` : null
  if (imagePath && imageFilename) {
    fieldsToFill.push(
      `archiveFirstEdition=${imageFilename} (primaryImage unchanged)`,
      'stateVersions[First edition]',
    )
  } else {
    odd.push('small_comp image missing for first-edition archive')
  }

  const actionable =
    Object.keys(updatePayload).length > 0 ||
    Boolean(imagePath) ||
    Boolean(localized.en && Object.keys(localized.en).length) ||
    Boolean(localized.de && Object.keys(localized.de).length)

  return {
    slug: work.slug,
    action: actionable ? 'update' : 'skip',
    title: existing.title,
    yearCreated: existing.yearCreated,
    seriesType:
      ((megacities.series as { seriesType?: SlugPlan['seriesType'] } | undefined)?.seriesType as
        | SlugPlan['seriesType']
        | undefined) || resolveSeriesType(work),
    completionStatus:
      (completion as SlugPlan['completionStatus'] | undefined) || 'first_edition',
    compositeNumber:
      ((megacities.series as { compositeNumber?: number } | undefined)?.compositeNumber as
        | number
        | null
        | undefined) ??
      work.seriesOrder ??
      null,
    image: {
      path: imagePath,
      filename: imageFilename,
      found: Boolean(imagePath),
      archiveFirstEditionOnly: true,
      existingPrimary: primaryName,
      existingKind,
    },
    cityCount: (merged.locations ?? existingLocations).length,
    fieldsToFill: actionable ? fieldsToFill : [],
    odd,
    notes,
    updatePayload: actionable ? updatePayload : undefined,
    localized,
  }
}

function yugogradGeoMismatch(work: SourceWork, existing: Artwork): boolean {
  if (work.slug !== 'yugograd') return false
  const seriesType = (existing.megacities as { series?: { seriesType?: string } } | undefined)
    ?.series?.seriesType
  return work.geo?.type === 'group' && seriesType === 'composite_country'
}

async function backupDatabase(): Promise<string> {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const outRel = `backups/bernardbolter-pre-megacities-import-${stamp}.dump`
  const outAbs = path.resolve(process.cwd(), outRel)
  fs.mkdirSync(path.dirname(outAbs), { recursive: true })

  const remoteScript = `#!/usr/bin/env python3
import os, urllib.parse, subprocess, pathlib
url = os.environ.get("DATABASE_URL_REMOTE") or os.environ.get("DATABASE_URL") or ""
if not url:
    raise SystemExit("DATABASE_URL missing on remote")
u = urllib.parse.urlparse(url)
password = urllib.parse.unquote(u.password or "")
env = os.environ.copy()
env["PGPASSWORD"] = password
out = pathlib.Path("/tmp/bernardbolter-pre-megacities-import.dump")
subprocess.check_call(
    ["pg_dump", "-h", "127.0.0.1", "-p", "5432", "-U", u.username or "bernardbolter",
     "-d", (u.path or "/bernardbolter").lstrip("/") or "bernardbolter", "-Fc", "-f", str(out)],
    env=env,
)
print(out)
`
  const tmpPy = '/tmp/remote_pg_dump_megacities_import.py'
  fs.writeFileSync(tmpPy, remoteScript)

  // Prefer remote pg 17 via netcup host used in prior backups.
  try {
    execFileSync('scp', ['-o', 'BatchMode=yes', tmpPy, 'netcup-postgres:/tmp/remote_pg_dump_megacities_import.py'], {
      stdio: 'inherit',
    })
    const databaseUrl = process.env.DATABASE_URL
    if (!databaseUrl) throw new Error('DATABASE_URL is not configured')
    // Pass URL only for password/db name; dump always hits local postgres on the server.
    execFileSync(
      'ssh',
      [
        '-o',
        'BatchMode=yes',
        'netcup-postgres',
        `DATABASE_URL=${JSON.stringify(databaseUrl)} python3 /tmp/remote_pg_dump_megacities_import.py`,
      ],
      { stdio: 'inherit' },
    )
    execFileSync(
      'scp',
      ['-o', 'BatchMode=yes', 'netcup-postgres:/tmp/bernardbolter-pre-megacities-import.dump', outAbs],
      { stdio: 'inherit' },
    )
    execFileSync(
      'ssh',
      [
        '-o',
        'BatchMode=yes',
        'netcup-postgres',
        'rm -f /tmp/bernardbolter-pre-megacities-import.dump /tmp/remote_pg_dump_megacities_import.py',
      ],
      { stdio: 'inherit' },
    )
    return outAbs
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(
      `Backup failed (remote pg_dump via netcup-postgres). Refusing --apply. ${message}`,
    )
  }
}

async function findMediaByFilename(
  payload: Payload,
  filename: string,
): Promise<number | null> {
  const result = await payload.find({
    collection: 'media',
    where: { filename: { equals: filename } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const id = result.docs[0]?.id
  return typeof id === 'number' ? id : null
}

async function uploadFirstEdition(
  payload: Payload,
  workTitle: string,
  imagePath: string,
  filename: string,
): Promise<number> {
  const existingId = await findMediaByFilename(payload, filename)
  if (existingId != null) {
    console.log(`  reuse media ${filename} id=${existingId}`)
    return existingId
  }
  const data = fs.readFileSync(imagePath)
  const media = await payload.create({
    collection: 'media',
    data: {
      alt: altEn(workTitle),
    },
    file: {
      data,
      mimetype: 'image/jpeg',
      name: filename,
      size: data.length,
    },
    overrideAccess: true,
  })
  return media.id as number
}

function nextTitleFromMegacities(patch: Record<string, unknown>): string | null {
  const translated = (
    patch.megacities as { identity?: { translatedTitles?: string | null } } | undefined
  )?.identity?.translatedTitles
  return typeof translated === 'string' && translated.trim() ? translated.trim() : null
}

async function applyLocalizedIfEmpty(
  payload: Payload,
  artworkId: number,
  locale: 'en' | 'de',
  patch: Record<string, unknown>,
): Promise<string[]> {
  if (!patch || Object.keys(patch).length === 0) return []
  const current = (await payload.findByID({
    collection: 'artworks',
    id: artworkId,
    depth: 0,
    locale,
    overrideAccess: true,
  })) as Artwork

  const filled: string[] = []
  const data: Record<string, unknown> = {}

  const megPatch = patch.megacities as
    | { identity?: { translatedTitles?: string | null } }
    | undefined
  const nextTranslatedTitle = megPatch?.identity?.translatedTitles
  const curTranslatedTitle = (
    current.megacities as { identity?: { translatedTitles?: string | null } } | null
  )?.identity?.translatedTitles
  if (!isBlank(nextTranslatedTitle) && isBlank(curTranslatedTitle)) {
    data.megacities = {
      identity: { translatedTitles: nextTranslatedTitle },
    }
    filled.push(`identity.translatedTitles.${locale}`)
  }

  const nextAlt = patch.primaryImageAltText as string | undefined
  if (!isBlank(nextAlt) && isBlank(current.primaryImageAltText)) {
    data.primaryImageAltText = nextAlt
    filled.push(`primaryImageAltText.${locale}`)
  }

  // Localized title is required — fill empty locale titles from patch.title or translatedTitles.
  const nextLocaleTitle =
    (typeof patch.title === 'string' && patch.title.trim()) ||
    nextTitleFromMegacities(patch) ||
    null
  if (!isBlank(nextLocaleTitle) && isBlank(current.title)) {
    data.title = nextLocaleTitle
    filled.push(`title.${locale}`)
  }

  if (Object.keys(data).length === 0) return []

  await payload.update({
    collection: 'artworks',
    id: artworkId,
    data,
    locale,
    overrideAccess: true,
  })
  return filled
}

async function applyCreate(payload: Payload, plan: Extract<SlugPlan, { action: 'create' }>) {
  if (!plan.createPayload) throw new Error(`create plan missing payload for ${plan.slug}`)

  const data = { ...plan.createPayload }
  let mediaId: number | null = null
  if (plan.image.path && plan.image.filename) {
    mediaId = await uploadFirstEdition(payload, plan.title, plan.image.path, plan.image.filename)
    data.primaryImage = mediaId
    data.stateVersions = [
      {
        description: 'First edition',
        year: plan.yearCreated,
        date: String(plan.yearCreated),
        type: 'other',
        image: mediaId,
      },
    ]
  }

  const created = await payload.create({
    collection: 'artworks',
    data: data as Omit<Artwork, 'id' | 'createdAt' | 'updatedAt'>,
    overrideAccess: true,
  })

  for (const locale of ['en', 'de'] as const) {
    const patch = { ...(plan.localized?.[locale] ?? {}) }
    // Title is localized + required — every locale write must include it.
    const translated = (
      patch.megacities as { identity?: { translatedTitles?: string | null } } | undefined
    )?.identity?.translatedTitles
    patch.title = (typeof translated === 'string' && translated.trim()) || plan.title

    await payload.update({
      collection: 'artworks',
      id: created.id,
      data: patch,
      locale,
      overrideAccess: true,
    })
  }

  return created.id
}

function hasFirstEditionStateVersion(stateVersions: unknown): boolean {
  if (!Array.isArray(stateVersions)) return false
  return stateVersions.some((row) => {
    if (!row || typeof row !== 'object') return false
    const description = String((row as { description?: unknown }).description ?? '')
      .trim()
      .toLowerCase()
    return description === 'first edition'
  })
}

async function applyUpdate(payload: Payload, plan: SlugPlan, existing: Artwork) {
  const data: Record<string, unknown> = {
    ...(plan.updatePayload ?? {}),
  }

  if (
    plan.image.archiveFirstEditionOnly &&
    plan.image.path &&
    plan.image.filename
  ) {
    const mediaId = await uploadFirstEdition(
      payload,
      plan.title,
      plan.image.path,
      plan.image.filename,
    )
    const existingVersions = Array.isArray(existing.stateVersions)
      ? [...existing.stateVersions]
      : []
    if (!hasFirstEditionStateVersion(existingVersions)) {
      existingVersions.push({
        description: 'First edition',
        year: plan.yearCreated,
        date: String(plan.yearCreated),
        type: 'other',
        image: mediaId,
      })
      data.stateVersions = existingVersions
    } else {
      // Still uploaded media for archive; stateVersions already has First edition.
      console.log(
        `  note: ${plan.slug} already had First edition stateVersion; uploaded ${plan.image.filename} id=${mediaId}`,
      )
    }
    // Intentionally do NOT set primaryImage.
  }

  if (Object.keys(data).length > 0) {
    await payload.update({
      collection: 'artworks',
      id: existing.id,
      data,
      overrideAccess: true,
    })
  }
  const filled: string[] = [...plan.fieldsToFill]
  for (const locale of ['en', 'de'] as const) {
    const patch = plan.localized?.[locale]
    if (!patch) continue
    const localeFilled = await applyLocalizedIfEmpty(payload, existing.id, locale, patch)
    filled.push(...localeFilled)
  }
  return filled
}

function printReport(plans: SlugPlan[]) {
  console.log(`\nMegacities import ${APPLY ? 'APPLY' : 'DRY-RUN'}`)
  console.log(`JSON:  ${JSON_PATH}`)
  console.log(`Comps: ${COMPS_DIR}`)
  console.log(`Works: ${plans.length}`)
  console.log('—'.repeat(72))

  for (const plan of plans) {
    let img: string
    if (plan.image.archiveFirstEditionOnly) {
      const archive = plan.image.found
        ? `archive ${plan.image.filename}`
        : 'archive IMAGE MISSING'
      img = `keep primary=${plan.image.existingPrimary ?? 'none'} (${plan.image.existingKind}); ${archive}`
    } else if (plan.image.found) {
      img = `upload ${plan.image.filename} as primary`
    } else {
      img = 'IMAGE MISSING'
    }
    console.log(
      `\n${plan.slug}  [${plan.action}]  year=${plan.yearCreated}${plan.yearUnknown ? ' (UNKNOWN)' : ''}  type=${plan.seriesType}  completion=${plan.completionStatus}  cities=${plan.cityCount}`,
    )
    console.log(`  title: ${plan.title}`)
    console.log(`  image: ${img}`)
    if (plan.fieldsToFill.length) {
      console.log(`  fill: ${plan.fieldsToFill.join(', ')}`)
    } else {
      console.log('  fill: (nothing)')
    }
    if (plan.odd.length) console.log(`  odd: ${plan.odd.join('; ')}`)
    if (plan.notes.length && plan.action === 'create') {
      console.log(`  review notes: ${plan.notes.join(' | ')}`)
    }
  }

  const summary = {
    create: plans.filter((p) => p.action === 'create').length,
    update: plans.filter((p) => p.action === 'update').length,
    skip: plans.filter((p) => p.action === 'skip').length,
    missingImages: plans.filter((p) => p.action === 'create' && !p.image.found).length,
  }
  console.log('\n' + '—'.repeat(72))
  console.log(
    `Summary: create=${summary.create} update=${summary.update} skip=${summary.skip} missingImages=${summary.missingImages}`,
  )
  if (!APPLY) {
    console.log('Dry-run only. Re-run with --apply after review (backup runs automatically).')
  }
}

async function main() {
  if (!fs.existsSync(JSON_PATH)) {
    throw new Error(`Megacities JSON not found: ${JSON_PATH}`)
  }
  if (!fs.existsSync(COMPS_DIR)) {
    throw new Error(`small_comps dir not found: ${COMPS_DIR}`)
  }

  const works = loadSourceWorks()
  const payload = await getPayload({ config })
  const seriesId = await findMegacitiesSeriesId(payload)

  const plans: SlugPlan[] = []
  for (const work of works) {
    if (!work.slug?.trim()) {
      console.warn('Skipping work without slug', work.name)
      continue
    }
    const existing = await findExistingBySlug(payload, work.slug)
    if (existing && existing.status === 'published') {
      plans.push(buildUpdatePlan(work, existing))
    } else if (existing) {
      // Non-published existing — treat carefully: do not create duplicate; update empty only.
      const plan = buildUpdatePlan(work, existing)
      plan.odd.push('already exists (non-published) — update-empty only, no recreate')
      plans.push(plan)
    } else {
      plans.push(buildCreatePlan(work, seriesId))
    }
  }

  printReport(plans)

  if (!APPLY) {
    process.exit(0)
  }

  console.log('\nTaking Postgres backup before apply…')
  const backupPath = await backupDatabase()
  console.log(`Backup: ${backupPath}`)

  let failures = 0
  for (const plan of plans) {
    if (plan.action === 'skip') continue
    try {
      if (plan.action === 'create') {
        const id = await applyCreate(payload, plan as Extract<SlugPlan, { action: 'create' }>)
        console.log(`[created] ${plan.slug} id=${id}`)
        continue
      }
      const existing = await findExistingBySlug(payload, plan.slug)
      if (!existing) {
        console.error(`[update miss] ${plan.slug}`)
        failures += 1
        continue
      }
      const filled = await applyUpdate(payload, plan, existing)
      console.log(`[updated] ${plan.slug} filled=${filled.join(', ') || 'localized-only/none'}`)
    } catch (error) {
      failures += 1
      const message = error instanceof Error ? error.message : String(error)
      console.error(`[fail] ${plan.slug}: ${message}`)
    }
  }

  console.log(failures ? `\nApply finished with ${failures} failure(s).` : '\nApply complete.')
  process.exit(failures ? 1 : 0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
