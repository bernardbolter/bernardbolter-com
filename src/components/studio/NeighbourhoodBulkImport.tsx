'use client'

import { useState } from 'react'

import {
  NEIGHBOURHOOD_LEVEL_OPTIONS,
  SOURCE_PHOTO_CITY_OPTIONS,
} from '@/fields/sourcePhotoShared'

export function NeighbourhoodBulkImport() {
  const [geojson, setGeojson] = useState('')
  const [nameProperty, setNameProperty] = useState('name')
  const [level, setLevel] = useState('neighbourhood')
  const [city, setCity] = useState('berlin')
  const [preview, setPreview] = useState<Array<{ name: string; slug: string; action: string }>>([])
  const [message, setMessage] = useState<string | null>(null)

  async function run(previewOnly: boolean) {
    setMessage(null)
    let parsed: unknown
    try {
      parsed = JSON.parse(geojson)
    } catch {
      setMessage('Paste valid GeoJSON.')
      return
    }
    const response = await fetch('/api/studio/neighbourhoods/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        geojson: parsed,
        nameProperty,
        level,
        city,
        previewOnly,
      }),
    })
    const json = (await response.json()) as {
      error?: string
      preview?: Array<{ name: string; slug: string; action: string }>
      created?: number
      updated?: number
    }
    if (!response.ok) {
      setMessage(json.error || 'Import failed.')
      return
    }
    if (json.preview) setPreview(json.preview)
    if (!previewOnly) setMessage(`Created ${json.created ?? 0}, updated ${json.updated ?? 0}.`)
  }

  async function recompute() {
    const response = await fetch('/api/studio/neighbourhoods/recompute-neighbours', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ city }),
    })
    const json = (await response.json()) as { error?: string; updated?: number }
    setMessage(response.ok ? `Updated neighbours on ${json.updated ?? 0} records.` : json.error || 'Failed.')
  }

  return (
    <section>
      <h3>Bulk import</h3>
      <div className="studio-photo-form">
        <label>
          GeoJSON FeatureCollection
          <textarea value={geojson} onChange={(event) => setGeojson(event.target.value)} />
        </label>
        <label>
          Name property
          <input value={nameProperty} onChange={(event) => setNameProperty(event.target.value)} />
        </label>
        <label>
          Level
          <select value={level} onChange={(event) => setLevel(event.target.value)}>
            {NEIGHBOURHOOD_LEVEL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          City
          <select value={city} onChange={(event) => setCity(event.target.value)}>
            {SOURCE_PHOTO_CITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button type="button" onClick={() => void run(true)}>
        Preview
      </button>
      <button type="button" onClick={() => void run(false)} disabled={preview.length === 0}>
        Create or update
      </button>
      <button type="button" onClick={() => void recompute()}>
        Recompute neighbours
      </button>
      {preview.length > 0 ? (
        <ul>
          {preview.map((item) => (
            <li key={item.slug}>
              {item.action}: {item.name} ({item.slug})
            </li>
          ))}
        </ul>
      ) : null}
      {message ? <p>{message}</p> : null}
    </section>
  )
}
