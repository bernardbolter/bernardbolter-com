'use client'

import { useMemo, useState } from 'react'

import { StudioButton } from '@/components/studio/StudioButton'
import {
  formatSourcePhotoCardValue,
  parseSourcePhotoCard,
  type ParsedSourcePhotoCard,
  type SourcePhotoCardFieldKey,
  type SourcePhotoCardFields,
} from '@/lib/sourcePhotos/photoCard'

export type PhotoCardCurrentValues = Record<SourcePhotoCardFieldKey, unknown>

type PhotoCardPanelProps = {
  current: PhotoCardCurrentValues
  resolveCaptureSlug: (slug: string) => boolean
  resolveNeighbourhoodSlug: (slug: string) => boolean
  onApply: (fields: SourcePhotoCardFields) => void
}

export function PhotoCardPanel({
  current,
  resolveCaptureSlug,
  resolveNeighbourhoodSlug,
  onApply,
}: PhotoCardPanelProps) {
  const [open, setOpen] = useState(false)
  const [raw, setRaw] = useState('')
  const [parsed, setParsed] = useState<ParsedSourcePhotoCard | null>(null)
  const [ticked, setTicked] = useState<Partial<Record<SourcePhotoCardFieldKey, boolean>>>({})
  const [resolveIssues, setResolveIssues] = useState<Array<{ key: string; message: string }>>([])

  const rows = useMemo(() => {
    if (!parsed) return []
    return (Object.keys(parsed.fields) as SourcePhotoCardFieldKey[]).map((key) => ({
      key,
      current: current[key],
      next: parsed.fields[key],
    }))
  }, [current, parsed])

  function readCard() {
    const next = parseSourcePhotoCard(raw)
    const extra: Array<{ key: string; message: string }> = []
    if (next.fields.imageCaptureType && !resolveCaptureSlug(next.fields.imageCaptureType)) {
      extra.push({
        key: 'imageCaptureType',
        message: `No capture technology with slug "${next.fields.imageCaptureType}".`,
      })
      delete next.fields.imageCaptureType
    }
    if (next.fields.neighbourhood && !resolveNeighbourhoodSlug(next.fields.neighbourhood)) {
      extra.push({
        key: 'neighbourhood',
        message: `No neighbourhood with slug "${next.fields.neighbourhood}".`,
      })
      delete next.fields.neighbourhood
    }
    setParsed(next)
    setResolveIssues(extra)
    const defaults: Partial<Record<SourcePhotoCardFieldKey, boolean>> = {}
    for (const key of Object.keys(next.fields) as SourcePhotoCardFieldKey[]) {
      defaults[key] = true
    }
    setTicked(defaults)
  }

  function applyTicked() {
    if (!parsed?.ok) return
    const selected: SourcePhotoCardFields = {}
    for (const key of Object.keys(parsed.fields) as SourcePhotoCardFieldKey[]) {
      if (!ticked[key]) continue
      ;(selected as Record<string, unknown>)[key] = parsed.fields[key]
    }
    onApply(selected)
  }

  const issues = parsed?.issues ?? []
  const warnings = [...(parsed?.warnings ?? []), ...resolveIssues]

  return (
    <details
      className="studio-photo-card-panel"
      open={open}
      onToggle={(event) => setOpen((event.target as HTMLDetailsElement).open)}
    >
      <summary>Apply photo card</summary>
      <label>
        Card JSON
        <textarea
          value={raw}
          onChange={(event) => setRaw(event.target.value)}
          placeholder='{"card":"source-photo/v1"}'
        />
      </label>
      <StudioButton type="button" variant="secondary" onClick={readCard}>
        Read card
      </StudioButton>
      {parsed ? (
        <div className="studio-photo-card-panel__result">
          {parsed.label ? <p>Label: {parsed.label}</p> : null}
          {parsed.confidence ? <p>Confidence: {parsed.confidence}</p> : null}
          {warnings.length > 0 ? (
            <ul className="studio-photo-card-panel__warnings">
              {warnings.map((issue) => (
                <li key={`${issue.key}-${issue.message}`}>
                  {issue.key}: {issue.message}
                </li>
              ))}
            </ul>
          ) : null}
          {issues.length > 0 ? (
            <ul className="studio-photo-card-panel__issues">
              {issues.map((issue) => (
                <li key={`${issue.key}-${issue.message}`}>
                  {issue.key}: {issue.message}
                </li>
              ))}
            </ul>
          ) : null}
          {parsed.ok && rows.length > 0 ? (
            <>
              <table className="studio-photo-card-panel__diff">
                <thead>
                  <tr>
                    <th>Apply</th>
                    <th>Field</th>
                    <th>Current → new</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.key}>
                      <td>
                        <input
                          type="checkbox"
                          checked={Boolean(ticked[row.key])}
                          onChange={(event) =>
                            setTicked({ ...ticked, [row.key]: event.target.checked })
                          }
                        />
                      </td>
                      <td>{row.key}</td>
                      <td>
                        {formatSourcePhotoCardValue(row.current)} → {formatSourcePhotoCardValue(row.next)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <StudioButton type="button" variant="primary" onClick={applyTicked}>
                Apply ticked fields
              </StudioButton>
            </>
          ) : null}
        </div>
      ) : null}
    </details>
  )
}
