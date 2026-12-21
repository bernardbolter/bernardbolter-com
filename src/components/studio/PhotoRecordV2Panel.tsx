'use client'

import Link from 'next/link'
import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'

import { depictsAlreadyLinked, wikidataSearchMessage } from '@/lib/sourcePhotos/depictsUi'
import { formatNearbyDistance } from '@/lib/sourcePhotos/wikidata'

import {
  SOURCE_PHOTO_CROP_ASPECT_OPTIONS,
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

type CropRow = {
  aspect: '1:1' | '1:2' | '2:1' | 'other'
  x: number
  y: number
  w: number
  h: number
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
  webImageUrl?: string | null
  crops?: CropRow[] | null
  onCropsChange?: (crops: CropRow[]) => void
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
  const [internalCrops, setInternalCrops] = useState<CropRow[]>(props.crops ?? [])
  const crops = props.crops ?? internalCrops
  const setCrops = (next: CropRow[] | ((current: CropRow[]) => CropRow[])) => {
    const value = typeof next === 'function' ? next(crops) : next
    if (props.onCropsChange) props.onCropsChange(value)
    else setInternalCrops(value)
  }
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
  const [aspect, setAspect] = useState<CropRow['aspect']>('1:1')
  const [message, setMessage] = useState<string | null>(null)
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
    setSearched(true)
    try {
      const response = await fetch(`/api/studio/subjects/search?q=${encodeURIComponent(q)}`)
      const json = (await response.json()) as { hits?: typeof hits; error?: string }
      if (!response.ok) {
        setHits([])
        setSearchMessage(wikidataSearchMessage({ ok: false, hitCount: 0 }))
        return
      }
      const nextHits = json.hits ?? []
      setHits(nextHits)
      setSearchMessage(wikidataSearchMessage({ ok: true, hitCount: nextHits.length }))
    } catch {
      setHits([])
      setSearchMessage(wikidataSearchMessage({ ok: false, hitCount: 0 }))
    } finally {
      setSearching(false)
    }
  }

  async function addDepicts(wikidataId: string) {
    const response = await fetch('/api/studio/subjects/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wikidataId }),
    })
    const json = (await response.json()) as { subject?: DepictsItem; error?: string }
    if (!response.ok || !json.subject) {
      setMessage(json.error || 'Could not add the subject.')
      return
    }
    setDepicts((current) =>
      current.some((item) => item.id === json.subject?.id) ? current : [...current, json.subject as DepictsItem],
    )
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
    void fetch(`/api/studio/subjects/nearby?lat=${props.objectLat}&lng=${props.objectLng}`)
      .then(async (response) => {
        const json = (await response.json()) as { hits?: typeof nearby; error?: string }
        if (cancelled) return
        if (!response.ok) {
          setNearby([])
          setNearbyMessage("Wikidata didn't answer, try again")
          return
        }
        setNearby(json.hits ?? [])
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
      crops,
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
        <button type="button" onClick={() => setCopies([...copies, {}])}>
          Add copy
        </button>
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
                <button
                  type="button"
                  aria-label={`Remove ${item.label || item.wikidataId || item.id}`}
                  onClick={() => setDepicts(depicts.filter((row) => row.id !== item.id))}
                >
                  ×
                </button>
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
          <button type="button" onClick={() => void searchDepicts()} disabled={searching}>
            {searching ? (
              <>
                <span className="studio-spinner" aria-hidden="true" /> Searching…
              </>
            ) : (
              'Search'
            )}
          </button>
        </div>
        {searchMessage ? <p className="studio-muted">{searchMessage}</p> : null}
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
                  <button type="button" onClick={() => void addDepicts(hit.id)}>
                    Add
                  </button>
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
                      <button type="button" onClick={() => void addDepicts(hit.id)}>
                        Add
                      </button>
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
          <label>
            Crop aspect
            <select value={aspect} onChange={(event) => setAspect(event.target.value as CropRow['aspect'])}>
              {SOURCE_PHOTO_CROP_ASPECT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="studio-muted">
          Draw the crop on the main image above
          {aspect ? ` (${aspect})` : ''}.
        </p>
        <ul>
          {crops.map((crop, index) => (
            <li key={index}>
              {crop.aspect} · {crop.x.toFixed(2)},{crop.y.toFixed(2)} {crop.w.toFixed(2)}×{crop.h.toFixed(2)}
              <button type="button" onClick={() => setCrops(crops.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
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
        <button type="button" onClick={() => setUsedIn([...usedIn, { kind: 'other' }])}>
          Add use
        </button>
      </section>

      {message ? <p>{message}</p> : null}
    </div>
  )
})

export type PhotoRecordV2Handle = {
  getWrite: () => Record<string, unknown>
}
