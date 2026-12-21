import { requireStudio } from '@/lib/studio/requireStudio'
import {
  countInsideBoundary,
  getStudioNeighbourhood,
  saveStudioNeighbourhood,
  type NeighbourhoodWrite,
} from '@/lib/studio/neighbourhoods'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(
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
    const doc = await getStudioNeighbourhood(payload, user, neighbourhoodId)
    const counts = await countInsideBoundary(payload, doc.boundary)
    return Response.json({ neighbourhood: doc, counts })
  } catch {
    return Response.json({ error: 'Not found' }, { status: 404 })
  }
}

export async function PATCH(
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
    const body = (await request.json()) as NeighbourhoodWrite
    const doc = await saveStudioNeighbourhood(payload, user, neighbourhoodId, body)
    const counts = await countInsideBoundary(payload, doc.boundary)
    return Response.json({ neighbourhood: doc, counts })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save the neighbourhood.'
    return Response.json({ error: message }, { status: 400 })
  }
}
