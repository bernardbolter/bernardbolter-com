export const WIKIDATA_USER_AGENT =
  'BernardBolterStudio/1.0 (https://bernardbolter.com; source-photo archive; subject search)'

export type WikidataSearchHit = {
  id: string
  label: string
  description: string | null
}

export type WikidataEntity = {
  id: string
  label: string
  lat: number | null
  lng: number | null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

export async function searchWikidataEntities(query: string, language = 'en'): Promise<WikidataSearchHit[]> {
  const url = new URL('https://www.wikidata.org/w/api.php')
  url.searchParams.set('action', 'wbsearchentities')
  url.searchParams.set('search', query)
  url.searchParams.set('language', language)
  url.searchParams.set('uselang', language)
  url.searchParams.set('type', 'item')
  url.searchParams.set('limit', '8')
  url.searchParams.set('format', 'json')
  url.searchParams.set('origin', '*')

  const response = await fetch(url, {
    headers: { 'User-Agent': WIKIDATA_USER_AGENT, Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(`Wikidata search failed (${response.status}).`)
  }
  const json = (await response.json()) as { search?: unknown }
  const rows = Array.isArray(json.search) ? json.search : []
  return rows
    .map((row) => {
      const record = asRecord(row)
      if (!record || typeof record.id !== 'string') return null
      return {
        id: record.id,
        label: typeof record.label === 'string' ? record.label : record.id,
        description: typeof record.description === 'string' ? record.description : null,
      }
    })
    .filter((row): row is WikidataSearchHit => row != null)
}

export async function fetchWikidataEntity(id: string, language = 'en'): Promise<WikidataEntity> {
  const qid = id.trim().toUpperCase()
  if (!/^Q\d+$/.test(qid)) throw new Error('Wikidata id must look like Q82425.')

  const url = new URL('https://www.wikidata.org/w/api.php')
  url.searchParams.set('action', 'wbgetentities')
  url.searchParams.set('ids', qid)
  url.searchParams.set('props', 'labels|claims')
  url.searchParams.set('languages', `${language}|en`)
  url.searchParams.set('format', 'json')
  url.searchParams.set('origin', '*')

  const response = await fetch(url, {
    headers: { 'User-Agent': WIKIDATA_USER_AGENT, Accept: 'application/json' },
  })
  if (!response.ok) throw new Error(`Wikidata entity fetch failed (${response.status}).`)
  const json = (await response.json()) as { entities?: Record<string, unknown> }
  const entity = asRecord(json.entities?.[qid])
  if (!entity) throw new Error(`Wikidata entity ${qid} was not found.`)

  const labels = asRecord(entity.labels)
  const labelRecord = asRecord(labels?.[language]) ?? asRecord(labels?.en)
  const label = typeof labelRecord?.value === 'string' ? labelRecord.value : qid

  let lat: number | null = null
  let lng: number | null = null
  const claims = asRecord(entity.claims)
  const p625 = Array.isArray(claims?.P625) ? claims.P625 : []
  const first = asRecord(p625[0])
  const mainsnak = asRecord(first?.mainsnak)
  const datavalue = asRecord(mainsnak?.datavalue)
  const value = asRecord(datavalue?.value)
  if (typeof value?.latitude === 'number' && typeof value?.longitude === 'number') {
    lat = value.latitude
    lng = value.longitude
  }

  return { id: qid, label, lat, lng }
}
