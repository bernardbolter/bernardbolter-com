import { requireStudio } from '@/lib/studio/requireStudio'
import { enqueuePublishProtocol } from '@/lib/queue/enqueue'
import { readProtocolPublishStatus, writeProtocolPublishStatus } from '@/lib/protocol/publishStatus'
import { checkProtocolDraft, protocolChecksAllowPublish } from '@/lib/protocol/checkProtocolDraft'
import { fillProtocolVersion } from '@/lib/artOfficial/protocol/fillProtocolVersion'
import { loadLiveProtocol } from '@/lib/artOfficial/protocol/protocolDocument'
import { readLiveBriefingSnapshot } from '@/lib/protocol/studioProtocolData'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { ok, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  return Response.json(await readProtocolPublishStatus())
}

export async function POST(request: Request) {
  const { ok, payload, user } = await requireStudio(request)
  if (!ok || !user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const current = await readProtocolPublishStatus()
  if (current.state === 'queued' || current.state === 'running') {
    return Response.json({ error: 'A publish is already running.' }, { status: 409 })
  }

  const body = (await request.json()) as { version?: string; changeNote?: string }
  const version = String(body.version ?? '').trim()
  const changeNote = String(body.changeNote ?? '').trim()
  if (!version) return Response.json({ error: 'Give the new version number.' }, { status: 400 })
  if (!changeNote) return Response.json({ error: 'Write the change note.' }, { status: 400 })

  const draftFound = await payload.find({
    collection: 'protocol-versions',
    where: { status: { equals: 'draft' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const draft = draftFound.docs[0]
  if (!draft || typeof draft.text !== 'string') {
    return Response.json({ error: 'There is no draft to publish.' }, { status: 400 })
  }

  const live = await loadLiveProtocol(payload)
  const briefing = await readLiveBriefingSnapshot()
  const filled = fillProtocolVersion(draft.text, version)
  const estimated =
    briefing.chars > 0
      ? briefing.chars - (briefing.protocolText?.length ?? live.text.length) + filled.length
      : filled.length
  const checks = checkProtocolDraft({
    text: filled,
    liveText: live.text,
    briefingChars: estimated,
  })
  if (!protocolChecksAllowPublish(checks)) {
    return Response.json(
      {
        error: checks.stops.map((issue) => `Line ${issue.line}: ${issue.reason}`).join(' '),
        checks,
      },
      { status: 400 },
    )
  }

  await writeProtocolPublishStatus({
    state: 'queued',
    step: 'queued',
    version,
    message: 'Publish queued.',
  })

  try {
    const jobId = await enqueuePublishProtocol({ version, changeNote })
    if (!jobId) {
      await writeProtocolPublishStatus({
        state: 'failed',
        step: 'queued',
        version,
        message: 'Could not queue the publish job.',
      })
      return Response.json({ error: 'Could not queue the publish job.' }, { status: 500 })
    }
    return Response.json({ ok: true, jobId })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not queue the publish job.'
    await writeProtocolPublishStatus({
      state: 'failed',
      step: 'queued',
      version,
      message,
    })
    return Response.json({ error: message }, { status: 500 })
  }
}
