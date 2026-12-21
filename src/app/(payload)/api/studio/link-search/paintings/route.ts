import { requireStudio } from '@/lib/studio/requireStudio'
import { searchPaintingsForLink, suggestPaintingsForPhoto } from '@/lib/studio/linkSearch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const url = new URL(request.url)
  const q = url.searchParams.get('q')?.trim() ?? ''
  const photoId = Number(url.searchParams.get('photoId'))

  try {
    if (q.length >= 2) {
      const paintings = await searchPaintingsForLink(payload, user, q)
      return Response.json({ paintings })
    }
    if (Number.isFinite(photoId)) {
      const paintings = await suggestPaintingsForPhoto(payload, user, photoId)
      return Response.json({ paintings })
    }
    return Response.json({ paintings: [] })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Search failed.'
    return Response.json({ error: message }, { status: 400 })
  }
}
