import { requireStudio } from '@/lib/studio/requireStudio'
import {
  createStudioSourcePhoto,
  listStudioSourcePhotos,
  serializePhoto,
  type PhotoListFilters,
  type PhotoWriteInput,
} from '@/lib/studio/sourcePhotos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const url = new URL(request.url)
  const filters: PhotoListFilters = {
    city: url.searchParams.get('city') ?? undefined,
    neighbourhood: url.searchParams.get('neighbourhood') ?? undefined,
    use: url.searchParams.get('use') ?? undefined,
    status: url.searchParams.get('status') ?? undefined,
    sourceType: url.searchParams.get('sourceType') ?? undefined,
    skyRoom: url.searchParams.get('skyRoom') ?? undefined,
    subject: url.searchParams.get('subject') ?? undefined,
    fitsA4: url.searchParams.get('fitsA4') ?? undefined,
    fitsA3: url.searchParams.get('fitsA3') ?? undefined,
    sharpEnough: url.searchParams.get('sharpEnough') ?? undefined,
    published: url.searchParams.get('published') ?? undefined,
    q: url.searchParams.get('q') ?? undefined,
  }
  const result = await listStudioSourcePhotos(payload, user, filters)
  return Response.json({
    docs: result.docs.map((doc) => serializePhoto(doc)),
    totalDocs: result.totalDocs,
  })
}

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = (await request.json()) as PhotoWriteInput
    if (!body.original) {
      return Response.json({ error: 'An original file is required.' }, { status: 400 })
    }
    const photo = await createStudioSourcePhoto(payload, user, body)
    return Response.json({ id: photo.id })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not create the photo.'
    return Response.json({ error: message }, { status: 400 })
  }
}
