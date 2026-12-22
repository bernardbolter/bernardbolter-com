'use client'

import { useEffect, useMemo, useState } from 'react'

import { LinkRoster, type LinkRosterChoice, type LinkRosterRow } from '@/components/studio/LinkRoster'
import { publishStudioSuccess, studioFetch } from '@/lib/studio/studioFetch'
import { StudioButton } from '@/components/studio/StudioButton'
import {
  addStudioSourcePhotoLink,
  removeStudioSourcePhotoLink,
  reorderStudioSourcePhotoLinks,
  type StudioLinkRole,
} from '@/lib/studio/sourcePhotoLinkClient'

type PhotoOption = {
  id: number
  title: string
  city?: string | null
  neighbourhood?: string | null
  approximateDateYear?: number | null
  captureLabel?: string | null
  thumbnail?: string | null
  role?: StudioLinkRole
}

type DateRow = { year: number; event: string; wikiLink: string }

type PaintingSourcePhotosProps = {
  artworkId: number
  yearCreated?: number | null
  linked: PhotoOption[]
  dates: DateRow[]
  colorfulFact: string
  colorfulFactReady: boolean
  legacyImageUrl?: string | null
}

function asRole(value: string | null | undefined): StudioLinkRole {
  if (value === 'main' || value === 'secondary' || value === 'reference') return value
  return 'secondary'
}

export function PaintingSourcePhotos({
  artworkId,
  yearCreated,
  linked,
  dates,
  colorfulFact,
  colorfulFactReady,
  legacyImageUrl,
}: PaintingSourcePhotosProps) {
  const [selected, setSelected] = useState(linked.map((item) => ({ ...item, role: asRole(item.role) })))
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<StudioLinkRole>(() =>
    linked.some((item) => asRole(item.role) === 'main') ? 'secondary' : 'main',
  )
  const [choices, setChoices] = useState<LinkRosterChoice[]>([])
  const [suggestions, setSuggestions] = useState<LinkRosterChoice[]>([])
  const [pending, setPending] = useState<{ photoId: number; role: StudioLinkRole } | null>(null)
  const [rows, setRows] = useState(dates)
  const [fact, setFact] = useState(colorfulFact)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const first = selected.find((item) => item.role === 'main') ?? selected[0]
  const photoYear = first?.approximateDateYear ?? null
  const paintingYear = yearCreated ?? null
  const captureLine = first?.captureLabel
    ? `Captured with ${first.captureLabel}.`
    : 'Capture technology is not set on the main source photo.'

  const timeline = useMemo(() => {
    const points = [
      photoYear != null ? { year: photoYear, label: 'Photo', fixed: true } : null,
      ...rows.map((row) => ({ year: row.year, label: row.event || 'Event', fixed: false })),
      yearCreated != null ? { year: yearCreated, label: 'Painting', fixed: true } : null,
    ].filter((item): item is { year: number; label: string; fixed: boolean } => item != null)
    return points.sort((a, b) => a.year - b.year)
  }, [photoYear, rows, yearCreated])

  useEffect(() => {
    let cancelled = false
    void studioFetch(`/api/studio/link-search/photos?artworkId=${artworkId}`).then((result) => {
      if (cancelled) return
      if (!result.ok) {
        setSuggestions([])
        setMessage(result.message)
        return
      }
      setSuggestions((result.data.photos as LinkRosterChoice[] | undefined) ?? [])
    })
      .catch(() => {
        if (!cancelled) setSuggestions([])
      })
    return () => {
      cancelled = true
    }
  }, [artworkId, selected.length])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setChoices([])
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      void studioFetch(`/api/studio/link-search/photos?q=${encodeURIComponent(q)}`).then((result) => {
        if (cancelled) return
        if (!result.ok) {
          setChoices([])
          setMessage(result.message)
          return
        }
        const linkedIds = new Set(selected.map((item) => item.id))
        const photos = (result.data.photos as LinkRosterChoice[] | undefined) ?? []
        setChoices(photos.filter((item) => !linkedIds.has(item.id)))
      })
        .catch(() => {
          if (!cancelled) setChoices([])
        })
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, selected])

  function applyLinks(
    links: Array<{ photo: number; role: StudioLinkRole }>,
    added?: PhotoOption & { role: StudioLinkRole },
  ) {
    setSelected((current) => {
      const byId = new Map(current.map((item) => [item.id, item]))
      if (added) byId.set(added.id, added)
      return links.map((link) => {
        const existing = byId.get(link.photo)
        return {
          id: link.photo,
          title: existing?.title ?? `Photo ${link.photo}`,
          approximateDateYear: existing?.approximateDateYear ?? null,
          captureLabel: existing?.captureLabel ?? null,
          thumbnail: existing?.thumbnail ?? null,
          role: link.role,
        }
      })
    })
  }

  async function link(photoId: number, nextRole: StudioLinkRole, replaceMain = false) {
    setBusy(true)
    setMessage(null)
    const result = await addStudioSourcePhotoLink({
      artworkId,
      photoId,
      role: nextRole,
      replaceMain,
    })
    setBusy(false)
    if (!result.ok) {
      if (result.code === 'main-exists') {
        setPending({ photoId, role: nextRole })
        return
      }
      setMessage(result.error)
      return
    }
    const hit = [...choices, ...suggestions].find((item) => item.id === photoId)
    const existing = selected.find((item) => item.id === photoId)
    applyLinks(result.links, {
      id: photoId,
      title: existing?.title ?? hit?.title ?? `Photo ${photoId}`,
      approximateDateYear: existing?.approximateDateYear ?? hit?.year ?? null,
      thumbnail: existing?.thumbnail ?? hit?.thumbnail ?? null,
      captureLabel: existing?.captureLabel ?? null,
      role: nextRole,
    })
    setPending(null)
    setQuery('')
    publishStudioSuccess(
      result.photoStatus?.statusReason ? `Linked. Photo status: ${result.photoStatus.statusReason}.` : 'Linked.',
    )
  }

  async function remove(photoId: number) {
    setBusy(true)
    setMessage(null)
    const result = await removeStudioSourcePhotoLink(artworkId, photoId)
    setBusy(false)
    if (!result.ok) {
      setMessage(result.error)
      return
    }
    applyLinks(result.links)
    publishStudioSuccess(
      result.photoStatus?.statusReason ? `Removed. Photo status: ${result.photoStatus.statusReason}.` : 'Removed.',
    )
  }

  async function changeRole(photoId: number, nextRole: StudioLinkRole) {
    const current = selected.find((item) => item.id === photoId)
    if (!current || current.role === nextRole) return
    await link(photoId, nextRole)
  }

  async function move(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= selected.length) return
    const next = [...selected]
    const current = next[index]
    next[index] = next[target]
    next[target] = current
    setBusy(true)
    setMessage(null)
    const result = await reorderStudioSourcePhotoLinks(
      artworkId,
      next.map((item) => ({ photo: item.id, role: asRole(item.role) })),
    )
    setBusy(false)
    if (!result.ok) {
      setMessage(result.error)
      return
    }
    setSelected(next)
  }

  async function saveDates() {
    setMessage(null)
    const result = await studioFetch(`/api/studio/paintings/${artworkId}/source-photos`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        keyHistoricalDates: rows,
        colorfulFact: colorfulFactReady ? fact : undefined,
      }),
    })
    if (result.ok) publishStudioSuccess('Saved dates and fact.')
    else setMessage(result.message || 'Save failed.')
  }

  const rosterRows: LinkRosterRow[] = selected.map((photo) => ({
    id: photo.id,
    title: photo.title,
    year: photo.approximateDateYear ?? null,
    thumbnail: photo.thumbnail ?? null,
    role: asRole(photo.role),
    href: `/studio/photos/${photo.id}`,
  }))
  const hasMain = selected.some((item) => asRole(item.role) === 'main')
  useEffect(() => {
    setRole(hasMain ? 'secondary' : 'main')
  }, [hasMain])
  const visibleSuggestions = suggestions
    .filter((item) => !selected.some((photo) => photo.id === item.id))
    .map((item) => ({ ...item, linkRole: role }))
  const visibleChoices = choices.map((item) => ({ ...item, linkRole: role }))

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

      <LinkRoster
        rows={rosterRows}
        empty="No source photos linked yet."
        query={query}
        onQuery={setQuery}
        searchPlaceholder="Search source photos by title"
        addLabel="Link a source photo"
        role={role}
        onRole={setRole}
        choices={visibleChoices}
        onAdd={(photoId) => void link(photoId, role)}
        suggestions={visibleSuggestions}
        onSuggest={(photoId) => void link(photoId, role)}
        onRemove={(photoId) => void remove(photoId)}
        onRowRole={(photoId, nextRole) => void changeRole(photoId, nextRole)}
        onMove={(index, direction) => void move(index, direction)}
        warning={
          pending
            ? 'This painting already has a main photo. Replace it? The current main becomes secondary.'
            : null
        }
        onReplace={() => {
          if (pending) void link(pending.photoId, pending.role, true)
        }}
        onDismissWarning={() => setPending(null)}
        message={message}
        busy={busy}
      />

      <h4>Key historical dates</h4>
      {rows.map((row, index) => (
        <div key={index} className="studio-date-row">
          <input
            type="number"
            aria-label="Year"
            value={row.year}
            onChange={(event) => {
              const next = [...rows]
              next[index] = { ...row, year: Number(event.target.value) }
              setRows(next)
            }}
          />
          <input
            aria-label="Event"
            value={row.event}
            onChange={(event) => {
              const next = [...rows]
              next[index] = { ...row, event: event.target.value }
              setRows(next)
            }}
          />
          <input
            aria-label="Wikipedia URL"
            value={row.wikiLink}
            onChange={(event) => {
              const next = [...rows]
              next[index] = { ...row, wikiLink: event.target.value }
              setRows(next)
            }}
          />
        </div>
      ))}
      <StudioButton
        type="button"
        variant="secondary"
        onClick={() => setRows([...rows, { year: yearCreated ?? photoYear ?? 1900, event: '', wikiLink: '' }])}
      >
        Add date
      </StudioButton>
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

      <StudioButton type="button" variant="primary" onClick={() => void saveDates()}>
        Save dates and fact
      </StudioButton>
    </section>
  )
}
