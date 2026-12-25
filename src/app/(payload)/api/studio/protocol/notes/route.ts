import { requireStudio } from '@/lib/studio/requireStudio'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json()) as { note?: string; artwork?: number | null }
  const note = String(body.note ?? '').trim()
  if (!note) return Response.json({ error: 'Write the note.' }, { status: 400 })
  const doc = await payload.create({
    collection: 'protocol-notes',
    user,
    overrideAccess: false,
    data: {
      note,
      date: new Date().toISOString(),
      status: 'open',
      artwork: typeof body.artwork === 'number' ? body.artwork : undefined,
    },
  })
  return Response.json({ id: doc.id })
}
