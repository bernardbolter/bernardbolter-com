import { requireStudio } from '@/lib/studio/requireStudio'
import { setRevisitedSubjectAvailable } from '@/lib/studio/revisitedSubject'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const artworkId = Number((await context.params).id)
  if (!Number.isFinite(artworkId)) return Response.json({ error: 'Not found' }, { status: 404 })

  const body = (await request.json().catch(() => null)) as { revisitedSubjectAvailable?: unknown } | null
  if (typeof body?.revisitedSubjectAvailable !== 'boolean') {
    return Response.json({ error: 'revisitedSubjectAvailable must be true or false.' }, { status: 400 })
  }

  try {
    const result = await setRevisitedSubjectAvailable(payload, artworkId, body.revisitedSubjectAvailable)
    return Response.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not update the painting.'
    return Response.json({ error: message }, { status: 400 })
  }
}
