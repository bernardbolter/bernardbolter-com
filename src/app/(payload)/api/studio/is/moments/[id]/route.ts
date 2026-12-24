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
  for (const key of [
    'name',
    'slug',
    'note',
    'days',
    'timeRanges',
    'dateRanges',
    'dates',
    'holidays',
    'light',
    'places',
    'specialDay',
  ]) {
    if (key in body) data[key] = body[key]
  }
  try {
    const doc = await payload.update({
      collection: 'moments',
      id,
      locale,
      user,
      overrideAccess: false,
      data,
    })
    return Response.json({ id: doc.id })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save the moment.'
    return Response.json({ error: message }, { status: 400 })
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await context.params
  try {
    await payload.delete({
      collection: 'moments',
      id,
      user,
      overrideAccess: false,
    })
    return Response.json({ ok: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not delete the moment.'
    return Response.json({ error: message }, { status: 400 })
  }
}
