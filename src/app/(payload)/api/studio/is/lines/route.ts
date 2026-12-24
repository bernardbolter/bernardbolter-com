import { requireStudio } from '@/lib/studio/requireStudio'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type LineWrite = {
  text?: string
  locale?: 'en' | 'de'
  places?: number[]
  artworks?: number[]
  moments?: number[]
  onlyDays?: string[]
  light?: string
  howOften?: string
  active?: boolean
  lines?: string[]
}

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json()) as LineWrite
  const texts = (body.lines && body.lines.length > 0 ? body.lines : [body.text ?? ''])
    .map((text) => text.trim())
    .filter(Boolean)
  if (texts.length === 0) return Response.json({ error: 'Write a sentence.' }, { status: 400 })

  const ids: number[] = []
  for (const text of texts) {
    const doc = await payload.create({
      collection: 'now-lines',
      locale: body.locale === 'de' ? 'de' : 'en',
      user,
      overrideAccess: false,
      data: {
        text,
        places: body.places ?? [],
        artworks: body.artworks ?? [],
        moments: body.moments ?? [],
        onlyDays: (body.onlyDays ?? []) as Array<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'>,
        light: (body.light as 'any' | 'light' | 'dark') ?? 'any',
        howOften: (body.howOften as 'often' | 'normal' | 'rare') ?? 'normal',
        active: body.active !== false,
      },
    })
    ids.push(doc.id)
  }
  return Response.json({ ids })
}
