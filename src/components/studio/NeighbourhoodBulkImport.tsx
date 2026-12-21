'use client'

import { useState } from 'react'

import { StudioButton } from '@/components/studio/StudioButton'
import { publishStudioSuccess, reportStudioHttpError } from '@/lib/studio/studioFetch'
import { NEIGHBOURHOOD_LEVEL_OPTIONS } from '@/fields/sourcePhotoShared'

type CityOption = { id: number; name: string }

export function NeighbourhoodBulkImport({
  cities,
  defaultCityId,
}: {
  cities: CityOption[]
  defaultCityId?: number
}) {
  const [geojson, setGeojson] = useState('')
  const [nameProperty, setNameProperty] = useState('name')
  const [level, setLevel] = useState('neighbourhood')
  const [city, setCity] = useState(String(defaultCityId ?? cities[0]?.id ?? ''))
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
      credentials: 'include',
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
      setMessage(reportStudioHttpError(response.status, json))
      return
    }
    if (json.preview) setPreview(json.preview)
    if (!previewOnly) {
      publishStudioSuccess(`Created ${json.created ?? 0}, updated ${json.updated ?? 0}.`)
      setMessage(null)
    }
  }

  async function recompute() {
    const response = await fetch('/api/studio/neighbourhoods/recompute-neighbours', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ city }),
    })
    const json = (await response.json()) as { error?: string; updated?: number; elapsedMs?: number }
    if (response.ok) {
      publishStudioSuccess(`Updated neighbours on ${json.updated ?? 0} records in ${json.elapsedMs ?? 0} ms.`)
      setMessage(null)
      return
    }
    setMessage(reportStudioHttpError(response.status, json))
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
            {cities.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <StudioButton type="button" variant="secondary" onClick={() => void run(true)}>
        Preview
      </StudioButton>
      <StudioButton type="button" variant="primary" onClick={() => void run(false)} disabled={preview.length === 0}>
        Create or update
      </StudioButton>
      <StudioButton type="button" variant="secondary" onClick={() => void recompute()}>
        Recompute neighbours
      </StudioButton>
      {preview.length > 0 ? (
        <ul>
          {preview.map((item) => (
            <li key={item.slug}>
              {item.action}: {item.name} ({item.slug})
            </li>
          ))}
        </ul>
      ) : null}
      {message ? <p className="studio-inline-error">{message}</p> : null}
    </section>
  )
}
