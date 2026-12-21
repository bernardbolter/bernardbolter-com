import { requireStudio } from '@/lib/studio/requireStudio'
import { reassignPhotosForNeighbourhood } from '@/lib/studio/neighbourhoods'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await context.params
  const neighbourhoodId = Number(id)
  if (!Number.isFinite(neighbourhoodId)) {
    return Response.json({ error: 'Not found' }, { status: 404 })
  }
  try {
    const result = await reassignPhotosForNeighbourhood(payload, user, neighbourhoodId)
    return Response.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not re-assign photos.'
    return Response.json({ error: message }, { status: 400 })
  }
}
