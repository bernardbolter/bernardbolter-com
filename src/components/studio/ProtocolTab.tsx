'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { StudioButton } from '@/components/studio/StudioButton'
import { fillProtocolVersion } from '@/lib/artOfficial/protocol/fillProtocolVersion'
import { studioFetch } from '@/lib/studio/studioFetch'

type CheckIssue = { level: 'stop' | 'warn'; line: number; text: string; reason: string }
type Checks = { stops: CheckIssue[]; warns: CheckIssue[] }
type Note = {
  id: number
  note: string
  date: string
  status: 'open' | 'used' | 'dropped'
  artwork: { id: number; slug?: string; title?: string } | null
}
type VersionRow = {
  id: number
  version: string
  status: 'draft' | 'live' | 'old'
  changeNote: string
  publishedAt: string | null
  text: string
}
type Snapshot = {
  live: {
    id: number | null
    version: string
    text: string
    template: string
    source: string
    publishedAt: string | null
  }
  briefing: {
    protocolVersion: string | null
    protocolText: string | null
    chars: number
    workCount: number
  }
  mismatch: boolean
  draft: { id: number; version: string; text: string; changeNote: string } | null
  versions: VersionRow[]
  notes: Note[]
  checks: Checks
  nextVersions: { patch: string; minor: string }
  publish: { state: string; step: string; message: string; version?: string }
}

function lineDiff(live: string, draft: string): Array<{ kind: 'same' | 'add' | 'del'; text: string }> {
  const a = live.split('\n')
  const b = draft.split('\n')
  const rows: Array<{ kind: 'same' | 'add' | 'del'; text: string }> = []
  const max = Math.max(a.length, b.length)
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      rows.push({ kind: 'same', text: a[i]! })
      i += 1
      j += 1
      continue
    }
    if (j < b.length && (i >= a.length || !a.slice(i, i + 3).includes(b[j]!))) {
      rows.push({ kind: 'add', text: b[j]! })
      j += 1
      continue
    }
    if (i < a.length) {
      rows.push({ kind: 'del', text: a[i]! })
      i += 1
      continue
    }
    if (max < 0) break
  }
  return rows
}

function previewHtml(markdown: string): string {
  const escaped = markdown
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  return escaped
    .replace(/^### (.*)$/gm, '<h4>$1</h4>')
    .replace(/^## (.*)$/gm, '<h3>$1</h3>')
    .replace(/^# (.*)$/gm, '<h2>$1</h2>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br />')
}

export function ProtocolTab() {
  const [data, setData] = useState<Snapshot | null>(null)
  const [draftText, setDraftText] = useState('')
  const [savedText, setSavedText] = useState('')
  const [note, setNote] = useState('')
  const [changeNote, setChangeNote] = useState('')
  const [publishVersion, setPublishVersion] = useState('')
  const [showPublish, setShowPublish] = useState(false)
  const [openVersion, setOpenVersion] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const saveTimer = useRef<number | null>(null)

  const dirty = draftText !== savedText

  const load = useCallback(async () => {
    const result = await studioFetch('/api/studio/protocol')
    if (!result.ok) {
      setError(result.message)
      return
    }
    const snapshot = result.data as unknown as Snapshot
    setData(snapshot)
    const text = snapshot.draft?.text ?? ''
    setDraftText(text)
    setSavedText(text)
    setPublishVersion(snapshot.nextVersions.patch)
    setError(null)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!data?.publish || (data.publish.state !== 'queued' && data.publish.state !== 'running')) return
    const timer = window.setInterval(() => {
      void load()
    }, 1500)
    return () => window.clearInterval(timer)
  }, [data?.publish, load])

  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!dirty) return
      event.preventDefault()
      event.returnValue = ''
    }
    const onClick = (event: MouseEvent) => {
      if (!dirty) return
      const target = event.target as HTMLElement | null
      const link = target?.closest('a')
      if (!link) return
      if (!window.confirm('Leave without saving the current text?')) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', onLeave)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onLeave)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty])

  const saveDraft = useCallback(
    async (text: string) => {
      const result = await studioFetch('/api/studio/protocol/draft', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setSavedText(text)
      setData((current) =>
        current
          ? { ...current, checks: (result.data.checks as Checks) ?? current.checks, draft: current.draft ? { ...current.draft, text } : current.draft }
          : current,
      )
    },
    [],
  )

  useEffect(() => {
    if (!data?.draft || draftText === savedText) return
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      void saveDraft(draftText)
    }, 700)
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
    }
  }, [data?.draft, draftText, savedText, saveDraft])

  const diff = useMemo(
    () => (data ? lineDiff(data.live.template, draftText || data.live.template) : []),
    [data, draftText],
  )

  if (!data) {
    return <p className="studio-muted">{error ?? 'Loading Protocol…'}</p>
  }

  const openNotes = data.notes.filter((row) => row.status === 'open')
  const oldVersions = data.versions.filter((row) => row.status === 'old' || row.status === 'live')
  const previewVersion = data.draft?.version || data.live.version
  const previewText = fillProtocolVersion(draftText, previewVersion)

  return (
    <div className="studio-protocol">
      <section className="studio-protocol__quick">
        <label>
          Note for next time
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="What should change after this session"
          />
        </label>
        <StudioButton
          type="button"
          onClick={async () => {
            const result = await studioFetch('/api/studio/protocol/notes', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ note }),
            })
            if (result.ok) {
              setNote('')
              await load()
            }
          }}
        >
          Add note
        </StudioButton>
      </section>

      <section className="studio-protocol__live">
        <h3>Live</h3>
        <p>
          Version {data.live.version}
          {data.live.publishedAt ? ` · ${new Date(data.live.publishedAt).toLocaleString()}` : ''}
        </p>
        <p className="studio-muted">
          Live briefing: protocol {data.briefing.protocolVersion ?? 'missing'} · {data.briefing.chars}{' '}
          characters · {data.briefing.workCount} works
        </p>
        {data.mismatch ? (
          <div className="studio-protocol__mismatch">
            <p>The live version and the live briefing do not match.</p>
            <StudioButton
              type="button"
              onClick={async () => {
                await studioFetch('/api/studio/protocol/rebuild', { method: 'POST' })
                await load()
              }}
            >
              Rebuild
            </StudioButton>
          </div>
        ) : (
          <p>The live briefing matches the live version.</p>
        )}
        <details>
          <summary>What the live briefing contains</summary>
          <pre>{data.briefing.protocolText ?? 'Briefing protocol text missing.'}</pre>
        </details>
      </section>

      {(data.publish.state === 'queued' || data.publish.state === 'running' || data.publish.state === 'failed' || data.publish.state === 'done') &&
      data.publish.message ? (
        <p className="studio-protocol__progress">
          {data.publish.step}: {data.publish.message}
        </p>
      ) : null}

      <div className="studio-protocol__draft-row">
        <section className="studio-protocol__draft">
          <div className="studio-protocol__draft-head">
            <h3>Draft</h3>
            {!data.draft ? (
              <StudioButton
                type="button"
                onClick={async () => {
                  if (dirty && !window.confirm('Leave without saving the current text?')) return
                  const result = await studioFetch('/api/studio/protocol/draft', { method: 'POST' })
                  if (result.ok) await load()
                }}
              >
                Start a new draft
              </StudioButton>
            ) : (
              <StudioButton type="button" onClick={() => setShowPublish(true)} disabled={data.checks.stops.length > 0}>
                Publish
              </StudioButton>
            )}
          </div>
          {data.draft ? (
            <div className="studio-protocol__editor">
              <textarea
                value={draftText}
                onChange={(event) => setDraftText(event.target.value)}
                spellCheck={false}
              />
              <div
                className="studio-protocol__preview"
                dangerouslySetInnerHTML={{ __html: previewHtml(previewText) }}
              />
            </div>
          ) : (
            <p className="studio-muted">No draft. Start a new draft to copy the live version.</p>
          )}
        </section>

        <section className="studio-protocol__notes">
          <h3>Open notes</h3>
          {openNotes.length === 0 ? <p className="studio-muted">No open notes.</p> : null}
          {openNotes.map((row) => (
            <label key={row.id} className="studio-protocol__note">
              <input
                type="checkbox"
                onChange={async () => {
                  await studioFetch(`/api/studio/protocol/notes/${row.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'used' }),
                  })
                  await load()
                }}
              />
              <span>
                {row.note}
                {row.artwork?.title ? ` · ${row.artwork.title}` : ''}
              </span>
            </label>
          ))}
        </section>
      </div>

      {data.draft ? (
        <section>
          <h3>What changed</h3>
          <pre className="studio-protocol__diff">
            {diff.map((row, index) => (
              <div
                key={`${row.kind}-${index}`}
                className={
                  row.kind === 'add'
                    ? 'studio-protocol__diff-add'
                    : row.kind === 'del'
                      ? 'studio-protocol__diff-del'
                      : undefined
                }
              >
                {row.kind === 'add' ? '+ ' : row.kind === 'del' ? '- ' : '  '}
                {row.text}
              </div>
            ))}
          </pre>
        </section>
      ) : null}

      <section>
        <h3>Checks</h3>
        {data.checks.stops.length === 0 && data.checks.warns.length === 0 ? (
          <p>No problems.</p>
        ) : null}
        {data.checks.stops.map((issue, index) => (
          <p key={`stop-${index}`} className="studio-protocol__stop">
            Stop, line {issue.line}: {issue.reason}
            {issue.text ? ` — ${issue.text}` : ''}
          </p>
        ))}
        {data.checks.warns.map((issue, index) => (
          <p key={`warn-${index}`} className="studio-protocol__warn">
            Warning, line {issue.line}: {issue.reason}
          </p>
        ))}
      </section>

      <section>
        <h3>Versions</h3>
        {oldVersions.map((row) => (
          <article key={row.id} className="studio-protocol__version">
            <p>
              {row.version} · {row.status}
              {row.publishedAt ? ` · ${new Date(row.publishedAt).toLocaleString()}` : ''}
            </p>
            {row.changeNote ? <p className="studio-muted">{row.changeNote}</p> : null}
            <StudioButton type="button" variant="secondary" onClick={() => setOpenVersion(openVersion === row.id ? null : row.id)}>
              {openVersion === row.id ? 'Hide' : 'Read'}
            </StudioButton>
            {row.status !== 'draft' ? (
              <StudioButton
                type="button"
                variant="secondary"
                onClick={async () => {
                  const result = await studioFetch('/api/studio/protocol/draft', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ fromId: row.id }),
                  })
                  if (result.ok) await load()
                }}
              >
                Use this as a new draft
              </StudioButton>
            ) : null}
            {openVersion === row.id ? <pre>{row.text}</pre> : null}
          </article>
        ))}
      </section>

      {showPublish ? (
        <div className="studio-protocol__publish">
          <h3>Publish</h3>
          <label>
            Change note
            <textarea value={changeNote} onChange={(event) => setChangeNote(event.target.value)} />
          </label>
          <p>
            Next number:{' '}
            <button type="button" onClick={() => setPublishVersion(data.nextVersions.patch)}>
              small wording {data.nextVersions.patch}
            </button>{' '}
            <button type="button" onClick={() => setPublishVersion(data.nextVersions.minor)}>
              changed or new step {data.nextVersions.minor}
            </button>
          </p>
          <label>
            Version
            <input value={publishVersion} onChange={(event) => setPublishVersion(event.target.value)} />
          </label>
          <StudioButton
            type="button"
            onClick={async () => {
              const result = await studioFetch('/api/studio/protocol/publish', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ version: publishVersion, changeNote }),
              })
              if (result.ok) {
                setShowPublish(false)
                await load()
              }
            }}
          >
            Publish
          </StudioButton>
          <StudioButton type="button" variant="secondary" onClick={() => setShowPublish(false)}>
            Cancel
          </StudioButton>
        </div>
      ) : null}
    </div>
  )
}
