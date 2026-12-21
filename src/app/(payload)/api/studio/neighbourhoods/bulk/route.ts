import { requireStudio } from '@/lib/studio/requireStudio'
import { applyNeighbourhoodBulk, previewNeighbourhoodBulk } from '@/lib/studio/neighbourhoodsBulk'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = (await request.json()) as {
      geojson?: unknown
      nameProperty?: string
      level?: string
      city?: string
      parent?: number | null
      previewOnly?: boolean
    }
    if (!body.geojson || !body.nameProperty) {
      return Response.json({ error: 'geojson and nameProperty are required.' }, { status: 400 })
    }
    if (body.previewOnly) {
      const existing = await payload.find({
        collection: 'neighbourhoods',
        limit: 1000,
        pagination: false,
        depth: 0,
        overrideAccess: true,
      })
      const preview = previewNeighbourhoodBulk({
        geojson: body.geojson,
        nameProperty: body.nameProperty,
        existing: existing.docs.map((doc) => ({ id: doc.id, slug: doc.slug })),
      })
      return Response.json({ preview })
    }
    if (!body.level || !body.city) {
      return Response.json({ error: 'level and city are required to apply.' }, { status: 400 })
    }
    const result = await applyNeighbourhoodBulk(payload, user, {
      geojson: body.geojson,
      nameProperty: body.nameProperty,
      level: body.level,
      city: body.city,
      parent: body.parent,
    })
    return Response.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Bulk import failed.'
    return Response.json({ error: message }, { status: 400 })
  }
}
