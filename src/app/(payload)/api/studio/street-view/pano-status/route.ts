import { storedPanoLoads } from '@/lib/sourcePhotos/streetViewEmbed'
import { requireStudio } from '@/lib/studio/requireStudio'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { ok, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const pano = new URL(request.url).searchParams.get('pano')?.trim() ?? ''
  if (!pano) return Response.json({ available: null })
  const available = await storedPanoLoads(pano)
  return Response.json({ available })
}
