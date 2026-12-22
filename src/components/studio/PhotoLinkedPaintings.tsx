'use client'

import { useEffect, useState } from 'react'

import { LinkRoster, type LinkRosterChoice, type LinkRosterRow } from '@/components/studio/LinkRoster'
import { defaultSourcePhotoLinkRole } from '@/lib/sourcePhotos/linkRole'
import { publishStudioSuccess, studioFetch } from '@/lib/studio/studioFetch'
import { setStudioRevisitedSubject } from '@/lib/studio/revisitedSubjectClient'
import {
  addStudioSourcePhotoLink,
  removeStudioSourcePhotoLink,
  type StudioLinkRole,
} from '@/lib/studio/sourcePhotoLinkClient'

type PaintingHit = LinkRosterChoice & { mainPhotoId?: number | null }

type InitialLink = {
  id: number
  title?: string | null
  year?: number | null
  thumbnail?: string | null
  role?: string | null
  revisitedSubjectAvailable?: boolean | null
}

function asRole(value: string | null | undefined): StudioLinkRole {
  if (value === 'main' || value === 'secondary' || value === 'reference') return value
  return 'secondary'
}

export function PhotoLinkedPaintings({
  photoId,
  initial,
  onStatus,
}: {
  photoId: number
  initial: InitialLink[]
  onStatus?: (status: { status: string | null; statusReason: string | null } | null) => void
}) {
  const [rows, setRows] = useState<LinkRosterRow[]>(() =>
    initial.map((item) => ({
      id: item.id,
      title: item.title || `Painting ${item.id}`,
      year: item.year ?? null,
      thumbnail: item.thumbnail ?? null,
      role: asRole(item.role),
      href: `/studio/paintings/${item.id}`,
      revisitedSubjectAvailable: item.revisitedSubjectAvailable === true,
    })),
  )
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<StudioLinkRole>('secondary')
  const [roleTouched, setRoleTouched] = useState(false)
  const [choices, setChoices] = useState<PaintingHit[]>([])
  const [suggestions, setSuggestions] = useState<PaintingHit[]>([])
  const [pending, setPending] = useState<{ artworkId: number; role: StudioLinkRole } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    void studioFetch(`/api/studio/link-search/paintings?photoId=${photoId}`).then((result) => {
      if (cancelled) return
      if (!result.ok) {
        setSuggestions([])
        setMessage(result.message)
        return
      }
      setSuggestions((result.data.paintings as PaintingHit[] | undefined) ?? [])
    })
      .catch(() => {
        if (!cancelled) setSuggestions([])
      })
    return () => {
      cancelled = true
    }
  }, [photoId, rows.length])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setChoices([])
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      void studioFetch(`/api/studio/link-search/paintings?q=${encodeURIComponent(q)}`).then((result) => {
        if (cancelled) return
        if (!result.ok) {
          setChoices([])
          setMessage(result.message)
          return
        }
        const linked = new Set(rows.map((row) => row.id))
        const paintings = (result.data.paintings as PaintingHit[] | undefined) ?? []
        setChoices(paintings.filter((item) => !linked.has(item.id)))
      })
        .catch(() => {
          if (!cancelled) setChoices([])
        })
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, rows])

  async function link(artworkId: number, nextRole: StudioLinkRole, replaceMain = false) {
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
        setPending({ artworkId, role: nextRole })
        setMessage(null)
        return
      }
      setMessage(result.error)
      return
    }
    const hit = [...choices, ...suggestions].find((item) => item.id === artworkId)
    setRows((current) => {
      const existing = current.find((row) => row.id === artworkId)
      const row: LinkRosterRow = {
        id: artworkId,
        title: existing?.title ?? hit?.title ?? `Painting ${artworkId}`,
        year: existing?.year ?? hit?.year ?? null,
        thumbnail: existing?.thumbnail ?? hit?.thumbnail ?? null,
        role: nextRole,
        href: `/studio/paintings/${artworkId}`,
        revisitedSubjectAvailable: result.revisitedSubjectAvailable === true,
      }
      return existing ? current.map((item) => (item.id === artworkId ? row : item)) : [...current, row]
    })
    setPending(null)
    setQuery('')
    onStatus?.(result.photoStatus)
    publishStudioSuccess('Linked.')
  }

  async function remove(artworkId: number) {
    setBusy(true)
    setMessage(null)
    const result = await removeStudioSourcePhotoLink(artworkId, photoId)
    setBusy(false)
    if (!result.ok) {
      setMessage(result.error)
      return
    }
    setRows((current) => current.filter((row) => row.id !== artworkId))
    onStatus?.(result.photoStatus)
    publishStudioSuccess('Removed.')
  }

  async function setRevisited(artworkId: number, next: boolean) {
    setBusy(true)
    setMessage(null)
    const result = await setStudioRevisitedSubject(artworkId, next)
    setBusy(false)
    if (!result.ok) {
      setMessage(result.error)
      return
    }
    setRows((current) =>
      current.map((row) =>
        row.id === artworkId ? { ...row, revisitedSubjectAvailable: result.revisitedSubjectAvailable } : row,
      ),
    )
    const mine = result.photos.find((photo) => photo.id === photoId)
    if (mine) onStatus?.(mine)
    publishStudioSuccess(next ? 'Open for repainting' : 'No longer open for repainting')
  }

  function roleFor(artworkId: number): StudioLinkRole {
    if (roleTouched) return role
    const hit = [...choices, ...suggestions].find((item) => item.id === artworkId)
    return defaultSourcePhotoLinkRole(hit?.mainPhotoId)
  }

  async function changeRole(artworkId: number, nextRole: StudioLinkRole) {
    const current = rows.find((row) => row.id === artworkId)
    if (!current || current.role === nextRole) return
    await link(artworkId, nextRole)
  }

  const visibleSuggestions = suggestions
    .filter((item) => !rows.some((row) => row.id === item.id))
    .map((item) => ({ ...item, linkRole: roleFor(item.id) }))
  const visibleChoices = choices.map((item) => ({ ...item, linkRole: roleFor(item.id) }))

  return (
    <section className="studio-photo-section">
      <h3>Linked paintings</h3>
      <LinkRoster
        rows={rows}
        empty="No paintings link to this photograph yet."
        query={query}
        onQuery={setQuery}
        searchPlaceholder="Search paintings by title or slug"
        addLabel="Link a painting"
        role={role}
        onRole={(next) => {
          setRole(next)
          setRoleTouched(true)
        }}
        choices={visibleChoices}
        onAdd={(artworkId) => void link(artworkId, roleFor(artworkId))}
        suggestions={visibleSuggestions}
        onSuggest={(artworkId) => void link(artworkId, roleFor(artworkId))}
        onRemove={(artworkId) => void remove(artworkId)}
        onRowRole={(artworkId, nextRole) => void changeRole(artworkId, nextRole)}
        warning={
          pending
            ? 'This painting already has a main photo. Replace it? The current main becomes secondary.'
            : null
        }
        onReplace={() => {
          if (pending) void link(pending.artworkId, pending.role, true)
        }}
        onDismissWarning={() => setPending(null)}
        message={message}
        busy={busy}
        largeRows
        rowExtra={(row) => (
          <label className="studio-revisit-toggle">
            <input
              type="checkbox"
              checked={row.revisitedSubjectAvailable === true}
              disabled={busy}
              onChange={(event) => void setRevisited(row.id, event.target.checked)}
            />
            <span>
              Revisited subject available
              <small className="studio-muted">Open for repainting</small>
            </span>
          </label>
        )}
      />
    </section>
  )
}
