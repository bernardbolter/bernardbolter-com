import { requireStudio } from '@/lib/studio/requireStudio'
import { loadPaintingForIs } from '@/lib/is/loadContext'
import { previewIs } from '@/lib/is/studioData'
import { instantFromLocal } from '@/lib/is/zonedInstant'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json()) as {
    slug?: string
    instant?: string
    date?: string
    time?: string
    locale?: string
    seed?: string
    notId?: string
  }
  if (!body.slug) return Response.json({ error: 'Pick a painting.' }, { status: 400 })
  let instant = body.instant ? new Date(body.instant) : new Date()
  if (body.date && body.time) {
    const loaded = await loadPaintingForIs(payload, body.slug, { publishedOnly: false })
    if (!loaded) return Response.json({ error: 'Painting not found.' }, { status: 404 })
    instant = instantFromLocal(body.date, body.time, loaded.painting.timeZone)
  }
  if (Number.isNaN(instant.getTime())) {
    return Response.json({ error: 'Invalid date.' }, { status: 400 })
  }
  const preview = await previewIs({
    payload,
    slug: body.slug,
    instant,
    locale: body.locale === 'de' ? 'de' : 'en',
    seed: body.seed ?? String(Date.now()),
    notId: body.notId ?? null,
  })
  if (!preview) return Response.json({ error: 'Painting not found.' }, { status: 404 })
  return Response.json(preview)
}
