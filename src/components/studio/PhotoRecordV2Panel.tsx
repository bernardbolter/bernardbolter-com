'use client'

import Link from 'next/link'
import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'

import { StudioButton } from '@/components/studio/StudioButton'
import { depictsAlreadyLinked, wikidataSearchMessage } from '@/lib/sourcePhotos/depictsUi'
import { publishStudioSuccess, studioFetch } from '@/lib/studio/studioFetch'
import { formatNearbyDistance } from '@/lib/sourcePhotos/wikidata'

import {
  SOURCE_PHOTO_DATE_PRECISION_OPTIONS,
  SOURCE_PHOTO_HOLD_STATE_OPTIONS,
  SOURCE_PHOTO_SKY_ROOM_OPTIONS,
  SOURCE_PHOTO_USED_IN_KIND_OPTIONS,
} from '@/fields/sourcePhotoShared'

type CopyRow = {
  sourceUrl?: string | null
  institution?: string | null
  licence?: string | null
  pixelWidth?: number | null
  pixelHeight?: number | null
  note?: string | null
  isOriginal?: boolean | null
}

type UsedInRow = {
  kind: string
  url?: string | null
  date?: string | null
  note?: string | null
}

type DepictsItem = { id: number; label?: string | null; wikidataId?: string | null }

type PhotoRecordV2PanelProps = {
  photoId: number
  copies?: CopyRow[] | null
  dateFrom?: number | null
  dateTo?: number | null
  datePrecision?: string | null
  depicts?: Array<number | DepictsItem> | null
  objectLat?: number | null
  objectLng?: number | null
  skyRoom?: string | null
  conditionNotes?: string | null
  hold?: { state?: string | null; inquiryRef?: string | null; until?: string | null } | null
  usedIn?: UsedInRow[] | null
  status?: string | null
  statusReason?: string | null
  duplicates?: Array<{ id: number; title: string; distance: number }>
  onUnsaved?: () => void
}

function depictsFrom(value: PhotoRecordV2PanelProps['depicts']): DepictsItem[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => (typeof item === 'number' ? { id: item } : item))
    .filter((item): item is DepictsItem => Boolean(item?.id))
}

export const PhotoRecordV2Panel = forwardRef<PhotoRecordV2Handle, PhotoRecordV2PanelProps>(
  function PhotoRecordV2Panel(props, ref) {
  const [copies, setCopies] = useState<CopyRow[]>(props.copies ?? [])
  const [dateFrom, setDateFrom] = useState(props.dateFrom != null ? String(props.dateFrom) : '')
  const [dateTo, setDateTo] = useState(props.dateTo != null ? String(props.dateTo) : '')
  const [datePrecision, setDatePrecision] = useState(props.datePrecision ?? '')
  const [depicts, setDepicts] = useState<DepictsItem[]>(depictsFrom(props.depicts))
  const [skyRoom, setSkyRoom] = useState(props.skyRoom ?? '')
  const [conditionNotes, setConditionNotes] = useState(props.conditionNotes ?? '')
  const [holdState, setHoldState] = useState(props.hold?.state ?? 'none')
  const [inquiryRef, setInquiryRef] = useState(props.hold?.inquiryRef ?? '')
  const [until, setUntil] = useState(props.hold?.until ? String(props.hold.until).slice(0, 10) : '')
  const [usedIn, setUsedIn] = useState<UsedInRow[]>(props.usedIn ?? [])
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<Array<{ id: string; label: string; description: string | null }>>([])
  const [nearby, setNearby] = useState<Array<{ id: string; label: string; description: string | null; distanceM: number }>>([])
  const [searching, setSearching] = useState(false)
  const [nearbyLoading, setNearbyLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [searchMessage, setSearchMessage] = useState<string | null>(null)
  const [nearbyMessage, setNearbyMessage] = useState<string | null>(null)

  function alreadyLinked(wikidataId: string) {
    return depictsAlreadyLinked(depicts, wikidataId)
  }

  async function searchDepicts() {
    const q = query.trim()
    if (!q || searching) return
    setSearching(true)
    setSearchMessage(null)
    setSearchError(null)
    setSearched(true)
    try {
      const result = await studioFetch(`/api/studio/subjects/search?q=${encodeURIComponent(q)}`)
      if (!result.ok) {
        setHits([])
        setSearchError(result.expired ? result.message : wikidataSearchMessage({ ok: false, hitCount: 0 }))
        return
      }
      const nextHits = (result.data.hits as typeof hits | undefined) ?? []
      setHits(nextHits)
      setSearchMessage(wikidataSearchMessage({ ok: true, hitCount: nextHits.length }))
    } catch {
      setHits([])
      setSearchError(wikidataSearchMessage({ ok: false, hitCount: 0 }))
    } finally {
      setSearching(false)
    }
  }

  async function addDepicts(wikidataId: string) {
    setAddError(null)
    const result = await studioFetch('/api/studio/subjects/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wikidataId }),
    })
    const subject = result.data.subject as DepictsItem | undefined
    if (!result.ok || !subject?.id) {
      setAddError(result.message || 'Could not add the subject.')
      return
    }
    setDepicts((current) => (current.some((item) => item.id === subject.id) ? current : [...current, subject]))
    props.onUnsaved?.()
    publishStudioSuccess(`Added ${subject.label || subject.wikidataId || 'subject'}`)
  }

  useEffect(() => {
    if (typeof props.objectLat !== 'number' || typeof props.objectLng !== 'number') {
      setNearby([])
      setNearbyMessage(null)
      return
    }
    let cancelled = false
    setNearbyLoading(true)
    setNearbyMessage(null)
    void studioFetch(`/api/studio/subjects/nearby?lat=${props.objectLat}&lng=${props.objectLng}`)
      .then((result) => {
        if (cancelled) return
        if (!result.ok) {
          setNearby([])
          setNearbyMessage(result.expired ? result.message : "Wikidata didn't answer, try again")
          return
        }
        setNearby((result.data.hits as typeof nearby | undefined) ?? [])
      })
      .catch(() => {
        if (!cancelled) {
          setNearby([])
          setNearbyMessage("Wikidata didn't answer, try again")
        }
      })
      .finally(() => {
        if (!cancelled) setNearbyLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [props.objectLat, props.objectLng])

  useImperativeHandle(ref, () => ({
    getWrite: () => ({
      copies,
      dateFrom: dateFrom ? Number(dateFrom) : null,
      dateTo: dateTo ? Number(dateTo) : null,
      datePrecision: datePrecision || undefined,
      depicts: depicts.map((item) => item.id),
      skyRoom: skyRoom || undefined,
      conditionNotes,
      hold: {
        state: holdState,
        inquiryRef,
        until: until || null,
      },
      usedIn,
    }),
  }))

  return (
    <div className="studio-photo-v2">
      {props.duplicates && props.duplicates.length > 0 ? (
        <div className="studio-photo-note">
          <p>Possible duplicates:</p>
          <ul>
            {props.duplicates.map((item) => (
              <li key={item.id}>
                <Link href={`/studio/photos/${item.id}`}>{item.title}</Link> · distance {item.distance}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <section className="studio-photo-section">
        <h3>Copies</h3>
        {copies.map((copy, index) => (
          <div key={index} className="studio-photo-form">
            <label>
              Source URL
              <input
                value={copy.sourceUrl ?? ''}
                onChange={(event) =>
                  setCopies(copies.map((row, i) => (i === index ? { ...row, sourceUrl: event.target.value } : row)))
                }
              />
            </label>
            <label>
              Institution
              <input
                value={copy.institution ?? ''}
                onChange={(event) =>
                  setCopies(copies.map((row, i) => (i === index ? { ...row, institution: event.target.value } : row)))
                }
              />
            </label>
            <label>
              Licence
              <input
                value={copy.licence ?? ''}
                onChange={(event) =>
                  setCopies(copies.map((row, i) => (i === index ? { ...row, licence: event.target.value } : row)))
                }
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={Boolean(copy.isOriginal)}
                onChange={(event) =>
                  setCopies(
                    copies.map((row, i) => ({
                      ...row,
                      isOriginal: i === index ? event.target.checked : false,
                    })),
                  )
                }
              />
              Original copy
            </label>
          </div>
        ))}
        <StudioButton type="button" variant="secondary" onClick={() => setCopies([...copies, {}])}>
          Add copy
        </StudioButton>
      </section>

      <section className="studio-photo-section">
        <h3>Time</h3>
        <div className="studio-photo-form">
          <label>
            Date from
            <input value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
          </label>
          <label>
            Date to
            <input value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
          </label>
          <label>
            Precision
            <select value={datePrecision} onChange={(event) => setDatePrecision(event.target.value)}>
              <option value="">—</option>
              {SOURCE_PHOTO_DATE_PRECISION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="studio-photo-section">
        <h3>Depicts</h3>
        {depicts.length > 0 ? (
          <ul className="studio-depicts-chips">
            {depicts.map((item) => (
              <li key={item.id} className="studio-depicts-chip">
                <Link href={`/studio/subjects/${item.id}`}>{item.label || item.wikidataId || item.id}</Link>
                <StudioButton
                  type="button"
                  variant="danger"
                  size="small"
                  aria-label={`Remove ${item.label || item.wikidataId || item.id}`}
                  onClick={() => setDepicts(depicts.filter((row) => row.id !== item.id))}
                >
                  ×
                </StudioButton>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="studio-photo-form">
          <label>
            Search Wikidata
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void searchDepicts()
                }
              }}
            />
          </label>
          <StudioButton type="button" variant="secondary" loading={searching} onClick={() => void searchDepicts()}>
            {searching ? 'Searching…' : 'Search'}
          </StudioButton>
        </div>
        {searchError ? <p className="studio-inline-error">{searchError}</p> : null}
        {searchMessage ? <p className="studio-muted">{searchMessage}</p> : null}
        {addError ? <p className="studio-inline-error">{addError}</p> : null}
        {searched && hits.length > 0 ? (
          <ul className="studio-depicts-results">
            {hits.map((hit) => (
              <li key={hit.id}>
                <div>
                  <strong>{hit.label}</strong>
                  {hit.description ? <p>{hit.description}</p> : null}
                  <p className="studio-depicts-qid">{hit.id}</p>
                </div>
                {alreadyLinked(hit.id) ? (
                  <span>Added ✓</span>
                ) : (
                  <StudioButton type="button" variant="secondary" size="small" onClick={() => void addDepicts(hit.id)}>
                    Add
                  </StudioButton>
                )}
              </li>
            ))}
          </ul>
        ) : null}
        {typeof props.objectLat === 'number' && typeof props.objectLng === 'number' ? (
          <div className="studio-depicts-nearby">
            <h4>Nearby on Wikidata</h4>
            {nearbyLoading ? (
              <p className="studio-muted">
                <span className="studio-spinner" aria-hidden="true" /> Searching…
              </p>
            ) : null}
            {nearbyMessage ? <p className="studio-muted">{nearbyMessage}</p> : null}
            {!nearbyLoading && !nearbyMessage && nearby.length === 0 ? (
              <p className="studio-muted">Nothing found on Wikidata</p>
            ) : null}
            {nearby.length > 0 ? (
              <ul className="studio-depicts-results">
                {nearby.map((hit) => (
                  <li key={hit.id}>
                    <div>
                      <strong>{hit.label}</strong>
                      {hit.description ? <p>{hit.description}</p> : null}
                      <p className="studio-depicts-qid">
                        {hit.id} · {formatNearbyDistance(hit.distanceM)}
                      </p>
                    </div>
                    {alreadyLinked(hit.id) ? (
                      <span>Added ✓</span>
                    ) : (
                      <StudioButton type="button" variant="secondary" size="small" onClick={() => void addDepicts(hit.id)}>
                        Add
                      </StudioButton>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="studio-photo-section">
        <h3>Quality</h3>
        <div className="studio-photo-form">
          <label>
            Sky room
            <select value={skyRoom} onChange={(event) => setSkyRoom(event.target.value)}>
              <option value="">—</option>
              {SOURCE_PHOTO_SKY_ROOM_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Condition notes
            <textarea value={conditionNotes} onChange={(event) => setConditionNotes(event.target.value)} />
          </label>
        </div>
      </section>

      <section className="studio-photo-section">
        <h3>Hold</h3>
        <div className="studio-photo-form">
          <label>
            State
            <select value={holdState} onChange={(event) => setHoldState(event.target.value)}>
              {SOURCE_PHOTO_HOLD_STATE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Inquiry ref
            <input value={inquiryRef} onChange={(event) => setInquiryRef(event.target.value)} />
          </label>
          <label>
            Until
            <input type="date" value={until} onChange={(event) => setUntil(event.target.value)} />
          </label>
        </div>
      </section>

      <section className="studio-photo-section">
        <h3>Used in</h3>
        {usedIn.map((row, index) => (
          <div key={index} className="studio-photo-form">
            <label>
              Kind
              <select
                value={row.kind}
                onChange={(event) =>
                  setUsedIn(usedIn.map((item, i) => (i === index ? { ...item, kind: event.target.value } : item)))
                }
              >
                {SOURCE_PHOTO_USED_IN_KIND_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              URL
              <input
                value={row.url ?? ''}
                onChange={(event) =>
                  setUsedIn(usedIn.map((item, i) => (i === index ? { ...item, url: event.target.value } : item)))
                }
              />
            </label>
          </div>
        ))}
        <StudioButton type="button" variant="secondary" onClick={() => setUsedIn([...usedIn, { kind: 'other' }])}>
          Add use
        </StudioButton>
      </section>
    </div>
  )
})

export type PhotoRecordV2Handle = {
  getWrite: () => Record<string, unknown>
}
