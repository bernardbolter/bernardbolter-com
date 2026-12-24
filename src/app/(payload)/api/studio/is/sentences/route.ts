import { requireStudio } from '@/lib/studio/requireStudio'
import { unknownBlanks, type IsSentenceKey } from '@/lib/is/sentences'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const KEYS: IsSentenceKey[] = [
  'openingLight',
  'openingDark',
  'yearsSince',
  'yearsSinceExact',
  'statusAvailable',
  'statusSold',
  'statusSoldAgain',
]

export async function PATCH(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json()) as Record<string, unknown>
  const locale = body.locale === 'de' ? 'de' : 'en'
  const data: Record<string, string> = {}
  for (const key of KEYS) {
    if (typeof body[key] !== 'string') continue
    const unknown = unknownBlanks(key, body[key] as string)
    if (unknown.length > 0) {
      return Response.json(
        { error: `Unknown blank${unknown.length > 1 ? 's' : ''}: ${unknown.map((item) => `{${item}}`).join(', ')}` },
        { status: 400 },
      )
    }
    data[key] = body[key] as string
  }
  await payload.updateGlobal({
    slug: 'is-sentences',
    locale,
    user,
    overrideAccess: false,
    data,
  })
  return Response.json({ ok: true })
}
