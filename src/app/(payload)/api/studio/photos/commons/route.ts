import { requireStudio } from '@/lib/studio/requireStudio'
import { importCommonsPhoto } from '@/lib/studio/sourcePhotos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = (await request.json()) as { input?: string }
    if (!body.input?.trim()) {
      return Response.json({ error: 'Paste a Commons file-page URL or File: name.' }, { status: 400 })
    }
    const result = await importCommonsPhoto(payload, user, body.input)
    return Response.json({
      id: result.photo.id,
      useReason: result.useReason,
      licence: result.mapped.licence,
      use: result.mapped.use,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Commons import failed.'
    return Response.json({ error: message }, { status: 400 })
  }
}
