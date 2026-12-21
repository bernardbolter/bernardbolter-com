import { requireStudio } from '@/lib/studio/requireStudio'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await context.params
  const collectionId = Number(id)
  if (!Number.isFinite(collectionId)) return Response.json({ error: 'Not found' }, { status: 404 })
  try {
    const body = (await request.json()) as { photos?: number[] }
    const updated = await payload.update({
      collection: 'photo-collections',
      id: collectionId,
      data: { photos: body.photos ?? [] },
      overrideAccess: false,
      user,
    })
    return Response.json({ id: updated.id })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save the collection.'
    return Response.json({ error: message }, { status: 400 })
  }
}
