'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'

import 'leaflet/dist/leaflet.css'

import { StudioButton } from '@/components/studio/StudioButton'
import { publishStudioSuccess, reportStudioHttpError } from '@/lib/studio/studioFetch'
import { NEIGHBOURHOOD_RELEASE_STATE_OPTIONS } from '@/fields/sourcePhotoShared'
import { parseGeoJsonBoundary } from '@/lib/sourcePhotos/geo'

const MapContainer = dynamic(() => import('react-leaflet').then((mod) => mod.MapContainer), {
  ssr: false,
})
const TileLayer = dynamic(() => import('react-leaflet').then((mod) => mod.TileLayer), {
  ssr: false,
})
const GeoJSON = dynamic(() => import('react-leaflet').then((mod) => mod.GeoJSON), { ssr: false })
const Marker = dynamic(() => import('react-leaflet').then((mod) => mod.Marker), { ssr: false })

type CityOption = { id: number; name: string }

type NeighbourhoodEditorProps = {
  cities?: CityOption[]
  defaultCityId?: number
  neighbourhood?: {
    id: number
    name?: string | null
    slug?: string | null
    city?: number | { id: number } | string | null
    intro?: string | null
    published?: boolean | null
    video?: number | { id: number } | null
    boundary?: unknown
    aliases?: Array<{ alias?: string | null }> | null
    releaseState?: string | null
    sourceName?: string | null
    sourceUrl?: string | null
    licence?: string | null
    attribution?: string | null
    centroidLat?: number | null
    centroidLng?: number | null
  }
  counts?: { photos: number; paintings: number }
  photos?: Array<{
    id: number
    title?: string | null
    status?: string | null
    objectLat?: number | null
    objectLng?: number | null
  }>
  photosByStatus?: Record<string, Array<{ id: number; title?: string | null }>>
  paintings?: Array<{ id: number; title?: string | null }>
  neighbours?: Array<{ id: number; name?: string | null }>
}

function cityIdOf(
  value: string | number | { id: number } | null | undefined,
  fallback?: number,
) {
  if (typeof value === 'number') return String(value)
  if (value && typeof value === 'object' && 'id' in value) return String(value.id)
  if (typeof value === 'string' && /^\d+$/.test(value)) return value
  return fallback != null ? String(fallback) : ''
}

export function NeighbourhoodEditor({
  cities = [],
  defaultCityId,
  neighbourhood,
  counts,
  photos = [],
  photosByStatus,
  paintings = [],
  neighbours = [],
}: NeighbourhoodEditorProps) {
  const router = useRouter()
  const [form, setForm] = useState({
    name: typeof neighbourhood?.name === 'string' ? neighbourhood.name : '',
    slug: neighbourhood?.slug ?? '',
    city: cityIdOf(neighbourhood?.city, defaultCityId),
    intro: typeof neighbourhood?.intro === 'string' ? neighbourhood.intro : '',
    published: Boolean(neighbourhood?.published),
    videoId: typeof neighbourhood?.video === 'number' ? String(neighbourhood.video) : '',
    boundaryText: neighbourhood?.boundary ? JSON.stringify(neighbourhood.boundary, null, 2) : '',
    aliases: (neighbourhood?.aliases ?? []).map((row) => row.alias ?? '').filter(Boolean).join(', '),
    releaseState: neighbourhood?.releaseState ?? 'researching',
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
      city: Number(form.city),
      intro: form.intro,
      published: form.published,
      video: form.videoId.trim() ? Number(form.videoId) : null,
      boundaryText: form.boundaryText,
      aliases: form.aliases.split(',').map((item) => item.trim()).filter(Boolean),
      releaseState: form.releaseState,
    }
    const response = await fetch(
      neighbourhood ? `/api/studio/neighbourhoods/${neighbourhood.id}` : '/api/studio/neighbourhoods',
      {
        method: neighbourhood ? 'PATCH' : 'POST',
        credentials: 'include',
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
      setMessage(reportStudioHttpError(response.status, json))
      return
    }
    if (json.counts) setInside(json.counts)
    if (!neighbourhood && json.id) router.push(`/studio/neighbourhoods/${json.id}`)
    else {
      publishStudioSuccess('Saved.')
      setMessage(null)
    }
  }

  async function reassign() {
    if (!neighbourhood) return
    const response = await fetch(`/api/studio/neighbourhoods/${neighbourhood.id}/reassign`, {
      method: 'POST',
      credentials: 'include',
    })
    const json = (await response.json()) as { updated?: number; error?: string }
    if (response.ok) {
      publishStudioSuccess(`Re-assigned ${json.updated ?? 0} photos.`)
      setMessage(null)
      return
    }
    setMessage(reportStudioHttpError(response.status, json))
  }

  const centre: [number, number] = [
    neighbourhood?.centroidLat ?? 52.52,
    neighbourhood?.centroidLng ?? 13.405,
  ]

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
          {cities.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Intro
        <input value={form.intro} onChange={(event) => setForm({ ...form, intro: event.target.value })} />
      </label>
      <label>
        Aliases
        <input
          value={form.aliases}
          onChange={(event) => setForm({ ...form, aliases: event.target.value })}
          placeholder="Comma-separated"
        />
      </label>
      <label>
        Release state
        <select
          value={form.releaseState}
          onChange={(event) => setForm({ ...form, releaseState: event.target.value })}
        >
          {NEIGHBOURHOOD_RELEASE_STATE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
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
      {neighbourhood?.sourceName || neighbourhood?.attribution ? (
        <p className="studio-muted">
          Source: {neighbourhood.sourceName ?? '—'}
          {neighbourhood.licence ? ` · ${neighbourhood.licence}` : ''}
          {neighbourhood.attribution ? ` · ${neighbourhood.attribution}` : ''}
          {neighbourhood.sourceUrl ? (
            <>
              {' '}
              <a href={neighbourhood.sourceUrl}>{neighbourhood.sourceUrl}</a>
            </>
          ) : null}
        </p>
      ) : null}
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
          <MapContainer center={centre} zoom={13} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              attribution="&copy; OpenStreetMap"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <GeoJSON data={preview as never} style={{ color: '#1a3a52', weight: 2, fillOpacity: 0.12 }} />
            {photos.map((photo) =>
              typeof photo.objectLat === 'number' && typeof photo.objectLng === 'number' ? (
                <Marker key={photo.id} position={[photo.objectLat, photo.objectLng]} />
              ) : null,
            )}
          </MapContainer>
        </div>
      ) : (
        <p className="studio-muted">Paste a Polygon or MultiPolygon to preview the boundary.</p>
      )}
      {inside ? (
        <p>
          {inside.photos} photos and {inside.paintings} paintings through their main photo.
        </p>
      ) : null}
      {photosByStatus
        ? Object.entries(photosByStatus).map(([status, items]) => (
            <div key={status}>
              <h3>{status}</h3>
              <ul>
                {items.map((photo) => (
                  <li key={photo.id}>
                    <Link href={`/studio/photos/${photo.id}`}>{photo.title || `Photo ${photo.id}`}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))
        : null}
      {paintings.length > 0 ? (
        <div>
          <h3>Paintings</h3>
          <ul>
            {paintings.map((painting) => (
              <li key={painting.id}>
                <Link href={`/studio/paintings/${painting.id}`}>{painting.title || `Painting ${painting.id}`}</Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {neighbours.length > 0 ? (
        <div>
          <h3>Neighbours</h3>
          <ul>
            {neighbours.map((item) => (
              <li key={item.id}>
                <Link href={`/studio/neighbourhoods/${item.id}`}>{item.name || `Neighbourhood ${item.id}`}</Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <StudioButton type="button" variant="primary" onClick={() => void save()}>
        Save
      </StudioButton>
      {neighbourhood ? (
        <StudioButton type="button" variant="secondary" onClick={() => void reassign()}>
          Re-assign photos
        </StudioButton>
      ) : null}
      {message ? <p className="studio-inline-error">{message}</p> : null}
    </div>
  )
}
