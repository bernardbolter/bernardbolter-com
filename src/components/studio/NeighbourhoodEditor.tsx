'use client'

import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'

import 'leaflet/dist/leaflet.css'

import { SOURCE_PHOTO_CITY_OPTIONS } from '@/fields/sourcePhotoShared'
import { parseGeoJsonBoundary } from '@/lib/sourcePhotos/geo'

const MapContainer = dynamic(() => import('react-leaflet').then((mod) => mod.MapContainer), {
  ssr: false,
})
const TileLayer = dynamic(() => import('react-leaflet').then((mod) => mod.TileLayer), {
  ssr: false,
})
const GeoJSON = dynamic(() => import('react-leaflet').then((mod) => mod.GeoJSON), { ssr: false })

type NeighbourhoodEditorProps = {
  neighbourhood?: {
    id: number
    name?: string | null
    slug?: string | null
    city?: string | null
    intro?: string | null
    published?: boolean | null
    video?: number | { id: number } | null
    boundary?: unknown
  }
  counts?: { photos: number; paintings: number }
}

export function NeighbourhoodEditor({ neighbourhood, counts }: NeighbourhoodEditorProps) {
  const router = useRouter()
  const [form, setForm] = useState({
    name: typeof neighbourhood?.name === 'string' ? neighbourhood.name : '',
    slug: neighbourhood?.slug ?? '',
    city: neighbourhood?.city ?? 'berlin',
    intro: typeof neighbourhood?.intro === 'string' ? neighbourhood.intro : '',
    published: Boolean(neighbourhood?.published),
    videoId: typeof neighbourhood?.video === 'number' ? String(neighbourhood.video) : '',
    boundaryText: neighbourhood?.boundary ? JSON.stringify(neighbourhood.boundary, null, 2) : '',
  })
  const [message, setMessage] = useState<string | null>(null)
  const [inside, setInside] = useState(counts ?? null)

  const preview = useMemo(() => {
    try {
      return parseGeoJsonBoundary(JSON.parse(form.boundaryText))
    } catch {
      return null
    }
  }, [form.boundaryText])

  async function save() {
    setMessage(null)
    const payload = {
      name: form.name,
      slug: form.slug,
      city: form.city,
      intro: form.intro,
      published: form.published,
      video: form.videoId.trim() ? Number(form.videoId) : null,
      boundaryText: form.boundaryText,
    }
    const response = await fetch(
      neighbourhood ? `/api/studio/neighbourhoods/${neighbourhood.id}` : '/api/studio/neighbourhoods',
      {
        method: neighbourhood ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    )
    const json = (await response.json()) as {
      id?: number
      error?: string
      counts?: { photos: number; paintings: number }
    }
    if (!response.ok) {
      setMessage(json.error || 'Save failed.')
      return
    }
    if (json.counts) setInside(json.counts)
    if (!neighbourhood && json.id) router.push(`/studio/neighbourhoods/${json.id}`)
    else setMessage('Saved.')
  }

  async function reassign() {
    if (!neighbourhood) return
    const response = await fetch(`/api/studio/neighbourhoods/${neighbourhood.id}/reassign`, {
      method: 'POST',
    })
    const json = (await response.json()) as { updated?: number; error?: string }
    setMessage(response.ok ? `Re-assigned ${json.updated ?? 0} photos.` : json.error || 'Re-assign failed.')
  }

  return (
    <div className="studio-neighbourhood-editor">
      <label>
        Name
        <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
      </label>
      <label>
        Slug
        <input value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} />
      </label>
      <label>
        City
        <select value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })}>
          {SOURCE_PHOTO_CITY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Intro
        <input value={form.intro} onChange={(event) => setForm({ ...form, intro: event.target.value })} />
      </label>
      <label>
        <input
          type="checkbox"
          checked={form.published}
          onChange={(event) => setForm({ ...form, published: event.target.checked })}
        />
        Published
      </label>
      <label>
        Video media id
        <input value={form.videoId} onChange={(event) => setForm({ ...form, videoId: event.target.value })} />
      </label>
      <label>
        Boundary GeoJSON
        <textarea
          rows={10}
          value={form.boundaryText}
          onChange={(event) => setForm({ ...form, boundaryText: event.target.value })}
        />
      </label>
      {preview ? (
        <div className="studio-location-map__canvas">
          <MapContainer center={[52.52, 13.405]} zoom={12} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              attribution="&copy; OpenStreetMap"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <GeoJSON data={preview as never} style={{ color: '#1a3a52', weight: 2, fillOpacity: 0.12 }} />
          </MapContainer>
        </div>
      ) : (
        <p className="studio-muted">Paste a Polygon or MultiPolygon to preview the boundary.</p>
      )}
      {inside ? (
        <p>
          {inside.photos} photos and {inside.paintings} paintings fall inside this boundary.
        </p>
      ) : null}
      <button type="button" onClick={() => void save()}>
        Save
      </button>
      {neighbourhood ? (
        <button type="button" onClick={() => void reassign()}>
          Re-assign photos
        </button>
      ) : null}
      {message ? <p>{message}</p> : null}
    </div>
  )
}
