import { requireStudio } from '@/lib/studio/requireStudio'
import { slugifyMoment } from '@/lib/is/studioData'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json()) as Record<string, unknown>
  const name = String(body.name ?? '').trim()
  if (!name) return Response.json({ error: 'Name the moment.' }, { status: 400 })
  const doc = await payload.create({
    collection: 'moments',
    locale: body.locale === 'de' ? 'de' : 'en',
    user,
    overrideAccess: false,
    data: {
      name,
      slug: String(body.slug ?? slugifyMoment(name)),
      note: typeof body.note === 'string' ? body.note : '',
      days: Array.isArray(body.days) ? body.days : [],
      timeRanges: Array.isArray(body.timeRanges) ? body.timeRanges : [],
      dateRanges: Array.isArray(body.dateRanges) ? body.dateRanges : [],
      dates: Array.isArray(body.dates) ? body.dates : [],
      holidays: Array.isArray(body.holidays) ? body.holidays : [],
      light: (body.light as 'any' | 'light' | 'dark') ?? 'any',
      places: Array.isArray(body.places) ? body.places : [],
      specialDay: body.specialDay === true,
    },
  })
  return Response.json({ id: doc.id })
}
