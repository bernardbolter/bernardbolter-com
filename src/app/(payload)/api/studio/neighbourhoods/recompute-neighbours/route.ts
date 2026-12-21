import { requireStudio } from '@/lib/studio/requireStudio'
import { recomputeNeighboursForCity } from '@/lib/studio/neighbourhoodsBulk'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = (await request.json()) as { city?: string | number }
    if (body.city == null || body.city === '') return Response.json({ error: 'city is required.' }, { status: 400 })
    const result = await recomputeNeighboursForCity(payload, user, body.city)
    return Response.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not recompute neighbours.'
    return Response.json({ error: message }, { status: 400 })
  }
}
