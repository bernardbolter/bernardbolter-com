'use client'

import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import 'leaflet/dist/leaflet.css'

const MapContainer = dynamic(() => import('react-leaflet').then((mod) => mod.MapContainer), {
  ssr: false,
})
const TileLayer = dynamic(() => import('react-leaflet').then((mod) => mod.TileLayer), {
  ssr: false,
})
const GeoJSON = dynamic(() => import('react-leaflet').then((mod) => mod.GeoJSON), { ssr: false })

export type CoverageFeature = {
  id: number
  name: string
  photoCount: number
  boundary: unknown
}

function colourForCount(count: number, max: number): string {
  if (max <= 0 || count <= 0) return '#e2e8f0'
  const t = Math.min(1, count / max)
  const shade = Math.round(226 - t * 140)
  return `rgb(${shade}, ${Math.round(180 - t * 80)}, 90)`
}

export function NeighbourhoodCoverageMap({
  features,
  centre,
  zoom,
  attribution,
}: {
  features: CoverageFeature[]
  centre: { lat: number; lng: number }
  zoom: number
  attribution?: string | null
}) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const max = features.reduce((n, item) => Math.max(n, item.photoCount), 0)

  if (!mounted) return <p className="studio-muted">Loading map…</p>

  return (
    <div className="studio-location-map">
      <div className="studio-location-map__canvas studio-photo-map__canvas">
        <MapContainer center={[centre.lat, centre.lng]} zoom={zoom} style={{ height: '100%', width: '100%' }}>
          <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {features.map((item) =>
            item.boundary ? (
              <GeoJSON
                key={`${item.id}-${item.photoCount}`}
                data={item.boundary as never}
                style={{
                  color: '#1a3a52',
                  weight: 1,
                  fillColor: colourForCount(item.photoCount, max),
                  fillOpacity: 0.55,
                }}
                eventHandlers={{
                  click: () => router.push(`/studio/neighbourhoods/${item.id}`),
                }}
              />
            ) : null,
          )}
        </MapContainer>
      </div>
      {attribution ? <p className="studio-muted">{attribution}</p> : null}
    </div>
  )
}
