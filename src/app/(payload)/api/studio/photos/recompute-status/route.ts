import { requireStudio } from '@/lib/studio/requireStudio'
import { recomputeSourcePhotoStatus } from '@/lib/sourcePhotos/recomputeStatus'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const photos = await payload.find({
    collection: 'source-photos',
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  for (const photo of photos.docs) {
    await recomputeSourcePhotoStatus(payload, photo.id)
  }
  return Response.redirect(new URL('/studio/photos', process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'))
}
