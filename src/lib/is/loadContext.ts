import type { Payload } from 'payload'

import { firstMainPhotoId, sourcePhotoLinksFromAch } from '@/lib/sourcePhotos/links'
import { relationId } from './ids'
import type { MomentRecord, NowLineRecord, PaintingPlace, PlaceNode } from './types'
import type { IsSentenceTemplates } from './assemble'

const ACH_SERIES = new Set([
  'a-colorful-history',
  'gates-of-perception',
  'mediums-of-perception',
  'mediums-of-war',
])

export function artworkSeriesSlug(artwork: Record<string, unknown>): string | null {
  if (typeof artwork.seriesSlug === 'string') return artwork.seriesSlug
  const series = artwork.series
  if (series && typeof series === 'object' && 'slug' in series) {
    return String((series as { slug?: unknown }).slug ?? '') || null
  }
  return null
}

const PLACE_NODE_SELECT = {
  level: true,
  parent: true,
  city: true,
  slug: true,
} as const

const PLACE_DETAIL_SELECT = {
  ...PLACE_NODE_SELECT,
  timeZone: true,
} as const

const PHOTO_SELECT = {
  approximateDate: true,
  approximateDateYear: true,
  dateFrom: true,
  neighbourhood: true,
  city: true,
  objectLat: true,
  objectLng: true,
  viewpointLat: true,
  viewpointLng: true,
} as const

const ARTWORK_IS_SELECT = {
  slug: true,
  title: true,
  status: true,
  series: true,
  seriesSlug: true,
  availabilityStatus: true,
  ach: {
    sourcePhotoLinks: {
      photo: true,
      role: true,
      id: true,
    },
    location: {
      placeName: true,
    },
    neighborhoodCommission: {
      revisitedSubjectAvailable: true,
    },
  },
} as const

const MOMENT_SELECT = {
  name: true,
  slug: true,
  days: true,
  timeRanges: true,
  dateRanges: true,
  dates: true,
  holidays: true,
  light: true,
  places: true,
  specialDay: true,
} as const

const NOW_LINE_SELECT = {
  text: true,
  places: true,
  artworks: true,
  moments: true,
  onlyDays: true,
  light: true,
  howOften: true,
  active: true,
} as const

export async function loadPlaceNodes(payload: Payload): Promise<PlaceNode[]> {
  const result = await payload.find({
    collection: 'neighbourhoods',
    limit: 1000,
    depth: 0,
    overrideAccess: true,
    select: PLACE_NODE_SELECT,
  })
  return result.docs.map((doc) => ({
    id: doc.id,
    level: doc.level,
    parentId: relationId(doc.parent),
    cityId: relationId(doc.city),
    slug: doc.slug,
  }))
}

export async function loadMoments(payload: Payload): Promise<MomentRecord[]> {
  const result = await payload.find({
    collection: 'moments',
    limit: 500,
    depth: 0,
    overrideAccess: true,
    select: MOMENT_SELECT,
  })
  return result.docs as unknown as MomentRecord[]
}

export async function loadNowLines(payload: Payload): Promise<NowLineRecord[]> {
  const result = await payload.find({
    collection: 'now-lines',
    limit: 2000,
    depth: 0,
    locale: 'all',
    overrideAccess: true,
    select: NOW_LINE_SELECT,
  })
  return result.docs as unknown as NowLineRecord[]
}

export async function loadIsTemplates(payload: Payload): Promise<IsSentenceTemplates> {
  try {
    const doc = await payload.findGlobal({
      slug: 'is-sentences',
      locale: 'all',
      overrideAccess: true,
    })
    return doc as unknown as IsSentenceTemplates
  } catch {
    return {}
  }
}

export async function loadPaintingForIs(
  payload: Payload,
  slug: string,
  opts: { publishedOnly: boolean },
): Promise<{
  artwork: Record<string, unknown>
  painting: PaintingPlace
  photo: {
    approximateDate?: string | null
    approximateDateYear?: number | null
    dateFrom?: number | null
  } | null
} | null> {
  const found = await payload.find({
    collection: 'artworks',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    locale: 'all',
    overrideAccess: true,
    select: ARTWORK_IS_SELECT,
  })
  const artwork = found.docs[0] as unknown as Record<string, unknown> | undefined
  if (!artwork) return null
  if (opts.publishedOnly && artwork.status !== 'published') return null
  const slugValue = artworkSeriesSlug(artwork)
  if (slugValue && !ACH_SERIES.has(slugValue) && artwork.seriesSlug !== 'a-colorful-history') {
    // Still allow ACH descendants; seriesSlug on the record is the leaf.
  }

  const ach = (artwork.ach ?? {}) as Record<string, unknown>
  const photoId = firstMainPhotoId(sourcePhotoLinksFromAch(ach))
  let photo: Record<string, unknown> | null = null
  if (photoId != null) {
    photo = (await payload.findByID({
      collection: 'source-photos',
      id: photoId,
      depth: 0,
      overrideAccess: true,
      select: PHOTO_SELECT,
    })) as unknown as Record<string, unknown>
  }

  const neighbourhoodId = photo ? relationId(photo.neighbourhood) : null
  const cityId = photo ? relationId(photo.city) : null
  let neighbourhood: Record<string, unknown> | null = null
  let city: Record<string, unknown> | null = null
  if (neighbourhoodId) {
    neighbourhood = (await payload.findByID({
      collection: 'neighbourhoods',
      id: neighbourhoodId,
      depth: 0,
      overrideAccess: true,
      select: PLACE_DETAIL_SELECT,
    })) as unknown as Record<string, unknown>
  }
  const resolvedCityId = cityId ?? relationId(neighbourhood?.city)
  if (resolvedCityId) {
    city = (await payload.findByID({
      collection: 'neighbourhoods',
      id: resolvedCityId,
      depth: 0,
      overrideAccess: true,
      select: PLACE_DETAIL_SELECT,
    })) as unknown as Record<string, unknown>
  }

  let districtId: string | null = null
  if (neighbourhood?.level === 'district') districtId = neighbourhoodId
  else if (neighbourhood?.level === 'neighbourhood') {
    const parentId = relationId(neighbourhood.parent)
    if (parentId) {
      const parent = (await payload.findByID({
        collection: 'neighbourhoods',
        id: parentId,
        depth: 0,
        overrideAccess: true,
        select: PLACE_DETAIL_SELECT,
      })) as unknown as Record<string, unknown>
      if (parent.level === 'district') districtId = parentId
    }
  }

  const timeZone =
    (typeof city?.timeZone === 'string' && city.timeZone) ||
    (typeof neighbourhood?.timeZone === 'string' && neighbourhood.timeZone) ||
    'Europe/Berlin'

  return {
    artwork,
    painting: {
      artworkId: artwork.id as number,
      neighbourhoodId: neighbourhood?.level === 'neighbourhood' ? neighbourhoodId : null,
      districtId,
      cityId: resolvedCityId,
      citySlug: typeof city?.slug === 'string' ? city.slug : null,
      lat: typeof photo?.objectLat === 'number' ? photo.objectLat : (photo?.viewpointLat as number | null),
      lng: typeof photo?.objectLng === 'number' ? photo.objectLng : (photo?.viewpointLng as number | null),
      timeZone,
    },
    photo: photo
      ? {
          approximateDate: (photo.approximateDate as string | null) ?? null,
          approximateDateYear: (photo.approximateDateYear as number | null) ?? null,
          dateFrom: (photo.dateFrom as number | null) ?? null,
        }
      : null,
  }
}

export function artworkTitle(artwork: Record<string, unknown>, locale: 'en' | 'de'): string {
  const title = artwork.title
  if (typeof title === 'string') return title
  if (title && typeof title === 'object') {
    const record = title as { en?: string; de?: string }
    return (locale === 'de' ? record.de || record.en : record.en || record.de) ?? ''
  }
  return ''
}

export function artworkPlaceOverride(artwork: Record<string, unknown>): unknown {
  const ach = artwork.ach as { location?: { placeName?: unknown } } | undefined
  return ach?.location?.placeName ?? null
}
