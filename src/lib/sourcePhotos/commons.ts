/** Wikimedia Commons import helpers for the studio photo archive. */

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

export type CommonsMappedMeta = {
  title: string
  creator: string | null
  approximateDate: string | null
  description: string | null
  licence: SourcePhotoLicence
  licenceRaw: string | null
  licenceUrl: string | null
  credit: string | null
  use: SourcePhotoUse | null
  useReason: string | null
  notes: string | null
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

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
    return { use: null, useReason: null }
  }
  if (licence === 'cc-by-nc-nd') {
    return {
      use: 'not-usable',
      useReason:
        'Licence is CC BY-NC-ND, which does not allow the painted derivative. Use is set to not usable.',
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

export function mapCommonsExtmetadata(
  fileTitle: string,
  meta: Record<string, unknown> | null | undefined,
): CommonsMappedMeta {
  const licenceShort = extValue(meta, 'LicenseShortName')
  const mappedLicence = mapCommonsLicence(licenceShort)
  const useRule = useForLicence(mappedLicence.licence)
  const notesParts: string[] = []
  if (mappedLicence.licence === 'other' && mappedLicence.licenceRaw) {
    notesParts.push(`Commons licence: ${mappedLicence.licenceRaw}`)
  }
  if (useRule.useReason) notesParts.push(useRule.useReason)

  return {
    title: displayTitleFromCommons(fileTitle),
    creator: extValue(meta, 'Artist'),
    approximateDate: extValue(meta, 'DateTimeOriginal'),
    description: extValue(meta, 'ImageDescription'),
    licence: mappedLicence.licence,
    licenceRaw: mappedLicence.licenceRaw,
    licenceUrl: extValue(meta, 'LicenseUrl'),
    credit: extValue(meta, 'Credit'),
    use: useRule.use,
    useReason: useRule.useReason,
    notes: notesParts.length > 0 ? notesParts.join('\n') : null,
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
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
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
  return {
    filePageUrl: info.descriptionurl || parsed.filePageUrl,
    originalUrl: info.url as string,
    width: typeof info.width === 'number' ? info.width : null,
    height: typeof info.height === 'number' ? info.height : null,
    mime: typeof info.mime === 'string' ? info.mime : null,
    mapped: mapCommonsExtmetadata(fileTitle, info.extmetadata ?? null),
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
