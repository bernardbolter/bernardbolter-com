import { requireStudio } from '@/lib/studio/requireStudio'
import {
  listStudioNeighbourhoods,
  saveStudioNeighbourhood,
  type NeighbourhoodWrite,
} from '@/lib/studio/neighbourhoods'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await listStudioNeighbourhoods(payload, user)
  return Response.json({ docs: result.docs })
}

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = (await request.json()) as NeighbourhoodWrite
    const doc = await saveStudioNeighbourhood(payload, user, null, body)
    return Response.json({ id: doc.id })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not create the neighbourhood.'
    return Response.json({ error: message }, { status: 400 })
  }
}
