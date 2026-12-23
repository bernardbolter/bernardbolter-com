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
  const body = (await request.json()) as Record<string, unknown>
  const locale = body.locale === 'de' ? 'de' : 'en'
  const data: Record<string, unknown> = {}
  for (const key of ['text', 'places', 'artworks', 'moments', 'onlyDays', 'light', 'howOften', 'active']) {
    if (key in body) data[key] = body[key]
  }
  const doc = await payload.update({
    collection: 'now-lines',
    id,
    locale,
    user,
    overrideAccess: false,
    data,
  })
  return Response.json({ id: doc.id })
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await context.params
  await payload.delete({
    collection: 'now-lines',
    id,
    user,
    overrideAccess: false,
  })
  return Response.json({ ok: true })
}
