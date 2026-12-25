import { requireStudio } from '@/lib/studio/requireStudio'
import { loadLiveProtocol } from '@/lib/artOfficial/protocol/protocolDocument'
import { fillProtocolVersion, normalizeProtocolText } from '@/lib/artOfficial/protocol/fillProtocolVersion'
import { checkProtocolDraft } from '@/lib/protocol/checkProtocolDraft'
import { readLiveBriefingSnapshot } from '@/lib/protocol/studioProtocolData'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const existing = await payload.find({
    collection: 'protocol-versions',
    where: { status: { equals: 'draft' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  if (existing.docs.length > 0) {
    return Response.json({ error: 'A draft already exists. Finish or publish it first.' }, { status: 409 })
  }

  const body = (await request.json().catch(() => ({}))) as {
    fromId?: number
    text?: string
    version?: string
  }

  const live = await loadLiveProtocol(payload)
  let template = normalizeProtocolText(live.template)
  if (typeof body.fromId === 'number') {
    const source = await payload.findByID({
      collection: 'protocol-versions',
      id: body.fromId,
      depth: 0,
      overrideAccess: true,
    })
    if (typeof source.text === 'string') template = normalizeProtocolText(source.text)
  } else if (typeof body.text === 'string' && body.text.trim()) {
    template = normalizeProtocolText(body.text)
  }

  const versions = await payload.find({
    collection: 'protocol-versions',
    limit: 200,
    depth: 0,
    overrideAccess: true,
  })
  const used = new Set(versions.docs.map((doc) => String(doc.version)))
  let version = typeof body.version === 'string' && body.version.trim() ? body.version.trim() : ''
  if (!version) {
    const [major, minor, patch] = live.version.split('.').map(Number)
    version = `${major}.${minor}.${(patch ?? 0) + 1}`
    while (used.has(version)) {
      const parts = version.split('.').map(Number)
      version = `${parts[0]}.${parts[1]}.${(parts[2] ?? 0) + 1}`
    }
  }

  try {
    const doc = await payload.create({
      collection: 'protocol-versions',
      user,
      overrideAccess: false,
      data: {
        version,
        text: template,
        status: 'draft',
        changeNote: '',
      },
    })
    return Response.json({ id: doc.id, version: doc.version, text: doc.text })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not start a draft.'
    return Response.json({ error: message }, { status: 400 })
  }
}

export async function PATCH(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json()) as { text?: string; version?: string }
  const existing = await payload.find({
    collection: 'protocol-versions',
    where: { status: { equals: 'draft' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const draft = existing.docs[0]
  if (!draft) return Response.json({ error: 'There is no draft.' }, { status: 404 })

  const text = normalizeProtocolText(typeof body.text === 'string' ? body.text : String(draft.text ?? ''))
  const version =
    typeof body.version === 'string' && body.version.trim() ? body.version.trim() : String(draft.version)

  const doc = await payload.update({
    collection: 'protocol-versions',
    id: draft.id,
    user,
    overrideAccess: false,
    data: { text, version },
  })

  const live = await loadLiveProtocol(payload)
  const briefing = await readLiveBriefingSnapshot()
  const filled = fillProtocolVersion(text, version)
  const estimated =
    briefing.chars > 0
      ? briefing.chars - (briefing.protocolText?.length ?? live.text.length) + filled.length
      : filled.length

  return Response.json({
    id: doc.id,
    version: doc.version,
    text: doc.text,
    checks: checkProtocolDraft({
      text: filled,
      liveText: live.text,
      briefingChars: estimated,
    }),
  })
}
