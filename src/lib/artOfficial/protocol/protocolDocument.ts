import { readFile } from 'node:fs/promises'

import type { Payload } from 'payload'

import { artOfficialProtocolPath } from '@/lib/artOfficial/contract/paths'
import {
  fillProtocolVersion,
  normalizeProtocolText,
  parseVersionFromProtocolText,
  protocolTitle,
} from '@/lib/artOfficial/protocol/fillProtocolVersion'

export type LiveProtocolDocument = {
  version: string
  title: string
  /** Filled markdown, ready to show. */
  text: string
  /** Stored markdown with `{version}` placeholders. */
  template: string
  source: 'database' | 'corpus-build'
}

async function loadFromDatabase(payload: Payload): Promise<LiveProtocolDocument | null> {
  const found = await payload.find({
    collection: 'protocol-versions',
    where: { status: { equals: 'live' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const doc = found?.docs?.[0]
  if (!doc || typeof doc.text !== 'string' || !doc.text.trim() || typeof doc.version !== 'string') {
    return null
  }
  const version = doc.version.trim()
  const template = doc.text
  return {
    version,
    title: protocolTitle(version),
    text: fillProtocolVersion(template, version),
    template,
    source: 'database',
  }
}

async function loadFromLastCorpusBuild(cwd?: string): Promise<LiveProtocolDocument> {
  const raw = await readFile(artOfficialProtocolPath(cwd), 'utf8')
  const text = normalizeProtocolText(raw)
  const version = parseVersionFromProtocolText(text)
  if (!text.trim() || !version) {
    throw new Error(
      'Live protocol unavailable: database unread and last corpus build has no protocol.',
    )
  }
  return {
    version,
    title: protocolTitle(version),
    text,
    template: text.split(version).join('{version}'),
    source: 'corpus-build',
  }
}

/**
 * Live protocol from the database. If the database cannot be read, the protocol
 * from the last corpus build. Never an older text from the code.
 */
export async function loadLiveProtocol(
  payload?: Payload | null,
  cwd?: string,
): Promise<LiveProtocolDocument> {
  if (payload) {
    try {
      const live = await loadFromDatabase(payload)
      if (live) return live
    } catch {
      // Database down or collection missing — last corpus build only.
    }
  }
  return loadFromLastCorpusBuild(cwd)
}

export async function listLiveProtocolVersions(payload: Payload): Promise<string[]> {
  try {
    const found = await payload.find({
      collection: 'protocol-versions',
      where: { status: { in: ['live', 'old'] } },
      limit: 200,
      depth: 0,
      overrideAccess: true,
    })
    return (found?.docs ?? [])
      .map((doc) => (typeof doc.version === 'string' ? doc.version : ''))
      .filter(Boolean)
  } catch {
    const fallback = await loadFromLastCorpusBuild().catch(() => null)
    return fallback ? [fallback.version] : []
  }
}
