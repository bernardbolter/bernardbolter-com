import { requireStudio } from '@/lib/studio/requireStudio'
import { fetchWikidataEntity, searchWikidataEntities } from '@/lib/sourcePhotos/wikidata'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { ok } = await requireStudio()
  if (!ok) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const q = new URL(request.url).searchParams.get('q')?.trim()
  if (!q) return Response.json({ hits: [] })
  try {
    const hits = await searchWikidataEntities(q)
    return Response.json({ hits })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Wikidata search failed.'
    return Response.json({ error: message }, { status: 400 })
  }
}

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio()
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = (await request.json()) as { wikidataId?: string }
    if (!body.wikidataId) return Response.json({ error: 'wikidataId is required.' }, { status: 400 })
    const existing = await payload.find({
      collection: 'subjects',
      where: { wikidataId: { equals: body.wikidataId.toUpperCase() } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (existing.docs[0]) return Response.json({ subject: existing.docs[0] })
    const entity = await fetchWikidataEntity(body.wikidataId)
    const subject = await payload.create({
      collection: 'subjects',
      data: {
        label: entity.label,
        wikidataId: entity.id,
        lat: entity.lat,
        lng: entity.lng,
        type: 'other',
      },
      locale: 'en',
      overrideAccess: false,
      user,
    })
    return Response.json({ subject })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not create the subject.'
    return Response.json({ error: message }, { status: 400 })
  }
}
