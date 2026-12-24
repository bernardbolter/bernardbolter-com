'use client'

import { useEffect, useMemo, useState } from 'react'

import { StudioButton } from '@/components/studio/StudioButton'
import { HOLIDAYS } from '@/lib/is/holidays'
import { WEEKDAYS, type Weekday } from '@/lib/is/types'
import { studioFetch } from '@/lib/studio/studioFetch'

type Painting = { id: number; slug: string; title: string }
type Place = { id: number; name: string; slug: string; level?: string | null }
type Moment = {
  id: number
  name?: string | { en?: string; de?: string }
  slug?: string
  description?: string
  sentenceCount?: number
  days?: Weekday[]
  timeRanges?: Array<{ from: string; to: string }>
  dateRanges?: Array<{ fromMonth: number; fromDay: number; toMonth: number; toDay: number }>
  dates?: Array<{ date?: string }>
  holidays?: string[]
  light?: string
  places?: number[]
  specialDay?: boolean
  note?: string
}
type Line = {
  id: number
  textEn?: string
  textDe?: string
  active?: boolean
  places?: number[]
  artworks?: number[]
  moments?: number[]
  onlyDays?: Weekday[]
  light?: string
  howOften?: string
  warnings?: string[]
}

type Snapshot = {
  paintings: Painting[]
  lines: Line[]
  moments: Moment[]
  places: Place[]
  templates: Record<string, unknown>
}

const SENTENCE_FIELDS = [
  ['openingLight', 'Opening when light'],
  ['openingDark', 'Opening when dark'],
  ['yearsSince', 'Years since the photograph'],
  ['yearsSinceExact', 'Years, months and days'],
  ['statusAvailable', 'Available'],
  ['statusSold', 'Sold'],
  ['statusSoldAgain', 'Sold, and can be painted again'],
] as const

function momentName(moment: Moment): string {
  if (typeof moment.name === 'string') return moment.name
  return moment.name?.en || moment.slug || `Moment ${moment.id}`
}

function todayParts() {
  const now = new Date()
  const date = now.toISOString().slice(0, 10)
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return { date, time }
}

type MomentForm = {
  name: string
  nameDe: string
  note: string
  days: Weekday[]
  timeRanges: Array<{ from: string; to: string }>
  dateRanges: Array<{ fromMonth: number; fromDay: number; toMonth: number; toDay: number }>
  dates: string[]
  holidays: string[]
  light: string
  places: number[]
  specialDay: boolean
}

function emptyMomentForm(): MomentForm {
  return {
    name: '',
    nameDe: '',
    note: '',
    days: [],
    timeRanges: [],
    dateRanges: [],
    dates: [],
    holidays: [],
    light: 'any',
    places: [],
    specialDay: false,
  }
}

function formFromMoment(moment: Moment): MomentForm {
  return {
    name: momentName(moment),
    nameDe: typeof moment.name === 'object' ? moment.name?.de ?? '' : '',
    note: moment.note ?? '',
    days: moment.days ?? [],
    timeRanges: moment.timeRanges ?? [],
    dateRanges: moment.dateRanges ?? [],
    dates: (moment.dates ?? []).map((row) => String(row.date ?? '').slice(0, 10)).filter(Boolean),
    holidays: moment.holidays ?? [],
    light: moment.light ?? 'any',
    places: (moment.places ?? []).map(Number),
    specialDay: moment.specialDay === true,
  }
}

function momentPayload(form: MomentForm) {
  return {
    name: form.name.trim(),
    note: form.note,
    days: form.days,
    timeRanges: form.timeRanges.filter((range) => range.from && range.to),
    dateRanges: form.dateRanges,
    dates: form.dates.filter(Boolean).map((date) => ({ date })),
    holidays: form.holidays,
    light: form.light,
    places: form.places,
    specialDay: form.specialDay,
  }
}

export function IsTab() {
  const [data, setData] = useState<Snapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [slug, setSlug] = useState('hallesches-tor-1894')
  const [{ date, time }, setWhen] = useState(todayParts)
  const [locale, setLocale] = useState<'en' | 'de'>('en')
  const [preview, setPreview] = useState<Record<string, unknown> | null>(null)
  const [placeFilter, setPlaceFilter] = useState('')
  const [momentFilter, setMomentFilter] = useState('')
  const [dayFilter, setDayFilter] = useState('')
  const [missingDe, setMissingDe] = useState(false)
  const [offOnly, setOffOnly] = useState(false)
  const [box, setBox] = useState<{ placeId: string; momentId: string } | null>(null)
  const [addText, setAddText] = useState('')
  const [addPlace, setAddPlace] = useState('')
  const [addMoment, setAddMoment] = useState('')
  const [addMore, setAddMore] = useState(false)
  const [onlyDays, setOnlyDays] = useState<Weekday[]>([])
  const [light, setLight] = useState('any')
  const [howOften, setHowOften] = useState('normal')
  const [spot, setSpot] = useState('')
  const [momentForm, setMomentForm] = useState(emptyMomentForm)
  const [editingMomentId, setEditingMomentId] = useState<number | null>(null)
  const [sentenceLocale, setSentenceLocale] = useState<'en' | 'de'>('en')
  const [sentenceDraft, setSentenceDraft] = useState<Record<string, string>>({})

  async function reload() {
    const result = await studioFetch('/api/studio/is')
    if (!result.ok) {
      setError(result.message)
      return
    }
    const snapshot = result.data as unknown as Snapshot
    setData(snapshot)
    setError(null)
    const templates = snapshot.templates ?? {}
    const next: Record<string, string> = {}
    for (const [key] of SENTENCE_FIELDS) {
      const value = templates[key]
      if (typeof value === 'string') next[key] = value
      else if (value && typeof value === 'object') {
        next[key] = String((value as Record<string, string>)[sentenceLocale] ?? '')
      }
    }
    setSentenceDraft(next)
  }

  useEffect(() => {
    void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function runPreview(notId?: unknown) {
    const result = await studioFetch('/api/studio/is/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug,
        date,
        time,
        locale,
        seed: String(Date.now()),
        notId: notId ?? null,
      }),
    })
    if (result.ok) setPreview(result.data)
  }

  const filteredLines = useMemo(() => {
    if (!data) return []
    return data.lines.filter((line) => {
      if (placeFilter && !(line.places ?? []).map(String).includes(placeFilter) && placeFilter !== 'anywhere') {
        if (placeFilter === 'anywhere') {
          if ((line.places ?? []).length > 0) return false
        } else return false
      }
      if (placeFilter === 'anywhere' && (line.places ?? []).length > 0) return false
      if (momentFilter && !(line.moments ?? []).map(String).includes(momentFilter)) return false
      if (dayFilter && !(line.onlyDays ?? []).includes(dayFilter as Weekday)) return false
      if (missingDe && line.textDe?.trim()) return false
      if (offOnly && line.active !== false) return false
      return true
    })
  }, [data, placeFilter, momentFilter, dayFilter, missingDe, offOnly])

  if (error) return <p className="studio-muted">{error}. Run the schema script on a throwaway database first.</p>
  if (!data) return <p className="studio-muted">Loading Is…</p>

  const assembled = (preview?.assembled ?? null) as
    | { opening?: string | null; years?: string | null; now?: string | null; status?: string | null }
    | null
  const candidates = (preview?.candidates ?? []) as Array<{ id: number; text: string; chance: number }>

  return (
    <div className="studio-is">
      <section className="studio-is__section">
        <h2>Preview</h2>
        <div className="studio-is__row">
          <label>
            Painting
            <select value={slug} onChange={(event) => setSlug(event.target.value)}>
              {data.paintings.map((painting) => (
                <option key={painting.id} value={painting.slug}>
                  {painting.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input type="date" value={date} onChange={(event) => setWhen((prev) => ({ ...prev, date: event.target.value }))} />
          </label>
          <label>
            Time
            <input type="time" value={time} onChange={(event) => setWhen((prev) => ({ ...prev, time: event.target.value }))} />
          </label>
          <StudioButton type="button" onClick={() => setWhen(todayParts())}>
            Now
          </StudioButton>
          <label>
            Language
            <select value={locale} onChange={(event) => setLocale(event.target.value as 'en' | 'de')}>
              <option value="en">English</option>
              <option value="de">German</option>
            </select>
          </label>
          <StudioButton type="button" variant="primary" onClick={() => void runPreview()}>
            Show
          </StudioButton>
        </div>
        {assembled ? (
          <div className="studio-is__preview">
            {assembled.opening ? <p>{assembled.opening}</p> : null}
            {assembled.years ? <p>{assembled.years}</p> : null}
            {assembled.now ? <p>{assembled.now}</p> : null}
            {assembled.status ? <p>{assembled.status}</p> : null}
            <StudioButton type="button" onClick={() => void runPreview(preview?.lineId)}>
              Try another
            </StudioButton>
            <ul>
              {candidates.map((candidate) => (
                <li key={candidate.id}>
                  {candidate.chance}% — {candidate.text}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="studio-is__section">
        <h2>Sentences</h2>
        <div className="studio-is__row">
          <select value={placeFilter} onChange={(event) => setPlaceFilter(event.target.value)}>
            <option value="">All places</option>
            <option value="anywhere">Anywhere</option>
            {data.places.map((place) => (
              <option key={place.id} value={String(place.id)}>
                {place.name}
              </option>
            ))}
          </select>
          <select value={momentFilter} onChange={(event) => setMomentFilter(event.target.value)}>
            <option value="">All moments</option>
            {data.moments.map((moment) => (
              <option key={moment.id} value={String(moment.id)}>
                {momentName(moment)}
              </option>
            ))}
          </select>
          <select value={dayFilter} onChange={(event) => setDayFilter(event.target.value)}>
            <option value="">Any day</option>
            {WEEKDAYS.map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </select>
          <label>
            <input type="checkbox" checked={missingDe} onChange={(event) => setMissingDe(event.target.checked)} /> Missing German
          </label>
          <label>
            <input type="checkbox" checked={offOnly} onChange={(event) => setOffOnly(event.target.checked)} /> Switched off
          </label>
        </div>
        <div className="studio-is__grid-wrap">
          <table className="studio-is__grid">
            <thead>
              <tr>
                <th>Place</th>
                <th>Any time</th>
                {data.moments.map((moment) => (
                  <th key={moment.id}>{momentName(moment)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[{ id: 'anywhere', name: 'Anywhere' }, ...data.places].map((place) => (
                <tr key={place.id}>
                  <th>{place.name}</th>
                  {['', ...data.moments.map((moment) => String(moment.id))].map((momentId) => {
                    const count = data.lines.filter((line) => {
                      const places = (line.places ?? []).map(String)
                      const moments = (line.moments ?? []).map(String)
                      const placeOk = place.id === 'anywhere' ? places.length === 0 : places.includes(String(place.id))
                      const momentOk = momentId === '' ? moments.length === 0 : moments.includes(momentId)
                      return placeOk && momentOk
                    }).length
                    return (
                      <td key={`${place.id}-${momentId}`}>
                        <button
                          type="button"
                          className={count === 0 ? 'studio-is__empty' : undefined}
                          onClick={() => {
                            setBox({ placeId: String(place.id), momentId })
                            setAddPlace(place.id === 'anywhere' ? '' : String(place.id))
                            setAddMoment(momentId)
                          }}
                        >
                          {count}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {box ? (
          <ul>
            {data.lines
              .filter((line) => {
                const places = (line.places ?? []).map(String)
                const moments = (line.moments ?? []).map(String)
                const placeOk = box.placeId === 'anywhere' ? places.length === 0 : places.includes(box.placeId)
                const momentOk = box.momentId === '' ? moments.length === 0 : moments.includes(box.momentId)
                return placeOk && momentOk
              })
              .map((line) => (
                <li key={line.id}>
                  {line.textEn}
                  {line.warnings?.length ? <em> {line.warnings.join(' ')}</em> : null}
                </li>
              ))}
          </ul>
        ) : null}
        <ul className="studio-is__list">
          {filteredLines.map((line) => (
            <li key={line.id}>
              <strong>{line.textEn}</strong>
              {line.textDe ? <span> / {line.textDe}</span> : <span className="studio-muted"> missing German</span>}
              {line.active === false ? <span> (off)</span> : null}
              {line.warnings?.map((warning) => (
                <p key={warning} className="studio-is__warn">
                  {warning}
                </p>
              ))}
            </li>
          ))}
        </ul>
      </section>

      <section className="studio-is__section">
        <h2>Add</h2>
        <textarea
          rows={4}
          value={addText}
          onChange={(event) => setAddText(event.target.value)}
          placeholder="One sentence, or several, one per line"
        />
        <div className="studio-is__row">
          <select value={addPlace} onChange={(event) => setAddPlace(event.target.value)}>
            <option value="">Anywhere</option>
            {data.places.map((place) => (
              <option key={place.id} value={String(place.id)}>
                {place.name}
              </option>
            ))}
          </select>
          <select value={addMoment} onChange={(event) => setAddMoment(event.target.value)}>
            <option value="">Any time</option>
            {data.moments.map((moment) => (
              <option key={moment.id} value={String(moment.id)}>
                {momentName(moment)}
              </option>
            ))}
          </select>
          <StudioButton type="button" onClick={() => setAddMore((value) => !value)}>
            More
          </StudioButton>
        </div>
        {addMore ? (
          <div className="studio-is__row">
            {WEEKDAYS.map((day) => (
              <label key={day}>
                <input
                  type="checkbox"
                  checked={onlyDays.includes(day)}
                  onChange={(event) =>
                    setOnlyDays((prev) => (event.target.checked ? [...prev, day] : prev.filter((item) => item !== day)))
                  }
                />
                {day}
              </label>
            ))}
            <select value={light} onChange={(event) => setLight(event.target.value)}>
              <option value="any">Any light</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
            <select value={howOften} onChange={(event) => setHowOften(event.target.value)}>
              <option value="often">Often</option>
              <option value="normal">Normal</option>
              <option value="rare">Rare</option>
            </select>
            <select value={spot} onChange={(event) => setSpot(event.target.value)}>
              <option value="">No specific painting</option>
              {data.paintings.map((painting) => (
                <option key={painting.id} value={String(painting.id)}>
                  {painting.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <StudioButton
          type="button"
          variant="primary"
          onClick={async () => {
            const result = await studioFetch('/api/studio/is/lines', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                lines: addText.split('\n'),
                places: addPlace ? [Number(addPlace)] : [],
                moments: addMoment ? [Number(addMoment)] : [],
                artworks: spot ? [Number(spot)] : [],
                onlyDays,
                light,
                howOften,
              }),
            })
            if (result.ok) {
              setAddText('')
              await reload()
            }
          }}
        >
          Save sentences
        </StudioButton>
      </section>

      <section className="studio-is__section">
        <h2>Moments</h2>
        <ul className="studio-is__list">
          {data.moments.map((moment) => (
            <li key={moment.id}>
              <strong>{momentName(moment)}</strong> — {moment.description} ({moment.sentenceCount} sentences)
              <StudioButton
                type="button"
                size="small"
                onClick={() => {
                  setEditingMomentId(moment.id)
                  setMomentForm(formFromMoment(moment))
                }}
              >
                Edit
              </StudioButton>
              <StudioButton
                type="button"
                size="small"
                variant="danger"
                disabled={(moment.sentenceCount ?? 0) > 0}
                onClick={async () => {
                  const result = await studioFetch(`/api/studio/is/moments/${moment.id}`, { method: 'DELETE' })
                  if (result.ok) await reload()
                  else setError(result.message)
                }}
              >
                Delete
              </StudioButton>
            </li>
          ))}
        </ul>
        <div className="studio-is__moment-form">
          <label>
            Name
            <input
              value={momentForm.name}
              onChange={(event) => setMomentForm((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="Moment name"
            />
          </label>
          <label>
            German name
            <input
              value={momentForm.nameDe}
              onChange={(event) => setMomentForm((prev) => ({ ...prev, nameDe: event.target.value }))}
            />
          </label>
          <label>
            Note
            <input
              value={momentForm.note}
              onChange={(event) => setMomentForm((prev) => ({ ...prev, note: event.target.value }))}
            />
          </label>
          <div className="studio-is__row">
            {WEEKDAYS.map((day) => (
              <label key={day}>
                <input
                  type="checkbox"
                  checked={momentForm.days.includes(day)}
                  onChange={(event) =>
                    setMomentForm((prev) => ({
                      ...prev,
                      days: event.target.checked ? [...prev.days, day] : prev.days.filter((item) => item !== day),
                    }))
                  }
                />
                {day}
              </label>
            ))}
          </div>
          {momentForm.timeRanges.map((range, index) => (
            <div className="studio-is__row" key={`time-${index}`}>
              <input
                type="time"
                value={range.from}
                onChange={(event) =>
                  setMomentForm((prev) => ({
                    ...prev,
                    timeRanges: prev.timeRanges.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, from: event.target.value } : item,
                    ),
                  }))
                }
              />
              <input
                type="time"
                value={range.to}
                onChange={(event) =>
                  setMomentForm((prev) => ({
                    ...prev,
                    timeRanges: prev.timeRanges.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, to: event.target.value } : item,
                    ),
                  }))
                }
              />
            </div>
          ))}
          <StudioButton
            type="button"
            size="small"
            onClick={() =>
              setMomentForm((prev) => ({ ...prev, timeRanges: [...prev.timeRanges, { from: '07:00', to: '09:30' }] }))
            }
          >
            Add time range
          </StudioButton>
          {momentForm.dateRanges.map((range, index) => (
            <div className="studio-is__row" key={`date-range-${index}`}>
              <input
                type="number"
                min={1}
                max={12}
                value={range.fromMonth}
                onChange={(event) =>
                  setMomentForm((prev) => ({
                    ...prev,
                    dateRanges: prev.dateRanges.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, fromMonth: Number(event.target.value) } : item,
                    ),
                  }))
                }
              />
              <input
                type="number"
                min={1}
                max={31}
                value={range.fromDay}
                onChange={(event) =>
                  setMomentForm((prev) => ({
                    ...prev,
                    dateRanges: prev.dateRanges.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, fromDay: Number(event.target.value) } : item,
                    ),
                  }))
                }
              />
              <input
                type="number"
                min={1}
                max={12}
                value={range.toMonth}
                onChange={(event) =>
                  setMomentForm((prev) => ({
                    ...prev,
                    dateRanges: prev.dateRanges.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, toMonth: Number(event.target.value) } : item,
                    ),
                  }))
                }
              />
              <input
                type="number"
                min={1}
                max={31}
                value={range.toDay}
                onChange={(event) =>
                  setMomentForm((prev) => ({
                    ...prev,
                    dateRanges: prev.dateRanges.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, toDay: Number(event.target.value) } : item,
                    ),
                  }))
                }
              />
            </div>
          ))}
          <StudioButton
            type="button"
            size="small"
            onClick={() =>
              setMomentForm((prev) => ({
                ...prev,
                dateRanges: [...prev.dateRanges, { fromMonth: 12, fromDay: 1, toMonth: 12, toDay: 26 }],
              }))
            }
          >
            Add date range
          </StudioButton>
          {momentForm.dates.map((date, index) => (
            <input
              key={`exact-${index}`}
              type="date"
              value={date}
              onChange={(event) =>
                setMomentForm((prev) => ({
                  ...prev,
                  dates: prev.dates.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)),
                }))
              }
            />
          ))}
          <StudioButton
            type="button"
            size="small"
            onClick={() => setMomentForm((prev) => ({ ...prev, dates: [...prev.dates, ''] }))}
          >
            Add exact date
          </StudioButton>
          <label>
            Holidays
            <select
              multiple
              value={momentForm.holidays}
              onChange={(event) =>
                setMomentForm((prev) => ({
                  ...prev,
                  holidays: Array.from(event.target.selectedOptions).map((option) => option.value),
                }))
              }
            >
              {HOLIDAYS.map((holiday) => (
                <option key={holiday.key} value={holiday.key}>
                  {holiday.name.en} ({holiday.place})
                </option>
              ))}
            </select>
          </label>
          <label>
            Light
            <select
              value={momentForm.light}
              onChange={(event) => setMomentForm((prev) => ({ ...prev, light: event.target.value }))}
            >
              <option value="any">Any</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label>
            Places
            <select
              multiple
              value={momentForm.places.map(String)}
              onChange={(event) =>
                setMomentForm((prev) => ({
                  ...prev,
                  places: Array.from(event.target.selectedOptions).map((option) => Number(option.value)),
                }))
              }
            >
              {data.places.map((place) => (
                <option key={place.id} value={String(place.id)}>
                  {place.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={momentForm.specialDay}
              onChange={(event) => setMomentForm((prev) => ({ ...prev, specialDay: event.target.checked }))}
            />
            Special day
          </label>
          <div className="studio-is__row">
            <StudioButton
              type="button"
              variant="primary"
              onClick={async () => {
                if (!momentForm.name.trim()) return
                const payload = momentPayload(momentForm)
                if (editingMomentId) {
                  await studioFetch(`/api/studio/is/moments/${editingMomentId}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                  })
                  if (momentForm.nameDe.trim()) {
                    await studioFetch(`/api/studio/is/moments/${editingMomentId}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ name: momentForm.nameDe.trim(), locale: 'de' }),
                    })
                  }
                } else {
                  const created = await studioFetch('/api/studio/is/moments', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                  })
                  const id = created.ok ? (created.data as { id?: number }).id : null
                  if (id && momentForm.nameDe.trim()) {
                    await studioFetch(`/api/studio/is/moments/${id}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ name: momentForm.nameDe.trim(), locale: 'de' }),
                    })
                  }
                }
                setEditingMomentId(null)
                setMomentForm(emptyMomentForm())
                await reload()
              }}
            >
              {editingMomentId ? 'Save moment' : 'Add moment'}
            </StudioButton>
            {editingMomentId ? (
              <StudioButton
                type="button"
                onClick={() => {
                  setEditingMomentId(null)
                  setMomentForm(emptyMomentForm())
                }}
              >
                Cancel
              </StudioButton>
            ) : null}
          </div>
        </div>
      </section>

      <section className="studio-is__section">
        <h2>Fixed sentences</h2>
        <select
          value={sentenceLocale}
          onChange={(event) => {
            const nextLocale = event.target.value as 'en' | 'de'
            setSentenceLocale(nextLocale)
            const next: Record<string, string> = {}
            for (const [key] of SENTENCE_FIELDS) {
              const value = data.templates[key]
              if (typeof value === 'string') next[key] = value
              else if (value && typeof value === 'object') next[key] = String((value as Record<string, string>)[nextLocale] ?? '')
            }
            setSentenceDraft(next)
          }}
        >
          <option value="en">English</option>
          <option value="de">German</option>
        </select>
        {SENTENCE_FIELDS.map(([key, label]) => (
          <label key={key} className="studio-is__sentence">
            {label}
            <input
              value={sentenceDraft[key] ?? ''}
              onChange={(event) => setSentenceDraft((prev) => ({ ...prev, [key]: event.target.value }))}
            />
          </label>
        ))}
        <StudioButton
          type="button"
          variant="primary"
          onClick={async () => {
            const result = await studioFetch('/api/studio/is/sentences', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...sentenceDraft, locale: sentenceLocale }),
            })
            if (result.ok) {
              await reload()
              await runPreview()
            }
          }}
        >
          Save fixed sentences
        </StudioButton>
      </section>
    </div>
  )
}
