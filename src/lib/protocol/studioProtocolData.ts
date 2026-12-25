import { readFile } from 'node:fs/promises'

import type { Payload } from 'payload'

import { fillProtocolVersion, protocolTextsMatch, suggestNextProtocolVersions } from '@/lib/artOfficial/protocol/fillProtocolVersion'
import { loadLiveProtocol } from '@/lib/artOfficial/protocol/protocolDocument'
import { corpusBriefingPath } from '@/lib/corpus/artifact/paths'
import { checkProtocolDraft } from '@/lib/protocol/checkProtocolDraft'
import { readProtocolPublishStatus } from '@/lib/protocol/publishStatus'

export async function readLiveBriefingSnapshot(): Promise<{
  protocolVersion: string | null
  protocolText: string | null
  chars: number
  workCount: number
  raw: string | null
}> {
  try {
    const raw = await readFile(corpusBriefingPath(), 'utf8')
    const parsed = JSON.parse(raw) as {
      'art-official:protocolVersion'?: string
      protocol?: string
      works?: unknown[]
    }
    return {
      protocolVersion: parsed['art-official:protocolVersion'] ?? null,
      protocolText: parsed.protocol ?? null,
      chars: raw.length,
      workCount: Array.isArray(parsed.works) ? parsed.works.length : 0,
      raw,
    }
  } catch {
    return {
      protocolVersion: null,
      protocolText: null,
      chars: 0,
      workCount: 0,
      raw: null,
    }
  }
}

export async function studioProtocolSnapshot(payload: Payload) {
  const live = await loadLiveProtocol(payload)
  const briefing = await readLiveBriefingSnapshot()
  const mismatch =
    briefing.protocolVersion !== live.version ||
    !protocolTextsMatch(briefing.protocolText ?? '', live.text)

  const draftFound = await payload.find({
    collection: 'protocol-versions',
    where: { status: { equals: 'draft' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const draft = draftFound.docs[0] ?? null

  const versions = await payload.find({
    collection: 'protocol-versions',
    sort: '-publishedAt',
    limit: 100,
    depth: 0,
    overrideAccess: true,
  })

  const notes = await payload.find({
    collection: 'protocol-notes',
    sort: '-date',
    limit: 100,
    depth: 1,
    overrideAccess: true,
  })

  const draftText = draft && typeof draft.text === 'string' ? draft.text : ''
  const filledDraft = draftText
    ? fillProtocolVersion(draftText, typeof draft?.version === 'string' ? draft.version : live.version)
    : ''
  const estimatedBriefing =
    briefing.chars > 0 && filledDraft
      ? briefing.chars - (briefing.protocolText?.length ?? live.text.length) + filledDraft.length
      : briefing.chars

  return {
    live: {
      id: versions.docs.find((doc) => doc.status === 'live')?.id ?? null,
      version: live.version,
      text: live.text,
      template: live.template,
      source: live.source,
      publishedAt:
        versions.docs.find((doc) => doc.status === 'live' && typeof doc.publishedAt === 'string')
          ?.publishedAt ?? null,
    },
    briefing: {
      protocolVersion: briefing.protocolVersion,
      protocolText: briefing.protocolText,
      chars: briefing.chars,
      workCount: briefing.workCount,
    },
    mismatch,
    draft: draft
      ? {
          id: draft.id,
          version: draft.version,
          text: draft.text,
          changeNote: draft.changeNote ?? '',
        }
      : null,
    versions: versions.docs.map((doc) => ({
      id: doc.id,
      version: doc.version,
      status: doc.status,
      changeNote: doc.changeNote ?? '',
      publishedAt: doc.publishedAt ?? null,
      text: typeof doc.text === 'string' ? fillProtocolVersion(doc.text, String(doc.version)) : '',
    })),
    notes: notes.docs.map((doc) => ({
      id: doc.id,
      note: doc.note,
      date: doc.date,
      status: doc.status,
      artwork:
        doc.artwork && typeof doc.artwork === 'object'
          ? { id: doc.artwork.id, slug: doc.artwork.slug, title: doc.artwork.title }
          : null,
    })),
    checks: checkProtocolDraft({
      text: filledDraft || live.text,
      liveText: live.text,
      briefingChars: estimatedBriefing,
    }),
    nextVersions: suggestNextProtocolVersions(live.version),
    publish: await readProtocolPublishStatus(),
  }
}
