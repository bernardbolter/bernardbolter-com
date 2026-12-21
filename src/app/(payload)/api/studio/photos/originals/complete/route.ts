import fs from 'node:fs/promises'

import { requireStudio } from '@/lib/studio/requireStudio'
import {
  assembleChunkUpload,
  cleanupChunkUpload,
  readChunkUploadMeta,
} from '@/lib/studio/chunkedUpload'
import {
  getFieldNotesMediaRoot,
  resolveAbsolutePathUnderRoot,
} from '@/lib/studio/fieldNoteLocalStorage'
import { createOriginalFromBytes } from '@/lib/studio/sourcePhotos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  let uploadId: string | null = null
  let assembledPath: string | null = null

  try {
    const body = (await request.json()) as { uploadId?: string }
    uploadId = body.uploadId ?? null
    if (!uploadId) return Response.json({ error: 'Missing upload id.' }, { status: 400 })

    const meta = await readChunkUploadMeta(uploadId)
    if (meta.userId !== user.id) {
      return Response.json({ error: 'Upload session not found' }, { status: 404 })
    }

    const relative = `tmp-originals/${uploadId}-${meta.filename}`
    const assembled = await assembleChunkUpload({
      uploadId,
      userId: user.id,
      destinationRelativePath: relative,
    })
    assembledPath = resolveAbsolutePathUnderRoot(getFieldNotesMediaRoot(), relative)
    const bytes = await fs.readFile(assembledPath)
    await fs.unlink(assembledPath).catch(() => undefined)
    assembledPath = null

    const original = await createOriginalFromBytes(payload, user, {
      bytes,
      mimeType: assembled.mimeType || meta.mimeType,
      filename: assembled.filename,
    })
    await cleanupChunkUpload(uploadId)
    return Response.json({ originalId: original.id, filename: original.filename })
  } catch (error) {
    if (assembledPath) await fs.unlink(assembledPath).catch(() => undefined)
    if (uploadId) await cleanupChunkUpload(uploadId).catch(() => undefined)
    const message = error instanceof Error ? error.message : 'Could not store the original.'
    return Response.json({ error: message }, { status: 400 })
  }
}
