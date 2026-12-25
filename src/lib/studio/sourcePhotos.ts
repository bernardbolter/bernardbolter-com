import type { Payload, Where } from 'payload'

import type { Media, SourcePhoto, User } from '@/payload-types'

import {
  downloadCommonsOriginal,
  fetchCommonsImageInfo,
} from '@/lib/sourcePhotos/commons'
import { parseCityWrite } from '@/lib/sourcePhotos/cityWrite'
import { cityRelationId } from '@/lib/sourcePhotos/cityRelation'
import { relationId } from '@/lib/sourcePhotos/fits'
import { streetViewFromWrite } from '@/lib/sourcePhotos/streetViewWrite'
import { PHASH_DUPLICATE_MAX_DISTANCE } from '@/fields/sourcePhotoShared'
import { hammingDistance } from '@/lib/sourcePhotos/phash'
import { studioSourcePhotoOriginalApiPath } from '@/lib/sourcePhotos/paths'
import { resolveMediaUrl } from '@/lib/studio/media'
import { lexicalToPlain, plainToStoryNotes } from '@/lib/studio/lexicalText'
import { derivativePublicUrl, imageBasenameFromUrlOrKey } from '@/lib/media/artworkR2Images'

export type PhotoListFilters = {
  city?: string
  neighbourhood?: string
  use?: string
  status?: string
  sourceType?: string
  skyRoom?: string
  subject?: string
  fitsA4?: string
  fitsA3?: string
  sharpEnough?: string
  published?: string
  q?: string
}

function checkboxWhere(value: string | undefined): boolean | undefined {
  if (value === 'true') return true
  if (value === 'false') return false
  return undefined
}

export function photoListWhere(filters: PhotoListFilters): Where {
  const and: Where[] = []
  if (filters.city) {
    const cityId = Number(filters.city)
    and.push({ city: { equals: Number.isFinite(cityId) ? cityId : filters.city } })
  }
  if (filters.neighbourhood) and.push({ neighbourhood: { equals: Number(filters.neighbourhood) } })
  if (filters.use) and.push({ use: { equals: filters.use } })
  if (filters.status) and.push({ status: { equals: filters.status } })
  if (filters.sourceType) and.push({ sourceType: { equals: filters.sourceType } })
  if (filters.skyRoom) and.push({ skyRoom: { equals: filters.skyRoom } })
  if (filters.subject) and.push({ depicts: { equals: Number(filters.subject) } })
  const fitsA4 = checkboxWhere(filters.fitsA4)
  const fitsA3 = checkboxWhere(filters.fitsA3)
  const sharpEnough = checkboxWhere(filters.sharpEnough)
  const published = checkboxWhere(filters.published)
  if (fitsA4 !== undefined) and.push({ fitsA4: { equals: fitsA4 } })
  if (fitsA3 !== undefined) and.push({ fitsA3: { equals: fitsA3 } })
  if (sharpEnough !== undefined) and.push({ sharpEnough: { equals: sharpEnough } })
  if (published !== undefined) and.push({ published: { equals: published } })
  if (filters.q?.trim()) {
    const q = filters.q.trim()
    and.push({
      or: [{ title: { contains: q } }, { creator: { contains: q } }],
    })
  }
  return and.length > 0 ? { and } : {}
}

export function webImageUrl(photo: SourcePhoto): string | null {
  const media = photo.webImage
  if (!media || typeof media === 'number') return null
  return resolveMediaUrl(media as Media)
}

export function webImageDisplayUrl(photo: SourcePhoto): string | null {
  const url = webImageUrl(photo)
  if (!url) return null
  try {
    const base = imageBasenameFromUrlOrKey(url)
    return base ? derivativePublicUrl(base, '1200w') : url
  } catch {
    return url
  }
}

async function resolveCityFilter(payload: Payload, city: string | undefined): Promise<string | undefined> {
  if (!city) return undefined
  if (/^\d+$/.test(city)) return city
  const found = await payload.find({
    collection: 'neighbourhoods',
    where: {
      and: [{ slug: { equals: city } }, { level: { equals: 'city' } }],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return found.docs[0] ? String(found.docs[0].id) : city
}

export async function listStudioSourcePhotos(
  payload: Payload,
  user: User,
  filters: PhotoListFilters,
) {
  const city = await resolveCityFilter(payload, filters.city)
  const where = photoListWhere({ ...filters, city })
  if (filters.q?.trim()) {
    const q = filters.q.trim()
    const matched = await payload.find({
      collection: 'neighbourhoods',
      where: {
        and: [
          { hidden: { not_equals: true } },
          { or: [{ name: { contains: q } }, { slug: { contains: q } }, { 'aliases.alias': { contains: q } }] },
        ],
      },
      limit: 200,
      depth: 0,
      overrideAccess: true,
    })
    const ids = matched.docs.map((doc) => doc.id)
    if (ids.length > 0) {
      const extra: Where = { neighbourhood: { in: ids } }
      const existing = where.and
      if (Array.isArray(existing)) {
        const withoutQ = existing.filter((clause) => !('or' in clause && Array.isArray(clause.or) && clause.or.some((item) => 'title' in item)))
        where.and = [
          ...withoutQ,
          {
            or: [{ title: { contains: q } }, { creator: { contains: q } }, extra],
          },
        ]
      }
    }
  }
  return payload.find({
    collection: 'source-photos',
    where,
    sort: '-updatedAt',
    limit: 200,
    depth: 1,
    locale: 'en',
    overrideAccess: false,
    user,
  })
}

export async function getStudioSourcePhoto(payload: Payload, user: User, id: number) {
  return payload.findByID({
    collection: 'source-photos',
    id,
    depth: 2,
    locale: 'en',
    overrideAccess: true,
    user,
  })
}

export async function originalDownloadPath(
  payload: Payload,
  original: SourcePhoto['original'],
): Promise<string | null> {
  const id = relationId(original)
  if (id == null) return null
  const doc = await payload.findByID({
    collection: 'source-photo-originals',
    id,
    depth: 0,
    overrideAccess: true,
  })
  if (!doc?.filename) return null
  return studioSourcePhotoOriginalApiPath(String(doc.filename))
}

export type PhotoWriteInput = {
  title?: string
  altText?: string
  creator?: string
  approximateDate?: string
  sourceUrl?: string
  institution?: string
  licence?: SourcePhoto['licence']
  licenceUrl?: string
  city?: number | string | SourcePhoto['city']
  neighbourhood?: number | null
  neighbourhoodOverride?: boolean
  use?: SourcePhoto['use']
  status?: SourcePhoto['status']
  sourceType?: SourcePhoto['sourceType']
  clientPermission?: boolean
  clientPermissionNote?: string
  copies?: SourcePhoto['copies']
  dateFrom?: number | null
  dateTo?: number | null
  datePrecision?: SourcePhoto['datePrecision']
  depicts?: number[]
  skyRoom?: SourcePhoto['skyRoom']
  conditionNotes?: string
  hold?: SourcePhoto['hold']
  usedIn?: SourcePhoto['usedIn']
  published?: boolean
  fitsA4?: boolean
  fitsA3?: boolean
  sharpEnough?: boolean
  notes?: string
  storyNotes?: string
  imageCaptureType?: number | null
  captureNote?: string
  objectLat?: number | null
  objectLng?: number | null
  viewpointLat?: number | null
  viewpointLng?: number | null
  bearing?: number | null
  bearingLocked?: boolean
  streetView?: {
    panoId?: string | null
    heading?: number | string | null
    pitch?: number | string | null
    fov?: number | string | null
  }
  original?: number
}

export function photoDataFromInput(input: PhotoWriteInput) {
  const data: Record<string, unknown> = {}
  const assign = (key: string, value: unknown) => {
    if (value !== undefined) data[key] = value
  }
  assign('title', input.title)
  assign('altText', input.altText)
  assign('creator', input.creator)
  assign('approximateDate', input.approximateDate)
  assign('sourceUrl', input.sourceUrl)
  assign('institution', input.institution)
  assign('licence', input.licence)
  assign('licenceUrl', input.licenceUrl)
  assign('city', input.city)
  assign('neighbourhood', input.neighbourhood)
  assign('neighbourhoodOverride', input.neighbourhoodOverride)
  assign('use', input.use)
  assign('sourceType', input.sourceType)
  assign('clientPermission', input.clientPermission)
  assign('clientPermissionNote', input.clientPermissionNote)
  assign('copies', input.copies)
  assign('dateFrom', input.dateFrom)
  assign('dateTo', input.dateTo)
  assign('datePrecision', input.datePrecision)
  assign('depicts', input.depicts)
  assign('skyRoom', input.skyRoom)
  assign('conditionNotes', input.conditionNotes)
  assign('hold', input.hold)
  assign('usedIn', input.usedIn)
  assign('published', input.published)
  assign('fitsA4', input.fitsA4)
  assign('fitsA3', input.fitsA3)
  assign('sharpEnough', input.sharpEnough)
  assign('notes', input.notes)
  assign('imageCaptureType', input.imageCaptureType)
  assign('captureNote', input.captureNote)
  assign('objectLat', input.objectLat)
  assign('objectLng', input.objectLng)
  assign('viewpointLat', input.viewpointLat)
  assign('viewpointLng', input.viewpointLng)
  assign('bearing', input.bearing)
  assign('bearingLocked', input.bearingLocked)
  assign('original', input.original)
  if (input.storyNotes !== undefined) data.storyNotes = plainToStoryNotes(input.storyNotes)
  if (input.streetView) {
    data.streetView = streetViewFromWrite(input.streetView)
  }
  if (typeof input.neighbourhood === 'string' && /^\d+$/.test(input.neighbourhood)) {
    data.neighbourhood = Number(input.neighbourhood)
  }
  if (typeof input.imageCaptureType === 'string' && /^\d+$/.test(String(input.imageCaptureType))) {
    data.imageCaptureType = Number(input.imageCaptureType)
  }
  return data
}

export async function resolveCityWrite(
  payload: Payload,
  value: unknown,
): Promise<number | null | undefined> {
  if (value === undefined) return undefined
  const parsed = parseCityWrite(value)
  if (parsed.kind === 'empty') return null
  if (parsed.kind === 'id') return parsed.id
  if (parsed.kind === 'slug') {
    const id = await resolveCityIdBySlug(payload, parsed.slug)
    if (id == null) throw new Error(`No city record with slug "${parsed.slug}".`)
    return id
  }
  throw new Error('City must be a city record.')
}

async function photoDataForWrite(payload: Payload, input: PhotoWriteInput) {
  const data = photoDataFromInput(input)
  if (input.city !== undefined) data.city = await resolveCityWrite(payload, input.city)
  return data
}

export async function createStudioSourcePhoto(
  payload: Payload,
  user: User,
  input: PhotoWriteInput,
) {
  return payload.create({
    collection: 'source-photos',
    data: {
      published: false,
      status: 'available',
      ...(await photoDataForWrite(payload, input)),
    },
    locale: 'en',
    overrideAccess: true,
    user,
  })
}

export async function updateStudioSourcePhoto(
  payload: Payload,
  user: User,
  id: number,
  input: PhotoWriteInput,
) {
  return payload.update({
    collection: 'source-photos',
    id,
    data: await photoDataForWrite(payload, input),
    locale: 'en',
    overrideAccess: true,
    user,
    depth: 1,
  })
}

export async function createOriginalFromBytes(
  payload: Payload,
  user: User,
  file: { bytes: Buffer; mimeType: string; filename: string },
) {
  return payload.create({
    collection: 'source-photo-originals',
    data: {},
    file: {
      data: file.bytes,
      mimetype: file.mimeType || 'application/octet-stream',
      name: file.filename,
      size: file.bytes.length,
    },
    overrideAccess: true,
    user,
  })
}

export async function resolveCityIdBySlug(payload: Payload, slug: string): Promise<number | undefined> {
  const found = await payload.find({
    collection: 'neighbourhoods',
    where: {
      and: [{ slug: { equals: slug } }, { level: { equals: 'city' } }],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return found.docs[0]?.id
}

export async function importCommonsPhoto(payload: Payload, user: User, input: string) {
  const info = await fetchCommonsImageInfo(input)
  const downloaded = await downloadCommonsOriginal(info.originalUrl)
  const original = await createOriginalFromBytes(payload, user, downloaded)
  const photo = await createStudioSourcePhoto(payload, user, {
    original: original.id,
    title: info.mapped.title,
    altText: info.mapped.description ?? info.mapped.title,
    creator: info.mapped.creator ?? undefined,
    approximateDate: info.mapped.approximateDate ?? undefined,
    sourceUrl: info.filePageUrl,
    institution: info.mapped.institution ?? undefined,
    licence: info.mapped.licence,
    licenceUrl: info.mapped.licenceUrl ?? undefined,
    city: info.mapped.city ? await resolveCityIdBySlug(payload, info.mapped.city) : undefined,
    use: info.mapped.use ?? undefined,
    notes: info.mapped.notes ?? undefined,
    sourceType: 'commons',
    published: false,
  })
  return { photo, useReason: info.mapped.useReason, mapped: info.mapped }
}

export async function listStudioCaptureTechnologies(payload: Payload, user: User) {
  return payload.find({
    collection: 'image-capture-technologies',
    sort: 'name',
    limit: 100,
    depth: 0,
    locale: 'en',
    overrideAccess: false,
    user,
  })
}

export function serializePhoto(photo: SourcePhoto) {
  const capture = photo.imageCaptureType
  return {
    ...photo,
    city: cityRelationId(photo.city),
    storyNotesText: lexicalToPlain(photo.storyNotes),
    webImageUrl: webImageUrl(photo),
    webImageDisplayUrl: webImageDisplayUrl(photo),
    streetView: photo.streetView
      ? {
          panoId: photo.streetView.panoId ?? null,
          heading: photo.streetView.heading ?? null,
          pitch: photo.streetView.pitch ?? null,
          fov: photo.streetView.fov ?? null,
        }
      : photo.streetView,
    imageCaptureTypeId:
      typeof capture === 'object' && capture && 'id' in capture
        ? capture.id
        : typeof capture === 'number'
          ? capture
          : null,
    linkedArtworks: Array.isArray(photo.linkedArtworks)
      ? (photo.linkedArtworks as Array<{
          id: number
          title?: string | null
          slug?: string | null
          year?: number | null
          thumbnail?: string | null
          role?: string | null
          revisitedSubjectAvailable?: boolean | null
        }>)
      : [],
  }
}

export async function findNearDuplicatePhotos(
  payload: Payload,
  photo: SourcePhoto,
): Promise<Array<{ id: number; title: string; distance: number }>> {
  if (!photo.phash) return []
  const found = await payload.find({
    collection: 'source-photos',
    where: {
      and: [{ phash: { exists: true } }, { id: { not_equals: photo.id } }],
    },
    limit: 500,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  return found.docs
    .map((doc) => {
      if (typeof doc.phash !== 'string') return null
      const distance = hammingDistance(photo.phash as string, doc.phash)
      if (distance > PHASH_DUPLICATE_MAX_DISTANCE) return null
      return {
        id: doc.id,
        title: typeof doc.title === 'string' ? doc.title : `Photo ${doc.id}`,
        distance,
      }
    })
    .filter((item): item is { id: number; title: string; distance: number } => item != null)
    .sort((a, b) => a.distance - b.distance)
}
