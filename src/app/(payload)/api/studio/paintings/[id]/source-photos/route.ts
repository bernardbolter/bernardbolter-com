import { requireStudio } from '@/lib/studio/requireStudio'
import { colorfulFactColumnExists } from '@/lib/studio/colorfulFactColumn'
import { loadArtworkForStudioEdit } from '@/lib/studio/artworkEdit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Body = {
  sourcePhotoLinks?: Array<{ photo: number; role: 'main' | 'secondary' | 'reference' }>
  keyHistoricalDates?: Array<{ year: number; event: string; wikiLink?: string }>
  colorfulFact?: string
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await context.params
  const artworkId = Number(id)
  if (!Number.isFinite(artworkId)) return Response.json({ error: 'Not found' }, { status: 404 })

  try {
    const body = (await request.json()) as Body
    const artwork = await loadArtworkForStudioEdit(payload, user, artworkId)
    const ach = { ...((artwork.ach as Record<string, unknown> | undefined) ?? {}) }
    const location = {
      ...(((ach.location as Record<string, unknown> | undefined) ?? {}) as Record<string, unknown>),
    }

    if (body.sourcePhotoLinks) ach.sourcePhotoLinks = body.sourcePhotoLinks
    if (body.keyHistoricalDates) location.keyHistoricalDates = body.keyHistoricalDates

    const hasColumn = await colorfulFactColumnExists(payload)
    if (body.colorfulFact !== undefined) {
      if (!hasColumn) {
        return Response.json(
          { error: 'colorfulFact waits until the SQL script has been run.' },
          { status: 409 },
        )
      }
      location.colorfulFact = body.colorfulFact
    } else if (!hasColumn) {
      delete location.colorfulFact
    }

    ach.location = location

    const updated = await payload.update({
      collection: 'artworks',
      id: artworkId,
      data: { ach },
      locale: 'en',
      overrideAccess: false,
      user,
    })
    return Response.json({ id: updated.id })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save source photos.'
    return Response.json({ error: message }, { status: 400 })
  }
}
