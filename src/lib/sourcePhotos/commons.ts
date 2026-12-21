/** Wikimedia Commons import helpers for the studio photo archive. */

import { parseApproximateDateYear } from '@/hooks/artworkAch'
import type { SOURCE_PHOTO_CITY_OPTIONS } from '@/fields/sourcePhotoShared'
import {
  suggestCaptureTechnology,
  type CaptureSuggestion,
} from '@/lib/sourcePhotos/captureSuggestion'

export const COMMONS_API = 'https://commons.wikimedia.org/w/api.php'
export const COMMONS_FILE_PAGE = 'https://commons.wikimedia.org/wiki/'

/** Descriptive User-Agent required by Wikimedia API policy. */
export const COMMONS_USER_AGENT =
  'BernardBolterStudio/1.0 (https://bernardbolter.com; source-photo archive; studio import)'

export type SourcePhotoLicence =
  | 'public-domain'
  | 'cc0'
  | 'cc-by'
  | 'cc-by-sa'
  | 'cc-by-nc-nd'
  | 'other'

export type SourcePhotoUse = 'paintable' | 'b-roll' | 'not-usable'

export type SourcePhotoCity = (typeof SOURCE_PHOTO_CITY_OPTIONS)[number]['value']

export type { CaptureSuggestion }

export type CommonsMappedMeta = {
  title: string
  creator: string | null
  approximateDate: string | null
  approximateDateYear: number | null
  description: string | null
  licence: SourcePhotoLicence
  licenceRaw: string | null
  licenceUrl: string | null
  credit: string | null
  institution: string | null
  city: SourcePhotoCity | null
  use: SourcePhotoUse | null
  useReason: string | null
  notes: string | null
  captureSuggestion: CaptureSuggestion | null
}

export type CommonsMapContext = {
  categories?: string[]
  lat?: number | null
  lng?: number | null
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

const CITY_RULES: Array<{
  city: Exclude<SourcePhotoCity, 'other'>
  pattern: RegExp
  box: { minLat: number; maxLat: number; minLng: number; maxLng: number }
}> = [
  {
    city: 'berlin',
    pattern: /\bberlin\b/i,
    box: { minLat: 52.33, maxLat: 52.68, minLng: 13.08, maxLng: 13.77 },
  },
  {
    city: 'san-francisco',
    pattern: /\bsan francisco\b/i,
    box: { minLat: 37.7, maxLat: 37.84, minLng: -122.52, maxLng: -122.35 },
  },
  {
    city: 'hamburg',
    pattern: /\bhamburg\b/i,
    box: { minLat: 53.39, maxLat: 53.74, minLng: 9.73, maxLng: 10.33 },
  },
  {
    city: 'rotterdam',
    pattern: /\brotterdam\b/i,
    box: { minLat: 51.85, maxLat: 52.0, minLng: 4.35, maxLng: 4.61 },
  },
  {
    city: 'new-york',
    pattern: /\b(new york|nyc|manhattan|brooklyn)\b/i,
    box: { minLat: 40.49, maxLat: 40.92, minLng: -74.26, maxLng: -73.7 },
  },
  {
    city: 'munich',
    pattern: /\b(munich|münchen|munchen)\b/i,
    box: { minLat: 48.06, maxLat: 48.25, minLng: 11.36, maxLng: 11.73 },
  },
  {
    city: 'vienna',
    pattern: /\b(vienna|wien)\b/i,
    box: { minLat: 48.12, maxLat: 48.33, minLng: 16.18, maxLng: 16.58 },
  },
]

const INSTITUTION_WORD =
  /\b(museum|museums|musée|musee|archives?|archiv|library|libraries|bibliothek|stiftung|galerie|gallery|rijksmuseum|smithsonian)\b/i

export function stripHtml(value: string): string {
  const withoutTags = value.replace(/<[^>]*>/g, ' ')
  const decoded = withoutTags.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity[0] === '#') {
      const hex = entity[1] === 'x' || entity[1] === 'X'
      const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10)
      if (!Number.isFinite(code)) return match
      try {
        return String.fromCodePoint(code)
      } catch {
        return match
      }
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match
  })
  return decoded.replace(/\s+/g, ' ').trim()
}

function extValue(meta: Record<string, unknown> | null | undefined, key: string): string | null {
  if (!meta) return null
  const entry = meta[key]
  if (!entry || typeof entry !== 'object') return null
  const raw = (entry as { value?: unknown }).value
  if (typeof raw !== 'string') return null
  const text = stripHtml(raw)
  return text || null
}

function extRaw(meta: Record<string, unknown> | null | undefined, key: string): string | null {
  if (!meta) return null
  const entry = meta[key]
  if (!entry || typeof entry !== 'object') return null
  const raw = (entry as { value?: unknown }).value
  return typeof raw === 'string' && raw.trim() ? raw : null
}

export function parseCommonsFileRef(input: string): { title: string; filePageUrl: string } | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  let fileName = trimmed
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const url = new URL(trimmed)
      if (!/(^|\.)wikimedia\.org$/i.test(url.hostname) && !/(^|\.)wikipedia\.org$/i.test(url.hostname)) {
        return null
      }
      const wikiIndex = url.pathname.indexOf('/wiki/')
      if (wikiIndex === -1) return null
      fileName = decodeURIComponent(url.pathname.slice(wikiIndex + '/wiki/'.length))
    }
  } catch {
    return null
  }

  fileName = fileName.replace(/_/g, ' ').trim()
  if (!fileName) return null
  if (!/^file:/i.test(fileName)) fileName = `File:${fileName}`
  const title = `File:${fileName.slice(fileName.indexOf(':') + 1).trim()}`
  if (title === 'File:') return null
  return {
    title,
    filePageUrl: `${COMMONS_FILE_PAGE}${encodeURIComponent(title).replace(/%3A/i, ':').replace(/%20/g, '_')}`,
  }
}

export function mapCommonsLicence(shortName: string | null): {
  licence: SourcePhotoLicence
  licenceRaw: string | null
} {
  if (!shortName) return { licence: 'other', licenceRaw: null }
  const raw = stripHtml(shortName)
  const key = raw.toLowerCase().replace(/[_/]+/g, ' ').replace(/\s+/g, ' ').trim()

  if (
    key === 'cc0' ||
    key === 'cc 0' ||
    key === 'cc-zero' ||
    key.includes('cc0') ||
    key.includes('creative commons zero')
  ) {
    return { licence: 'cc0', licenceRaw: raw }
  }

  if (
    key.includes('public domain') ||
    key === 'pd' ||
    key.startsWith('pd-') ||
    key.startsWith('pd ') ||
    /\bpd-/.test(key)
  ) {
    return { licence: 'public-domain', licenceRaw: raw }
  }

  if (key.includes('by-nc-nd') || key.includes('by nc nd') || key.includes('noncommercial-noderiv')) {
    return { licence: 'cc-by-nc-nd', licenceRaw: raw }
  }

  if (key.includes('by-sa') || key.includes('by sa') || key.includes('attribution-share')) {
    return { licence: 'cc-by-sa', licenceRaw: raw }
  }

  if (
    (key.includes('cc by') || key.includes('cc-by') || key === 'attribution' || key.includes('cc-by-')) &&
    !key.includes('nc') &&
    !key.includes('nd')
  ) {
    return { licence: 'cc-by', licenceRaw: raw }
  }

  return { licence: 'other', licenceRaw: raw }
}

export function useForLicence(licence: SourcePhotoLicence): {
  use: SourcePhotoUse | null
  useReason: string | null
} {
  if (licence === 'public-domain' || licence === 'cc0') {
    return {
      use: 'paintable',
      useReason: 'Licence is public domain or CC0. Use is set to paintable.',
    }
  }
  if (licence === 'cc-by-nc-nd') {
    return {
      use: 'not-usable',
      useReason:
        'Licence is CC BY-NC-ND, which does not allow the painted derivative. Use is set to not usable.',
    }
  }
  if (licence === 'cc-by' || licence === 'cc-by-sa') {
    return {
      use: 'b-roll',
      useReason: `Licence is ${licence}, which requires attribution. Use is set to b-roll.`,
    }
  }
  return {
    use: 'b-roll',
    useReason: `Licence is ${licence}, which is not public domain or CC0. Use is set to b-roll.`,
  }
}

export function displayTitleFromCommons(fileTitle: string): string {
  return fileTitle.replace(/^File:/i, '').replace(/_/g, ' ').trim()
}

/**
 * Strip Commons QuickStatements / hidden-template remnants and normalise
 * "circa 1860" to "c. 1860".
 */
export function cleanCommonsDate(raw: string | null | undefined): string | null {
  if (!raw) return null
  let text = stripHtml(raw)
  text = text.replace(/\bdate\s+QS:P\S*/gi, ' ')
  text = text.replace(/\bQS:P\S*/gi, ' ')
  text = text.replace(/\s+/g, ' ').trim()
  if (!text) return null
  text = text.replace(/\b(?:circa|ca\.)\s+/gi, 'c. ')
  text = text.replace(/\bc\.\s+/gi, 'c. ')
  return text
}

export { suggestCaptureTechnology }

function citiesFromText(text: string): Set<Exclude<SourcePhotoCity, 'other'>> {
  const found = new Set<Exclude<SourcePhotoCity, 'other'>>()
  for (const rule of CITY_RULES) {
    if (rule.pattern.test(text)) found.add(rule.city)
  }
  return found
}

function cityFromCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined,
): Exclude<SourcePhotoCity, 'other'> | null {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  const hits = CITY_RULES.filter(
    (rule) =>
      lat >= rule.box.minLat &&
      lat <= rule.box.maxLat &&
      lng >= rule.box.minLng &&
      lng <= rule.box.maxLng,
  )
  return hits.length === 1 ? hits[0].city : null
}

export function inferCommonsCity(args: {
  title?: string | null
  categories?: string[]
  lat?: number | null
  lng?: number | null
}): SourcePhotoCity | null {
  const hits = new Set<Exclude<SourcePhotoCity, 'other'>>()
  if (args.title) {
    for (const city of citiesFromText(args.title)) hits.add(city)
  }
  for (const category of args.categories ?? []) {
    for (const city of citiesFromText(category.replace(/^Category:/i, ''))) hits.add(city)
  }
  const fromCoords = cityFromCoordinates(args.lat, args.lng)
  if (fromCoords) hits.add(fromCoords)
  if (hits.size !== 1) return null
  return [...hits][0]
}

function looksLikeUrl(text: string): boolean {
  return /^https?:\/\//i.test(text.trim())
}

function extractInstitutionName(text: string): string | null {
  const donated = text.match(
    /\b(?:by|from) the ([^.]{3,90}?(?:Museum(?: of Art)?|Archives?(?: and Records Administration)?|Library|Archive|Musée|Stiftung|Bibliothek)[^.]{0,40})/i,
  )
  if (donated?.[1]) return donated[1].replace(/\s+/g, ' ').trim()

  const named = text.match(
    /((?:[A-Z0-9][\w.'’-]*)(?:\s+(?:of|and|the|for|de|des|[A-Z0-9][\w.'’-]*)){0,10}\s+(?:Museum(?: of Art)?|Archives?(?: and Records Administration)?|Library|Archive|Musée[^,.]{0,40}|Stiftung|Bibliothek))/,
  )
  if (named?.[1]) return named[1].replace(/\s+/g, ' ').trim()

  if (text.length <= 90 && INSTITUTION_WORD.test(text) && !looksLikeUrl(text)) return text
  return null
}

export function institutionFromCommons(source: string | null, credit: string | null): string | null {
  for (const raw of [source, credit]) {
    if (!raw) continue
    const text = stripHtml(raw).replace(/\s+/g, ' ').trim()
    if (!text || looksLikeUrl(text) || /^own work$/i.test(text)) continue
    if (!INSTITUTION_WORD.test(text)) continue
    const extracted = extractInstitutionName(text)
    if (extracted) return extracted
  }
  return null
}

function parseDecimalCoord(value: string | null): number | null {
  if (!value) return null
  const decimal = Number.parseFloat(value)
  return Number.isFinite(decimal) ? decimal : null
}

export function mapCommonsExtmetadata(
  fileTitle: string,
  meta: Record<string, unknown> | null | undefined,
  context: CommonsMapContext = {},
): CommonsMappedMeta {
  const licenceShort = extValue(meta, 'LicenseShortName')
  const mappedLicence = mapCommonsLicence(licenceShort)
  const useRule = useForLicence(mappedLicence.licence)
  const notesParts: string[] = []
  if (mappedLicence.licence === 'other' && mappedLicence.licenceRaw) {
    notesParts.push(`Commons licence: ${mappedLicence.licenceRaw}`)
  }
  if (useRule.useReason) notesParts.push(useRule.useReason)

  const approximateDate = cleanCommonsDate(extRaw(meta, 'DateTimeOriginal') ?? extValue(meta, 'DateTimeOriginal'))
  const approximateDateYear = parseApproximateDateYear(approximateDate)
  const title = displayTitleFromCommons(fileTitle)
  const categoriesFromMeta = (extValue(meta, 'Categories') ?? '')
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean)
  const categories = [...(context.categories ?? []), ...categoriesFromMeta]
  const lat = context.lat ?? parseDecimalCoord(extValue(meta, 'GPSLatitude'))
  const lng = context.lng ?? parseDecimalCoord(extValue(meta, 'GPSLongitude'))

  return {
    title,
    creator: extValue(meta, 'Artist'),
    approximateDate,
    approximateDateYear,
    description: extValue(meta, 'ImageDescription'),
    licence: mappedLicence.licence,
    licenceRaw: mappedLicence.licenceRaw,
    licenceUrl: extValue(meta, 'LicenseUrl'),
    credit: extValue(meta, 'Credit'),
    institution: institutionFromCommons(extRaw(meta, 'Source') ?? extValue(meta, 'Source'), extRaw(meta, 'Credit')),
    city: inferCommonsCity({ title, categories, lat, lng }),
    use: useRule.use,
    useReason: useRule.useReason,
    notes: notesParts.length > 0 ? notesParts.join('\n') : null,
    captureSuggestion: suggestCaptureTechnology(approximateDateYear),
  }
}

export type CommonsImageInfo = {
  filePageUrl: string
  originalUrl: string
  width: number | null
  height: number | null
  mime: string | null
  mapped: CommonsMappedMeta
}

type CommonsApiResponse = {
  query?: {
    pages?: Record<
      string,
      {
        missing?: boolean
        title?: string
        categories?: Array<{ title?: string }>
        coordinates?: Array<{ lat?: number; lon?: number }>
        imageinfo?: Array<{
          url?: string
          descriptionurl?: string
          width?: number
          height?: number
          mime?: string
          extmetadata?: Record<string, { value?: string }>
        }>
      }
    >
  }
}

export async function fetchCommonsImageInfo(input: string): Promise<CommonsImageInfo> {
  const parsed = parseCommonsFileRef(input)
  if (!parsed) {
    throw new Error('Paste a Wikimedia Commons file-page URL or a File: name.')
  }

  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    prop: 'imageinfo|categories|coordinates',
    iiprop: 'url|size|mime|extmetadata',
    cllimit: '50',
    titles: parsed.title,
    origin: '*',
  })

  const response = await fetch(`${COMMONS_API}?${params.toString()}`, {
    headers: {
      'User-Agent': COMMONS_USER_AGENT,
      Accept: 'application/json',
    },
  })
  if (!response.ok) {
    throw new Error(`Commons API returned ${response.status}`)
  }

  const json = (await response.json()) as CommonsApiResponse
  const pages = json.query?.pages ? Object.values(json.query.pages) : []
  const page = pages[0]
  if (!page || page.missing || !page.imageinfo?.[0]?.url) {
    throw new Error('Commons did not return an image for that file.')
  }

  const info = page.imageinfo[0]
  const fileTitle = page.title || parsed.title
  const coord = page.coordinates?.[0]
  return {
    filePageUrl: info.descriptionurl || parsed.filePageUrl,
    originalUrl: info.url as string,
    width: typeof info.width === 'number' ? info.width : null,
    height: typeof info.height === 'number' ? info.height : null,
    mime: typeof info.mime === 'string' ? info.mime : null,
    mapped: mapCommonsExtmetadata(fileTitle, info.extmetadata ?? null, {
      categories: (page.categories ?? []).map((item) => item.title ?? '').filter(Boolean),
      lat: typeof coord?.lat === 'number' ? coord.lat : null,
      lng: typeof coord?.lon === 'number' ? coord.lon : null,
    }),
  }
}

export async function downloadCommonsOriginal(url: string): Promise<{
  bytes: Buffer
  mimeType: string
  filename: string
}> {
  const response = await fetch(url, {
    headers: { 'User-Agent': COMMONS_USER_AGENT },
  })
  if (!response.ok) {
    throw new Error(`Could not download the Commons original (${response.status}).`)
  }
  const mimeType = response.headers.get('content-type')?.split(';')[0]?.trim() || 'application/octet-stream'
  const bytes = Buffer.from(await response.arrayBuffer())
  const pathname = new URL(url).pathname
  const filename = decodeURIComponent(pathname.split('/').pop() || 'commons-original')
  return { bytes, mimeType, filename }
}
