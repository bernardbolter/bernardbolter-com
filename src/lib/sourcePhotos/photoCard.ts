import {
  SOURCE_PHOTO_DATE_PRECISION_VALUES,
  SOURCE_PHOTO_LICENCE_VALUES,
  SOURCE_PHOTO_SKY_ROOM_VALUES,
  SOURCE_PHOTO_SOURCE_TYPE_VALUES,
  SOURCE_PHOTO_STATUS_VALUES,
  SOURCE_PHOTO_USE_VALUES,
} from '@/fields/sourcePhotoShared'
import { bearingDegrees } from '@/lib/sourcePhotos/geo'

export const SOURCE_PHOTO_CARD_ID = 'source-photo/v1'

export const SOURCE_PHOTO_CARD_FIELD_KEYS = [
  'approximateDate',
  'approximateDateYear',
  'imageCaptureType',
  'captureNote',
  'city',
  'neighbourhood',
  'use',
  'status',
  'institution',
  'creator',
  'licence',
  'licenceUrl',
  'objectPin',
  'objectLat',
  'objectLng',
  'viewpointPin',
  'viewpointLat',
  'viewpointLng',
  'bearing',
  'bearingLocked',
  'streetView',
  'storyNotes',
  'notes',
  'title',
  'altText',
  'sourceType',
  'depicts',
  'skyRoom',
  'dateFrom',
  'dateTo',
  'datePrecision',
  'conditionNotes',
] as const

export type SourcePhotoCardFieldKey = (typeof SOURCE_PHOTO_CARD_FIELD_KEYS)[number]

export type SourcePhotoCardPin = { lat: number; lng: number }

export type SourcePhotoCardStreetView = {
  heading?: number
  pitch?: number
  fov?: number
  panoId?: string
}

export type SourcePhotoCardFields = {
  approximateDate?: string
  approximateDateYear?: number
  imageCaptureType?: string
  captureNote?: string
  city?: string
  neighbourhood?: string
  use?: string
  status?: string
  institution?: string
  creator?: string
  licence?: string
  licenceUrl?: string
  objectPin?: SourcePhotoCardPin
  objectLat?: number
  objectLng?: number
  viewpointPin?: SourcePhotoCardPin
  viewpointLat?: number
  viewpointLng?: number
  bearing?: number
  bearingLocked?: boolean
  streetView?: SourcePhotoCardStreetView
  storyNotes?: string
  notes?: string
  title?: string
  altText?: string
  sourceType?: string
  depicts?: string[]
  skyRoom?: string
  dateFrom?: number
  dateTo?: number
  datePrecision?: string
  conditionNotes?: string
}

export type SourcePhotoCardIssue = {
  key: string
  message: string
}

export type ParsedSourcePhotoCard = {
  ok: boolean
  card: string | null
  label: string | null
  confidence: string | null
  fields: SourcePhotoCardFields
  /** Value errors. Any issue blocks the whole card. */
  issues: SourcePhotoCardIssue[]
  /** Unknown keys. Skipped; they do not block the card. */
  warnings: SourcePhotoCardIssue[]
}

const FIELD_KEY_SET = new Set<string>(SOURCE_PHOTO_CARD_FIELD_KEYS)
const META_KEYS = new Set(['card', 'label', 'confidence'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function asTrimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function parsePin(value: unknown): SourcePhotoCardPin | { error: string } {
  if (!isRecord(value)) return { error: 'must be { lat, lng } with valid coordinates' }
  const extra = Object.keys(value).filter((key) => key !== 'lat' && key !== 'lng')
  if (extra.length > 0) return { error: `has unknown keys: ${extra.join(', ')}` }
  const lat = asFiniteNumber(value.lat)
  const lng = asFiniteNumber(value.lng)
  if (lat == null || lng == null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { error: 'must be { lat, lng } with latitude −90–90 and longitude −180–180' }
  }
  return { lat, lng }
}

function parseLatitude(key: string, value: unknown): { value: number } | { error: string } {
  const lat = asFiniteNumber(value)
  if (lat == null || lat < -90 || lat > 90) {
    return { error: `${key} must be a latitude from −90 to 90` }
  }
  return { value: lat }
}

function parseLongitude(key: string, value: unknown): { value: number } | { error: string } {
  const lng = asFiniteNumber(value)
  if (lng == null || lng < -180 || lng > 180) {
    return { error: `${key} must be a longitude from −180 to 180` }
  }
  return { value: lng }
}

function parseStreetView(value: unknown): SourcePhotoCardStreetView | { error: string } {
  if (!isRecord(value)) return { error: 'streetView must be an object' }
  const extra = Object.keys(value).filter((key) => !['heading', 'pitch', 'fov', 'panoId'].includes(key))
  if (extra.length > 0) return { error: `streetView has unknown keys: ${extra.join(', ')}` }

  const streetView: SourcePhotoCardStreetView = {}
  if (value.heading !== undefined) {
    const heading = asFiniteNumber(value.heading)
    if (heading == null || heading < 0 || heading > 360) return { error: 'streetView.heading must be 0–360' }
    streetView.heading = heading
  }
  if (value.pitch !== undefined) {
    const pitch = asFiniteNumber(value.pitch)
    if (pitch == null || pitch < -90 || pitch > 90) return { error: 'streetView.pitch must be −90–90' }
    streetView.pitch = pitch
  }
  if (value.fov !== undefined) {
    const fov = asFiniteNumber(value.fov)
    if (fov == null || fov < 1 || fov > 180) return { error: 'streetView.fov must be 1–180' }
    streetView.fov = fov
  }
  if (value.panoId !== undefined) {
    if (typeof value.panoId !== 'string') return { error: 'streetView.panoId must be a string' }
    streetView.panoId = value.panoId.trim()
  }
  return streetView
}

function parseField(
  key: SourcePhotoCardFieldKey,
  value: unknown,
): { value: SourcePhotoCardFields[SourcePhotoCardFieldKey] } | { error: string } {
  switch (key) {
    case 'approximateDate':
    case 'captureNote':
    case 'institution':
    case 'creator':
    case 'licenceUrl':
    case 'storyNotes':
    case 'notes':
    case 'title':
    case 'altText':
    case 'conditionNotes': {
      if (typeof value !== 'string') return { error: `${key} must be a string` }
      return { value: value }
    }
    case 'sourceType': {
      const sourceType = asTrimmedString(value)
      if (
        !sourceType ||
        !SOURCE_PHOTO_SOURCE_TYPE_VALUES.includes(
          sourceType as (typeof SOURCE_PHOTO_SOURCE_TYPE_VALUES)[number],
        )
      ) {
        return { error: `sourceType must be one of ${SOURCE_PHOTO_SOURCE_TYPE_VALUES.join(', ')}` }
      }
      return { value: sourceType }
    }
    case 'skyRoom': {
      const skyRoom = asTrimmedString(value)
      if (
        !skyRoom ||
        !SOURCE_PHOTO_SKY_ROOM_VALUES.includes(skyRoom as (typeof SOURCE_PHOTO_SKY_ROOM_VALUES)[number])
      ) {
        return { error: `skyRoom must be one of ${SOURCE_PHOTO_SKY_ROOM_VALUES.join(', ')}` }
      }
      return { value: skyRoom }
    }
    case 'datePrecision': {
      const datePrecision = asTrimmedString(value)
      if (
        !datePrecision ||
        !SOURCE_PHOTO_DATE_PRECISION_VALUES.includes(
          datePrecision as (typeof SOURCE_PHOTO_DATE_PRECISION_VALUES)[number],
        )
      ) {
        return {
          error: `datePrecision must be one of ${SOURCE_PHOTO_DATE_PRECISION_VALUES.join(', ')}`,
        }
      }
      return { value: datePrecision }
    }
    case 'dateFrom':
    case 'dateTo': {
      const year = asFiniteNumber(value)
      if (year == null || !Number.isInteger(year) || year < 1 || year > 9999) {
        return { error: `${key} must be a whole year` }
      }
      return { value: year }
    }
    case 'depicts': {
      if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || !/^Q\d+$/i.test(item))) {
        return { error: 'depicts must be an array of Wikidata ids such as Q82425' }
      }
      return { value: value.map((item) => String(item).toUpperCase()) }
    }
    case 'approximateDateYear': {
      const year = asFiniteNumber(value)
      if (year == null || !Number.isInteger(year) || year < 1 || year > 9999) {
        return { error: 'approximateDateYear must be a whole year' }
      }
      return { value: year }
    }
    case 'imageCaptureType':
    case 'neighbourhood': {
      const slug = asTrimmedString(value)
      if (!slug) return { error: `${key} must be a slug` }
      return { value: slug }
    }
    case 'city': {
      const city = asTrimmedString(value)
      if (!city) return { error: 'city must be a city slug' }
      return { value: city }
    }
    case 'use': {
      const use = asTrimmedString(value)
      if (!use || !SOURCE_PHOTO_USE_VALUES.includes(use as (typeof SOURCE_PHOTO_USE_VALUES)[number])) {
        return { error: `use must be one of ${SOURCE_PHOTO_USE_VALUES.join(', ')}` }
      }
      return { value: use }
    }
    case 'status': {
      const status = asTrimmedString(value)
      if (!status || !SOURCE_PHOTO_STATUS_VALUES.includes(status as (typeof SOURCE_PHOTO_STATUS_VALUES)[number])) {
        return { error: `status must be one of ${SOURCE_PHOTO_STATUS_VALUES.join(', ')}` }
      }
      return { value: status }
    }
    case 'licence': {
      const licence = asTrimmedString(value)
      if (
        !licence ||
        !SOURCE_PHOTO_LICENCE_VALUES.includes(licence as (typeof SOURCE_PHOTO_LICENCE_VALUES)[number])
      ) {
        return { error: `licence must be one of ${SOURCE_PHOTO_LICENCE_VALUES.join(', ')}` }
      }
      return { value: licence }
    }
    case 'objectLat':
    case 'viewpointLat':
      return parseLatitude(key, value)
    case 'objectLng':
    case 'viewpointLng':
      return parseLongitude(key, value)
    case 'objectPin':
    case 'viewpointPin': {
      const pin = parsePin(value)
      if ('error' in pin) return { error: `${key} ${pin.error}` }
      return { value: pin }
    }
    case 'bearing': {
      const bearing = asFiniteNumber(value)
      if (bearing == null || bearing < 0 || bearing > 360) return { error: 'bearing must be 0–360' }
      return { value: bearing }
    }
    case 'bearingLocked': {
      if (typeof value !== 'boolean') return { error: 'bearingLocked must be true or false' }
      return { value }
    }
    case 'streetView': {
      const streetView = parseStreetView(value)
      if ('error' in streetView) return streetView
      return { value: streetView }
    }
    default:
      return { error: `Unsupported key ${key}` }
  }
}

export function parseSourcePhotoCard(input: unknown): ParsedSourcePhotoCard {
  const empty: ParsedSourcePhotoCard = {
    ok: false,
    card: null,
    label: null,
    confidence: null,
    fields: {},
    issues: [],
    warnings: [],
  }

  let raw: unknown = input
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input) as unknown
    } catch {
      return { ...empty, issues: [{ key: 'card', message: 'Paste valid JSON.' }] }
    }
  }

  if (!isRecord(raw)) {
    return { ...empty, issues: [{ key: 'card', message: 'The card must be a JSON object.' }] }
  }

  const card = asTrimmedString(raw.card)
  const issues: SourcePhotoCardIssue[] = []
  if (card !== SOURCE_PHOTO_CARD_ID) {
    issues.push({ key: 'card', message: `card must be "${SOURCE_PHOTO_CARD_ID}".` })
  }

  const label = raw.label === undefined ? null : typeof raw.label === 'string' ? raw.label : null
  if (raw.label !== undefined && typeof raw.label !== 'string') {
    issues.push({ key: 'label', message: 'label must be a string. It is shown and not stored.' })
  }
  const confidence =
    raw.confidence === undefined
      ? null
      : typeof raw.confidence === 'string' || typeof raw.confidence === 'number'
        ? String(raw.confidence)
        : null
  if (raw.confidence !== undefined && confidence == null) {
    issues.push({
      key: 'confidence',
      message: 'confidence must be a string or number. It is shown and not stored.',
    })
  }

  const fields: SourcePhotoCardFields = {}
  const warnings: SourcePhotoCardIssue[] = []
  for (const [key, value] of Object.entries(raw)) {
    if (META_KEYS.has(key)) continue
    if (!FIELD_KEY_SET.has(key)) {
      warnings.push({ key, message: `Unknown key "${key}" was skipped.` })
      continue
    }
    const parsed = parseField(key as SourcePhotoCardFieldKey, value)
    if ('error' in parsed) {
      issues.push({ key, message: parsed.error })
      continue
    }
    ;(fields as Record<string, unknown>)[key] = parsed.value
  }

  const failed = new Set(issues.map((issue) => issue.key))
  pairCoordinates(fields, issues, failed, 'objectLat', 'objectLng', 'objectPin')
  pairCoordinates(fields, issues, failed, 'viewpointLat', 'viewpointLng', 'viewpointPin')

  return {
    ok: card === SOURCE_PHOTO_CARD_ID && issues.length === 0,
    card,
    label,
    confidence,
    fields,
    issues,
    warnings,
  }
}

function pairCoordinates(
  fields: SourcePhotoCardFields,
  issues: SourcePhotoCardIssue[],
  failed: Set<string>,
  latKey: 'objectLat' | 'viewpointLat',
  lngKey: 'objectLng' | 'viewpointLng',
  pinKey: 'objectPin' | 'viewpointPin',
) {
  if (failed.has(latKey) || failed.has(lngKey) || failed.has(pinKey)) return
  const lat = fields[latKey]
  const lng = fields[lngKey]
  if ((lat == null) !== (lng == null)) {
    const missing = lat == null ? latKey : lngKey
    issues.push({ key: missing, message: `${latKey} and ${lngKey} must both be set.` })
    delete fields[latKey]
    delete fields[lngKey]
    return
  }
  if (lat == null || lng == null) return
  const pin = fields[pinKey]
  if (pin && (pin.lat !== lat || pin.lng !== lng)) {
    issues.push({
      key: pinKey,
      message: `${pinKey} does not match ${latKey} and ${lngKey}.`,
    })
    delete fields[pinKey]
    delete fields[latKey]
    delete fields[lngKey]
  }
}

export function pinsFromCardFields(fields: SourcePhotoCardFields): {
  object?: SourcePhotoCardPin
  viewpoint?: SourcePhotoCardPin
} {
  const object =
    fields.objectLat != null && fields.objectLng != null
      ? { lat: fields.objectLat, lng: fields.objectLng }
      : fields.objectPin
  const viewpoint =
    fields.viewpointLat != null && fields.viewpointLng != null
      ? { lat: fields.viewpointLat, lng: fields.viewpointLng }
      : fields.viewpointPin
  return {
    ...(object ? { object } : {}),
    ...(viewpoint ? { viewpoint } : {}),
  }
}

/**
 * Same rule as placing pins on the map and as the source-photo beforeChange hook:
 * a locked bearing is kept; otherwise both pins compute the bearing.
 */
export function bearingAfterCard(args: {
  bearing?: number
  bearingLocked?: boolean
  object: SourcePhotoCardPin | null
  viewpoint: SourcePhotoCardPin | null
  currentBearing: number | null
  currentLocked: boolean
}): { bearing: number | null; locked: boolean } {
  const locked = args.bearingLocked ?? args.currentLocked
  const stored = args.bearing !== undefined ? args.bearing : args.currentBearing
  if (locked && stored != null) return { bearing: stored, locked: true }
  if (args.object && args.viewpoint) {
    return {
      bearing: bearingDegrees(args.viewpoint.lat, args.viewpoint.lng, args.object.lat, args.object.lng),
      locked,
    }
  }
  return { bearing: stored, locked }
}

export function formatSourcePhotoCardValue(value: unknown): string {
  if (value == null || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
