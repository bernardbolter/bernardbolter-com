import { requireStudio } from '@/lib/studio/requireStudio'
import {
  addArtworkSourcePhotoLink,
  removeArtworkSourcePhotoLink,
  replaceArtworkSourcePhotoLinks,
} from '@/lib/studio/sourcePhotoLinkWrite'
import type { SourcePhotoLinkRole } from '@/lib/sourcePhotos/links'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ROLES = new Set<SourcePhotoLinkRole>(['main', 'secondary', 'reference'])

function artworkIdFrom(id: string): number | null {
  const artworkId = Number(id)
  return Number.isFinite(artworkId) ? artworkId : null
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const artworkId = artworkIdFrom((await context.params).id)
  if (artworkId == null) return Response.json({ error: 'Not found' }, { status: 404 })

  const body = (await request.json().catch(() => null)) as {
    photoId?: unknown
    role?: unknown
    replaceMain?: unknown
  } | null
  const photoId = typeof body?.photoId === 'number' ? body.photoId : Number(body?.photoId)
  const role = body?.role
  if (!Number.isFinite(photoId) || typeof role !== 'string' || !ROLES.has(role as SourcePhotoLinkRole)) {
    return Response.json({ error: 'photoId and role (main, secondary, or reference) are required.' }, { status: 400 })
  }

  const result = await addArtworkSourcePhotoLink(
    payload,
    user,
    artworkId,
    photoId,
    role as SourcePhotoLinkRole,
    body?.replaceMain === true,
  )
  if (!result.ok) {
    return Response.json(
      {
        error: result.error,
        code: result.code,
        existingMainPhotoId: result.existingMainPhotoId,
      },
      { status: result.status },
    )
  }
  return Response.json(result)
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const artworkId = artworkIdFrom((await context.params).id)
  if (artworkId == null) return Response.json({ error: 'Not found' }, { status: 404 })
  const photoId = Number(new URL(request.url).searchParams.get('photoId'))
  if (!Number.isFinite(photoId)) return Response.json({ error: 'photoId is required.' }, { status: 400 })

  const result = await removeArtworkSourcePhotoLink(payload, user, artworkId, photoId)
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status })
  return Response.json(result)
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const artworkId = artworkIdFrom((await context.params).id)
  if (artworkId == null) return Response.json({ error: 'Not found' }, { status: 404 })
  const body = (await request.json().catch(() => null)) as {
    links?: Array<{ photo?: unknown; role?: unknown }>
  } | null
  if (!Array.isArray(body?.links)) {
    return Response.json({ error: 'links are required.' }, { status: 400 })
  }
  const links = body.links.flatMap((link) => {
    const photo = typeof link.photo === 'number' ? link.photo : Number(link.photo)
    const role = link.role
    if (!Number.isFinite(photo) || typeof role !== 'string' || !ROLES.has(role as SourcePhotoLinkRole)) {
      return []
    }
    return [{ photo, role: role as SourcePhotoLinkRole }]
  })
  if (links.length !== body.links.length) {
    return Response.json({ error: 'Each link needs a photo id and a role.' }, { status: 400 })
  }

  const result = await replaceArtworkSourcePhotoLinks(payload, user, artworkId, links)
  if (!result.ok) {
    return Response.json(
      { error: result.error, code: result.code, existingMainPhotoId: result.existingMainPhotoId },
      { status: result.status },
    )
  }
  return Response.json(result)
}
