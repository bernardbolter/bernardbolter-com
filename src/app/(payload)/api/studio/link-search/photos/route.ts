import { requireStudio } from '@/lib/studio/requireStudio'
import { searchPhotosForLink, suggestPhotosForPainting } from '@/lib/studio/linkSearch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const url = new URL(request.url)
  const q = url.searchParams.get('q')?.trim() ?? ''
  const artworkId = Number(url.searchParams.get('artworkId'))

  try {
    if (q.length >= 2) {
      const photos = await searchPhotosForLink(payload, user, q)
      return Response.json({ photos })
    }
    if (Number.isFinite(artworkId)) {
      const photos = await suggestPhotosForPainting(payload, user, artworkId)
      return Response.json({ photos })
    }
    return Response.json({ photos: [] })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Search failed.'
    return Response.json({ error: message }, { status: 400 })
  }
}
