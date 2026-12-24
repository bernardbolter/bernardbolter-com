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
  const body = (await request.json()) as { status?: 'open' | 'used' | 'dropped' }
  if (!body.status) return Response.json({ error: 'Give a status.' }, { status: 400 })
  const doc = await payload.update({
    collection: 'protocol-notes',
    id: Number(id),
    user,
    overrideAccess: false,
    data: { status: body.status },
  })
  return Response.json({ id: doc.id, status: doc.status })
}
