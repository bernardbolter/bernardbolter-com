import { requireStudio } from '@/lib/studio/requireStudio'
import { studioIsSnapshot } from '@/lib/is/studioData'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const data = await studioIsSnapshot(payload, user as import('@/payload-types').User)
    return Response.json(data)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not load Is.'
    return Response.json({ error: message }, { status: 500 })
  }
}
