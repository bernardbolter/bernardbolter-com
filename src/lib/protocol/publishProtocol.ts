import { copyFile, mkdir, readFile, rename, rm } from 'node:fs/promises'
import path from 'node:path'

import type { Payload } from 'payload'

import { fillProtocolVersion, normalizeProtocolText, protocolTextsMatch } from '@/lib/artOfficial/protocol/fillProtocolVersion'
import { loadLiveProtocol } from '@/lib/artOfficial/protocol/protocolDocument'
import { pathsToAbsoluteUrls, purgeCloudflareCache } from '@/lib/cache/purgeCloudflare'
import { assembleCorpusArtifact } from '@/lib/corpus/artifact/assembleCorpusArtifact'
import { acquireCorpusBuildLock } from '@/lib/corpus/artifact/corpusBuildLock'
import { corpusArtifactDir } from '@/lib/corpus/artifact/paths'
import { uploadCorpusArtifactToR2 } from '@/lib/corpus/artifact/uploadCorpusArtifactR2'
import { BRIEFING_HARD_CHAR_LIMIT } from '@/lib/corpus/constants'
import { checkProtocolDraft, protocolChecksAllowPublish } from '@/lib/protocol/checkProtocolDraft'
import {
  corpusNextDir,
  writeProtocolPublishStatus,
} from '@/lib/protocol/publishStatus'

const ARTIFACT_FILES = [
  'corpus.json',
  'briefing.json',
  'build-report.json',
  'contract.json',
  'protocol.txt',
] as const

export type PublishProtocolInput = {
  payload: Payload
  version: string
  changeNote: string
  cwd?: string
  skipR2?: boolean
  skipCache?: boolean
  skipPublicReadback?: boolean
  publicOrigin?: string
  assemble?: typeof assembleCorpusArtifact
}

export type PublishProtocolResult = {
  ok: boolean
  message: string
}

async function setStatus(
  step: string,
  message: string,
  version: string,
  cwd?: string,
  state: 'running' | 'done' | 'failed' = 'running',
) {
  await writeProtocolPublishStatus({ state, step, message, version }, cwd)
}

function lastWorkComplete(briefing: { works?: Array<{ slug?: string; title?: string }> }): boolean {
  const works = briefing.works ?? []
  if (works.length === 0) return false
  const last = works[works.length - 1]
  return Boolean(last?.slug && last?.title)
}

async function verifyBesideBuild(args: {
  nextDir: string
  version: string
  filledText: string
  previousWorkCount: number | null
}): Promise<string | null> {
  const briefingRaw = await readFile(path.join(args.nextDir, 'briefing.json'), 'utf8')
  const protocolRaw = await readFile(path.join(args.nextDir, 'protocol.txt'), 'utf8')
  const briefing = JSON.parse(briefingRaw) as {
    'art-official:protocolVersion'?: string
    protocol?: string
    works?: Array<{ slug?: string; title?: string }>
  }
  if (briefing['art-official:protocolVersion'] !== args.version) {
    return `Beside briefing version is ${briefing['art-official:protocolVersion'] ?? 'missing'}, not ${args.version}.`
  }
  if (!protocolTextsMatch(briefing.protocol ?? '', args.filledText)) {
    return 'Beside briefing does not contain the full draft text.'
  }
  if (!protocolTextsMatch(protocolRaw, args.filledText)) {
    return 'Beside protocol file does not contain the full draft text.'
  }
  if (briefingRaw.length > BRIEFING_HARD_CHAR_LIMIT) {
    return `Beside briefing is ${briefingRaw.length} characters, over ${BRIEFING_HARD_CHAR_LIMIT}.`
  }
  const workCount = briefing.works?.length ?? 0
  if (args.previousWorkCount != null && workCount !== args.previousWorkCount) {
    return `Beside briefing has ${workCount} works; the live briefing has ${args.previousWorkCount}.`
  }
  if (!lastWorkComplete(briefing)) {
    return 'The last work in the beside briefing is not complete.'
  }
  return null
}

async function swapInNext(cwd: string, nextDir: string): Promise<void> {
  const liveDir = corpusArtifactDir(cwd)
  const backupDir = path.join(cwd, 'data', 'corpus-prev')
  await rm(backupDir, { recursive: true, force: true })
  await mkdir(backupDir, { recursive: true })
  for (const name of ARTIFACT_FILES) {
    try {
      await copyFile(path.join(liveDir, name), path.join(backupDir, name))
    } catch {
      // first build may lack a file
    }
  }
  for (const name of ARTIFACT_FILES) {
    await rename(path.join(nextDir, name), path.join(liveDir, name))
  }
}

async function restorePrev(cwd: string): Promise<void> {
  const liveDir = corpusArtifactDir(cwd)
  const backupDir = path.join(cwd, 'data', 'corpus-prev')
  for (const name of ARTIFACT_FILES) {
    try {
      await copyFile(path.join(backupDir, name), path.join(liveDir, name))
    } catch {
      // nothing to restore
    }
  }
}

async function readPublic(origin: string, version: string, filledText: string): Promise<string | null> {
  const protocolRes = await fetch(`${origin}/art-official/protocol`, { cache: 'no-store' })
  const protocolHtml = await protocolRes.text()
  if (!protocolRes.ok || !protocolHtml.includes(`v${version}`) || !protocolHtml.includes(filledText.slice(0, 80))) {
    return `Public protocol page did not show ${version}.`
  }
  const briefingRes = await fetch(`${origin}/api/corpus/briefing`, { cache: 'no-store' })
  if (!briefingRes.ok) return 'Public briefing could not be read.'
  const briefing = (await briefingRes.json()) as {
    'art-official:protocolVersion'?: string
    protocol?: string
  }
  if (briefing['art-official:protocolVersion'] !== version) {
    return `Public briefing still says ${briefing['art-official:protocolVersion'] ?? 'missing'}.`
  }
  if (!protocolTextsMatch(briefing.protocol ?? '', filledText)) {
    return 'Public briefing does not contain the full new text.'
  }
  return null
}

export async function publishProtocol(input: PublishProtocolInput): Promise<PublishProtocolResult> {
  const cwd = input.cwd ?? process.cwd()
  const version = input.version.trim()
  const changeNote = input.changeNote.trim()
  if (!version) return { ok: false, message: 'Give the new version number.' }
  if (!changeNote) return { ok: false, message: 'Write the change note.' }

  let lock
  try {
    lock = await acquireCorpusBuildLock(`protocol-publish ${version}`, cwd)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'A corpus build is already running.'
    return { ok: false, message }
  }

  const nextDir = corpusNextDir(cwd)
  try {
    await setStatus('checks', 'Running the checks again.', version, cwd)

    const draftFound = await input.payload.find({
      collection: 'protocol-versions',
      where: { status: { equals: 'draft' } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const draft = draftFound.docs[0]
    if (!draft || typeof draft.text !== 'string') {
      await setStatus('failed', 'There is no draft to publish.', version, cwd, 'failed')
      return { ok: false, message: 'There is no draft to publish.' }
    }

    const live = await loadLiveProtocol(input.payload, cwd)
    const draftText = normalizeProtocolText(draft.text)
    if (draftText !== draft.text) {
      await input.payload.update({
        collection: 'protocol-versions',
        id: draft.id,
        data: { text: draftText },
        overrideAccess: true,
      })
    }
    const filled = fillProtocolVersion(draftText, version)
    let previousWorkCount: number | null = null
    let previousBriefingChars = 0
    try {
      const currentBriefing = await readFile(path.join(corpusArtifactDir(cwd), 'briefing.json'), 'utf8')
      previousBriefingChars = currentBriefing.length
      const parsed = JSON.parse(currentBriefing) as { works?: unknown[]; protocol?: string }
      previousWorkCount = Array.isArray(parsed.works) ? parsed.works.length : null
      previousBriefingChars = currentBriefing.length
    } catch {
      previousWorkCount = null
    }

    const estimated =
      previousBriefingChars > 0
        ? previousBriefingChars - live.text.length + filled.length
        : filled.length
    const checks = checkProtocolDraft({
      text: filled,
      liveText: live.text,
      briefingChars: estimated,
    })
    if (!protocolChecksAllowPublish(checks)) {
      const message = checks.stops.map((issue) => `Line ${issue.line}: ${issue.reason}`).join(' ')
      await setStatus('failed', message, version, cwd, 'failed')
      return { ok: false, message }
    }

    await setStatus('building', 'Building the new briefing and corpus beside the current ones.', version, cwd)
    await rm(nextDir, { recursive: true, force: true })
    await mkdir(nextDir, { recursive: true })
    const assemble = input.assemble ?? assembleCorpusArtifact
    await assemble(input.payload, {
      cwd,
      outputDir: nextDir,
      protocol: { version, text: filled },
    })

    await setStatus('verifying', 'Checking the new files.', version, cwd)
    const verifyError = await verifyBesideBuild({
      nextDir,
      version,
      filledText: filled,
      previousWorkCount,
    })
    if (verifyError) {
      await setStatus('failed', verifyError, version, cwd, 'failed')
      return { ok: false, message: verifyError }
    }

    const liveFound = await input.payload.find({
      collection: 'protocol-versions',
      where: { status: { equals: 'live' } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const currentLive = liveFound.docs[0]

    await setStatus('swapping', 'Making the draft live and putting the new files in place.', version, cwd)
    if (currentLive) {
      await input.payload.update({
        collection: 'protocol-versions',
        id: currentLive.id,
        data: { status: 'old' },
        overrideAccess: true,
        context: { protocolPublish: true },
      })
    }
    await input.payload.update({
      collection: 'protocol-versions',
      id: draft.id,
      data: {
        status: 'live',
        version,
        changeNote,
        publishedAt: new Date().toISOString(),
      },
      overrideAccess: true,
      context: { protocolPublish: true },
    })

    try {
      await swapInNext(cwd, nextDir)
    } catch (error) {
      if (currentLive) {
        await input.payload.update({
          collection: 'protocol-versions',
          id: currentLive.id,
          data: { status: 'live' },
          overrideAccess: true,
          context: { protocolPublish: true },
        })
      }
      await input.payload.update({
        collection: 'protocol-versions',
        id: draft.id,
        data: { status: 'draft' },
        overrideAccess: true,
        context: { protocolPublish: true },
      })
      const message = error instanceof Error ? error.message : 'Could not put the new files in place.'
      await setStatus('failed', message, version, cwd, 'failed')
      return { ok: false, message }
    }

    if (!input.skipR2) {
      await setStatus('uploading', 'Uploading the new files.', version, cwd)
      const upload = await uploadCorpusArtifactToR2(cwd)
      if (!upload.ok) {
        await restorePrev(cwd)
        if (currentLive) {
          await input.payload.update({
            collection: 'protocol-versions',
            id: currentLive.id,
            data: { status: 'live' },
            overrideAccess: true,
            context: { protocolPublish: true },
          })
        }
        await input.payload.update({
          collection: 'protocol-versions',
          id: draft.id,
          data: { status: 'draft' },
          overrideAccess: true,
          context: { protocolPublish: true },
        })
        const message = `R2 upload failed: ${upload.error ?? 'unknown'}`
        await setStatus('failed', message, version, cwd, 'failed')
        return { ok: false, message }
      }
    }

    if (!input.skipCache) {
      await setStatus('cache', 'Clearing the cache for the protocol page and the briefing.', version, cwd)
      await purgeCloudflareCache(
        pathsToAbsoluteUrls(['/art-official/protocol', '/api/corpus/briefing', '/api/corpus/index']),
      )
    }

    if (!input.skipPublicReadback) {
      await setStatus('reading-back', 'Reading the public protocol page and briefing.', version, cwd)
      const origin = (input.publicOrigin ?? process.env.NEXT_PUBLIC_SITE_URL ?? 'https://bernardbolter.com').replace(
        /\/$/,
        '',
      )
      const readError = await readPublic(origin, version, filled)
      if (readError) {
        await restorePrev(cwd)
        if (currentLive) {
          await input.payload.update({
            collection: 'protocol-versions',
            id: currentLive.id,
            data: { status: 'live' },
            overrideAccess: true,
            context: { protocolPublish: true },
          })
        }
        await input.payload.update({
          collection: 'protocol-versions',
          id: draft.id,
          data: { status: 'draft' },
          overrideAccess: true,
          context: { protocolPublish: true },
        })
        await setStatus('failed', readError, version, cwd, 'failed')
        return { ok: false, message: readError }
      }
    }

    const message = `${version} is live everywhere`
    await setStatus('done', message, version, cwd, 'done')
    return { ok: true, message }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Publish failed.'
    await setStatus('failed', `${message} The old version stays live. The draft is kept.`, version, cwd, 'failed')
    return { ok: false, message }
  } finally {
    await lock.release()
    await rm(nextDir, { recursive: true, force: true }).catch(() => undefined)
  }
}

export async function rebuildLiveCorpus(payload: Payload, cwd?: string): Promise<PublishProtocolResult> {
  const lock = await acquireCorpusBuildLock('protocol-rebuild', cwd)
  try {
    await assembleCorpusArtifact(payload, { cwd })
    await uploadCorpusArtifactToR2(cwd)
    await purgeCloudflareCache(
      pathsToAbsoluteUrls(['/art-official/protocol', '/api/corpus/briefing', '/api/corpus/index']),
    )
    return { ok: true, message: 'Rebuilt the briefing and corpus from the live protocol.' }
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Rebuild failed.',
    }
  } finally {
    await lock.release()
  }
}
