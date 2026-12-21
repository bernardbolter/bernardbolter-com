import { requireStudio } from '@/lib/studio/requireStudio'
import {
  findNearDuplicatePhotos,
  getStudioSourcePhoto,
  originalDownloadPath,
  serializePhoto,
  updateStudioSourcePhoto,
  type PhotoWriteInput,
} from '@/lib/studio/sourcePhotos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await context.params
  const photoId = Number(id)
  if (!Number.isFinite(photoId)) return Response.json({ error: 'Not found' }, { status: 404 })

  try {
    const photo = await getStudioSourcePhoto(payload, user, photoId)
    const downloadPath = await originalDownloadPath(payload, photo.original)
    const duplicates = await findNearDuplicatePhotos(payload, photo)
    return Response.json({ photo: serializePhoto(photo), downloadPath, duplicates })
  } catch {
    return Response.json({ error: 'Not found' }, { status: 404 })
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await context.params
  const photoId = Number(id)
  if (!Number.isFinite(photoId)) return Response.json({ error: 'Not found' }, { status: 404 })

  try {
    const body = (await request.json()) as PhotoWriteInput
    const photo = await updateStudioSourcePhoto(payload, user, photoId, body)
    return Response.json({ photo: serializePhoto(photo) })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save the photo.'
    return Response.json({ error: message }, { status: 400 })
  }
}
