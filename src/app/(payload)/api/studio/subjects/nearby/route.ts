import { requireStudio } from '@/lib/studio/requireStudio'
import { searchWikidataNearby } from '@/lib/sourcePhotos/wikidata'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { ok } = await requireStudio(request)
  if (!ok) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const url = new URL(request.url)
  const lat = Number(url.searchParams.get('lat'))
  const lng = Number(url.searchParams.get('lng'))
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return Response.json({ error: 'lat and lng are required.' }, { status: 400 })
  }

  try {
    const hits = await searchWikidataNearby(lat, lng)
    return Response.json({ hits })
  } catch {
    return Response.json({ error: "Wikidata didn't answer, try again" }, { status: 502 })
  }
}
