import { requireStudio } from '@/lib/studio/requireStudio'
import { rebuildLiveCorpus } from '@/lib/protocol/publishProtocol'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await rebuildLiveCorpus(payload)
  return Response.json(result, { status: result.ok ? 200 : 500 })
}
