import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { mkdtemp } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { ProtocolNotes } from '@/collections/ProtocolNotes'
import { ProtocolVersions } from '@/collections/ProtocolVersions'
import {
  fillProtocolVersion,
  normalizeProtocolText,
  protocolTextsMatch,
  templateFromFilledProtocol,
} from '@/lib/artOfficial/protocol/fillProtocolVersion'
import { loadLiveProtocol } from '@/lib/artOfficial/protocol/protocolDocument'
import { acquireCorpusBuildLock } from '@/lib/corpus/artifact/corpusBuildLock'
import { writeProtocolPublishStatus } from '@/lib/protocol/publishStatus'
import { protocolVersionImportNote } from '@/lib/artOfficial/contract/validateEnvelopeDryRun'
import { checkProtocolDraft, protocolChecksAllowPublish } from '@/lib/protocol/checkProtocolDraft'

const FILLED_1_2_0 = readFileSync(
  path.join(process.cwd(), 'tests/fixtures/protocol-1.2.0-filled.txt'),
  'utf8',
)

describe('studio protocol tab', () => {
  it('keeps the 1.2.0 text the same before and after the move, character for character', () => {
    const template = templateFromFilledProtocol(FILLED_1_2_0, '1.2.0')
    expect(template).toContain('{version}')
    expect(template).not.toContain('1.2.0')
    expect(fillProtocolVersion(template, '1.2.0')).toBe(FILLED_1_2_0)
    expect(protocolTextsMatch(fillProtocolVersion(template, '1.2.0'), FILLED_1_2_0)).toBe(true)
    expect(normalizeProtocolText(FILLED_1_2_0).replace(/\n$/, '')).toBe(FILLED_1_2_0.replace(/\n$/, ''))
  })

  it('treats a missing last newline, one newline, and three as the same text', () => {
    const body = FILLED_1_2_0.replace(/\n$/, '')
    expect(normalizeProtocolText(body)).toBe(`${body}\n`)
    expect(normalizeProtocolText(`${body}\n`)).toBe(`${body}\n`)
    expect(normalizeProtocolText(`${body}\n\n\n`)).toBe(`${body}\n`)
    expect(protocolTextsMatch(body, `${body}\n`)).toBe(true)
    expect(protocolTextsMatch(`${body}\n`, `${body}\n\n\n`)).toBe(true)
  })

  it('fails the protocol text check when one word is missing', () => {
    const missing = FILLED_1_2_0.replace('One session, one primary artwork.', 'One session, one artwork.')
    expect(missing).not.toBe(FILLED_1_2_0)
    expect(protocolTextsMatch(missing, FILLED_1_2_0)).toBe(false)
  })

  it('trims blank lines at the end when a draft is saved', async () => {
    const beforeValidate = ProtocolVersions.hooks?.beforeValidate?.[0]
    const data = { status: 'draft', version: '1.2.1', text: `${FILLED_1_2_0}\n\n` }
    await beforeValidate?.({
      data,
      operation: 'create',
      req: {
        payload: {
          find: async () => ({ docs: [] }),
        },
      },
      context: {},
    } as never)
    expect(data.text).toBe(normalizeProtocolText(FILLED_1_2_0))
    expect(data.text.endsWith('\n')).toBe(true)
    expect(data.text.endsWith('\n\n')).toBe(false)
  })

  it('stops publishing when the draft names an unknown field', () => {
    const text = `${FILLED_1_2_0}\nSend \`notARealField\`.\n`
    const result = checkProtocolDraft({
      text,
      liveText: FILLED_1_2_0,
      briefingChars: 80_000,
    })
    expect(protocolChecksAllowPublish(result)).toBe(false)
    expect(result.stops.some((issue) => issue.reason.includes('notARealField'))).toBe(true)
    expect(result.stops.some((issue) => issue.line > 1)).toBe(true)
  })

  it('accepts a previously live protocol version and says when it is not current', () => {
    const older = protocolVersionImportNote('protocol 1.2.0; short', {
      liveVersion: '1.2.1',
      knownVersions: ['1.2.0', '1.2.1'],
    })
    expect(older.reject).toBeUndefined()
    expect(older.note).toMatch(/protocol 1\.2\.0/)
    expect(older.note).toMatch(/1\.2\.1/)

    const unknown = protocolVersionImportNote('protocol 1.0.0; short', {
      liveVersion: '1.2.0',
      knownVersions: ['1.2.0'],
    })
    expect(unknown.reject).toMatch(/never been live/)
  })

  it('allows field names inside a never-ask-for sentence', () => {
    const result = checkProtocolDraft({
      text: FILLED_1_2_0,
      liveText: FILLED_1_2_0,
      briefingChars: 80_000,
    })
    expect(result.stops.filter((issue) => issue.reason.includes('olderStory'))).toEqual([])
    expect(result.stops.filter((issue) => issue.reason.includes('salesRecord'))).toEqual([])
  })

  it('refuses a second draft and hides drafts and notes from anonymous users', async () => {
    const readVersions = ProtocolVersions.access?.read
    const readNotes = ProtocolNotes.access?.read
    expect(typeof readVersions).toBe('function')
    expect(typeof readNotes).toBe('function')
    expect(await readVersions?.({ req: { user: null } } as never)).toEqual({
      status: { equals: 'live' },
    })
    expect(await readNotes?.({ req: { user: null } } as never)).toBe(false)

    const beforeValidate = ProtocolVersions.hooks?.beforeValidate?.[0]
    expect(beforeValidate).toBeTypeOf('function')
    await expect(
      beforeValidate?.({
        data: { status: 'draft', version: '1.2.1', text: 'x' },
        operation: 'create',
        req: {
          payload: {
            find: async () => ({ docs: [{ id: 9 }] }),
          },
        },
        context: {},
      } as never),
    ).rejects.toThrow(/draft already exists/i)
  })

  it('uses the last corpus build when the database is down, never code text', async () => {
    const cwd = await mkdtemp(path.join(os.tmpdir(), 'protocol-db-down-'))
    mkdirSync(path.join(cwd, 'data', 'corpus'), { recursive: true })
    writeFileSync(path.join(cwd, 'data', 'corpus', 'protocol.txt'), FILLED_1_2_0, 'utf8')
    const payload = {
      find: async () => {
        throw new Error('database down')
      },
    }
    const live = await loadLiveProtocol(payload as never, cwd)
    expect(live.source).toBe('corpus-build')
    expect(live.text).toBe(normalizeProtocolText(FILLED_1_2_0))
    rmSync(cwd, { recursive: true, force: true })
  })

  it('refuses two builds at once, including a publish during the nightly build', async () => {
    const cwd = await mkdtemp(path.join(os.tmpdir(), 'protocol-lock-'))
    mkdirSync(path.join(cwd, 'data', 'corpus'), { recursive: true })
    const first = await acquireCorpusBuildLock('nightly-or-manual-corpus-build', cwd)
    await expect(acquireCorpusBuildLock('protocol-publish 1.2.1', cwd)).rejects.toThrow(
      /already running/,
    )
    await first.release()
    const second = await acquireCorpusBuildLock('protocol-publish 1.2.1', cwd)
    await expect(acquireCorpusBuildLock('protocol-publish 1.2.2', cwd)).rejects.toThrow(
      /already running/,
    )
    await second.release()
    rmSync(cwd, { recursive: true, force: true })
  })

  it('does not let a second publish overwrite the running publish status', async () => {
    const { publishProtocol } = await import('@/lib/protocol/publishProtocol')
    const cwd = await mkdtemp(path.join(os.tmpdir(), 'protocol-publish-lock-'))
    mkdirSync(path.join(cwd, 'data', 'corpus'), { recursive: true })
    await writeProtocolPublishStatus(
      {
        state: 'running',
        step: 'building',
        message: 'Building the new briefing and corpus beside the current ones.',
        version: '1.2.1',
      },
      cwd,
    )
    const held = await acquireCorpusBuildLock('protocol-publish 1.2.1', cwd)
    const result = await publishProtocol({
      payload: { find: async () => ({ docs: [] }) } as never,
      version: '1.2.1',
      changeNote: 'Second publish.',
      cwd,
      skipR2: true,
      skipCache: true,
      skipPublicReadback: true,
    })
    expect(result.ok).toBe(false)
    expect(result.message).toMatch(/already running/)
    const status = JSON.parse(
      readFileSync(path.join(cwd, 'data', 'corpus', 'protocol-publish-status.json'), 'utf8'),
    ) as { state: string; message: string }
    expect(status.state).toBe('running')
    expect(status.message).toMatch(/Building/)
    await held.release()
    rmSync(cwd, { recursive: true, force: true })
  })

  it('leaves the old version live when a publish build fails', async () => {
    const { publishProtocol } = await import('@/lib/protocol/publishProtocol')
    const cwd = await mkdtemp(path.join(os.tmpdir(), 'protocol-publish-fail-'))
    mkdirSync(path.join(cwd, 'data', 'corpus'), { recursive: true })
    writeFileSync(
      path.join(cwd, 'data', 'corpus', 'briefing.json'),
      JSON.stringify({
        'art-official:protocolVersion': '1.2.0',
        protocol: FILLED_1_2_0,
        works: [{ slug: 'spittlemarkt-1909', title: 'Spittlemarkt' }],
      }),
      'utf8',
    )
    writeFileSync(path.join(cwd, 'data', 'corpus', 'protocol.txt'), `${FILLED_1_2_0}\n`, 'utf8')

    const updates: Array<{ id: number; status?: string }> = []
    const payload = {
      find: async ({ where }: { where?: { status?: { equals?: string } } }) => {
        const status = where?.status?.equals
        if (status === 'draft') {
          return {
            docs: [{ id: 2, version: '1.2.1', text: templateFromFilledProtocol(FILLED_1_2_0, '1.2.0'), status: 'draft' }],
          }
        }
        if (status === 'live') {
          return { docs: [{ id: 1, version: '1.2.0', text: templateFromFilledProtocol(FILLED_1_2_0, '1.2.0'), status: 'live' }] }
        }
        return {
          docs: [{ id: 1, version: '1.2.0', text: templateFromFilledProtocol(FILLED_1_2_0, '1.2.0'), status: 'live' }],
        }
      },
      update: async ({ id, data }: { id: number; data: { status?: string } }) => {
        updates.push({ id, status: data.status })
        return { id, ...data }
      },
    }

    const result = await publishProtocol({
      payload: payload as never,
      version: '1.2.1',
      changeNote: 'Test failed build.',
      cwd,
      skipR2: true,
      skipCache: true,
      skipPublicReadback: true,
      assemble: async () => {
        throw new Error('build failed')
      },
    })
    expect(result.ok).toBe(false)
    expect(updates).toEqual([])
    const briefing = JSON.parse(
      readFileSync(path.join(cwd, 'data', 'corpus', 'briefing.json'), 'utf8'),
    ) as { 'art-official:protocolVersion': string }
    expect(briefing['art-official:protocolVersion']).toBe('1.2.0')
    rmSync(cwd, { recursive: true, force: true })
  })
})
