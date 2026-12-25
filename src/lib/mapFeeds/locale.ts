export type FeedLocale = 'en' | 'de'

export function parseFeedLocale(url: URL): FeedLocale {
  return url.searchParams.get('locale') === 'de' ? 'de' : 'en'
}

export function parseNear(value: string | null): { lat: number; lng: number } | null {
  if (!value) return null
  const [latRaw, lngRaw] = value.split(',')
  const lat = Number(latRaw)
  const lng = Number(lngRaw)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  return { lat, lng }
}
