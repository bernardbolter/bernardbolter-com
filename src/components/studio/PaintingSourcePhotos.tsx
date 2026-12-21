'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

type PhotoOption = {
  id: number
  title: string
  city?: string | null
  neighbourhood?: string | null
  approximateDateYear?: number | null
  captureLabel?: string | null
  role?: 'main' | 'secondary' | 'reference'
}

type DateRow = { year: number; event: string; wikiLink: string }

type PaintingSourcePhotosProps = {
  artworkId: number
  yearCreated?: number | null
  linked: PhotoOption[]
  catalog: PhotoOption[]
  dates: DateRow[]
  colorfulFact: string
  colorfulFactReady: boolean
  legacyImageUrl?: string | null
}

export function PaintingSourcePhotos({
  artworkId,
  yearCreated,
  linked,
  catalog,
  dates,
  colorfulFact,
  colorfulFactReady,
  legacyImageUrl,
}: PaintingSourcePhotosProps) {
  const [selected, setSelected] = useState(linked)
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState(dates)
  const [fact, setFact] = useState(colorfulFact)
  const [message, setMessage] = useState<string | null>(null)

  const first = selected.find((item) => item.role === 'main') ?? selected[0]
  const photoYear = first?.approximateDateYear ?? null
  const paintingYear = yearCreated ?? null
  const captureLine = first?.captureLabel
    ? `Captured with ${first.captureLabel}.`
    : 'Capture technology is not set on the main source photo.'

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    return catalog.filter((photo) => {
      if (selected.some((item) => item.id === photo.id)) return false
      if (!q) return true
      return [photo.title, photo.city, photo.neighbourhood]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q))
    })
  }, [catalog, query, selected])

  const timeline = useMemo(() => {
    const points = [
      photoYear != null ? { year: photoYear, label: 'Photo', fixed: true } : null,
      ...rows.map((row) => ({ year: row.year, label: row.event || 'Event', fixed: false })),
      yearCreated != null ? { year: yearCreated, label: 'Painting', fixed: true } : null,
    ].filter((item): item is { year: number; label: string; fixed: boolean } => item != null)
    return points.sort((a, b) => a.year - b.year)
  }, [photoYear, rows, yearCreated])

  function move(index: number, direction: -1 | 1) {
    const next = [...selected]
    const target = index + direction
    if (target < 0 || target >= next.length) return
    const current = next[index]
    next[index] = next[target]
    next[target] = current
    setSelected(next)
  }

  async function save() {
    setMessage(null)
    const response = await fetch(`/api/studio/paintings/${artworkId}/source-photos`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourcePhotoLinks: selected.map((item) => ({
          photo: item.id,
          role: item.role ?? 'secondary',
        })),
        keyHistoricalDates: rows,
        colorfulFact: colorfulFactReady ? fact : undefined,
      }),
    })
    const json = (await response.json()) as { error?: string }
    setMessage(response.ok ? 'Saved.' : json.error || 'Save failed.')
  }

  return (
    <section className="studio-painting-sources">
      <h3>Source photos</h3>
      <p>
        {photoYear ?? '—'} / {paintingYear ?? '—'}
      </p>
      <p>{captureLine}</p>

      {legacyImageUrl && selected.length === 0 ? (
        <div className="studio-photo-note">
          <p>not yet linked to the archive</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={legacyImageUrl} alt="" />
        </div>
      ) : null}

      <ol>
        {selected.map((photo, index) => (
          <li key={photo.id}>
            <Link href={`/studio/photos/${photo.id}`}>{photo.title}</Link>
            <select
              value={photo.role ?? 'secondary'}
              onChange={(event) =>
                setSelected(
                  selected.map((item) =>
                    item.id === photo.id
                      ? { ...item, role: event.target.value as 'main' | 'secondary' | 'reference' }
                      : item,
                  ),
                )
              }
            >
              <option value="main">Main</option>
              <option value="secondary">Secondary</option>
              <option value="reference">Reference</option>
            </select>
            <button type="button" onClick={() => move(index, -1)}>
              Up
            </button>
            <button type="button" onClick={() => move(index, 1)}>
              Down
            </button>
            <button
              type="button"
              onClick={() => setSelected(selected.filter((item) => item.id !== photo.id))}
            >
              Unlink
            </button>
          </li>
        ))}
      </ol>

      <label>
        Find a photo
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Title, city, or neighbourhood"
        />
      </label>
      <ul>
        {matches.slice(0, 12).map((photo) => (
          <li key={photo.id}>
            {photo.title}
            <button
              type="button"
              onClick={() =>
                setSelected([
                  ...selected,
                  { ...photo, role: selected.some((item) => item.role === 'main') ? 'secondary' : 'main' },
                ])
              }
            >
              Link
            </button>
          </li>
        ))}
      </ul>

      <h4>Key historical dates</h4>
      {rows.map((row, index) => (
        <div key={index} className="studio-date-row">
          <input
            type="number"
            value={row.year}
            onChange={(event) => {
              const next = [...rows]
              next[index] = { ...row, year: Number(event.target.value) }
              setRows(next)
            }}
          />
          <input
            value={row.event}
            onChange={(event) => {
              const next = [...rows]
              next[index] = { ...row, event: event.target.value }
              setRows(next)
            }}
          />
          <input
            value={row.wikiLink}
            onChange={(event) => {
              const next = [...rows]
              next[index] = { ...row, wikiLink: event.target.value }
              setRows(next)
            }}
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() => setRows([...rows, { year: yearCreated ?? photoYear ?? 1900, event: '', wikiLink: '' }])}
      >
        Add date
      </button>
      <ol className="studio-timeline-preview">
        {timeline.map((item, index) => (
          <li key={`${item.year}-${index}`}>
            {item.year} · {item.label}
            {item.fixed ? ' (fixed)' : ''}
          </li>
        ))}
      </ol>

      <label>
        Colourful fact
        <textarea
          value={fact}
          disabled={!colorfulFactReady}
          onChange={(event) => setFact(event.target.value)}
        />
      </label>
      {!colorfulFactReady ? (
        <p className="studio-muted">Colourful fact waits until the SQL script has been run.</p>
      ) : null}

      <button type="button" onClick={() => void save()}>
        Save source photos
      </button>
      {message ? <p>{message}</p> : null}
    </section>
  )
}
