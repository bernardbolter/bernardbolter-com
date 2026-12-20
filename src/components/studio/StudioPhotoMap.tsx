'use client'

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useState } from 'react'
import type { Icon, LeafletMouseEvent } from 'leaflet'

import 'leaflet/dist/leaflet.css'

import { bearingDegrees } from '@/lib/sourcePhotos/geo'

const MapContainer = dynamic(() => import('react-leaflet').then((mod) => mod.MapContainer), {
  ssr: false,
})
const TileLayer = dynamic(() => import('react-leaflet').then((mod) => mod.TileLayer), {
  ssr: false,
})
const Marker = dynamic(() => import('react-leaflet').then((mod) => mod.Marker), { ssr: false })
const Polyline = dynamic(() => import('react-leaflet').then((mod) => mod.Polyline), { ssr: false })
const Polygon = dynamic(() => import('react-leaflet').then((mod) => mod.Polygon), { ssr: false })
const GeoJSON = dynamic(() => import('react-leaflet').then((mod) => mod.GeoJSON), { ssr: false })

const BERLIN: [number, number] = [52.52, 13.405]

export type MapPoint = { lat: number; lng: number }

export type NeighbourhoodBoundary = {
  id: number
  name: string
  boundary: unknown
}

type StudioPhotoMapProps = {
  objectPoint: MapPoint | null
  viewpoint: MapPoint | null
  selectedPin: 'object' | 'viewpoint'
  bearingLocked: boolean
  neighbourhoods: NeighbourhoodBoundary[]
  onObjectChange: (next: MapPoint) => void
  onViewpointChange: (next: MapPoint) => void
}

function MapClickHandler({
  onPick,
}: {
  onPick: (next: MapPoint) => void
}) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useMapEvents } = require('react-leaflet') as typeof import('react-leaflet')
  useMapEvents({
    click(e: LeafletMouseEvent) {
      onPick({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      })
    },
  })
  return null
}

function destinationPoint(lat: number, lng: number, bearing: number, metres: number): [number, number] {
  const radius = 6371000
  const δ = metres / radius
  const θ = (bearing * Math.PI) / 180
  const φ1 = (lat * Math.PI) / 180
  const λ1 = (lng * Math.PI) / 180
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ))
  const λ2 =
    λ1 +
    Math.atan2(
      Math.sin(θ) * Math.sin(δ) * Math.cos(φ1),
      Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2),
    )
  return [(φ2 * 180) / Math.PI, (λ2 * 180) / Math.PI]
}

function viewCone(viewpoint: MapPoint, bearing: number): [number, number][] {
  const left = destinationPoint(viewpoint.lat, viewpoint.lng, bearing - 18, 180)
  const right = destinationPoint(viewpoint.lat, viewpoint.lng, bearing + 18, 180)
  return [[viewpoint.lat, viewpoint.lng], left, right]
}

export function StudioPhotoMap({
  objectPoint,
  viewpoint,
  selectedPin,
  bearingLocked,
  neighbourhoods,
  onObjectChange,
  onViewpointChange,
}: StudioPhotoMapProps) {
  const [mounted, setMounted] = useState(false)
  const [icon, setIcon] = useState<Icon | null>(null)

  useEffect(() => {
    setMounted(true)
    void import('leaflet').then((leaflet) => {
      setIcon(
        leaflet.default.icon({
          iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
          shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
          iconSize: [25, 41],
          iconAnchor: [12, 41],
        }),
      )
    })
  }, [])

  const bearing = useMemo(() => {
    if (!objectPoint || !viewpoint) return null
    return bearingDegrees(viewpoint.lat, viewpoint.lng, objectPoint.lat, objectPoint.lng)
  }, [objectPoint, viewpoint])

  if (!mounted || !icon) return <p className="studio-muted">Loading map…</p>

  const center: [number, number] = viewpoint
    ? [viewpoint.lat, viewpoint.lng]
    : objectPoint
      ? [objectPoint.lat, objectPoint.lng]
      : BERLIN

  return (
    <div className="studio-location-map">
      <div className="studio-location-map__canvas studio-photo-map__canvas">
        <MapContainer center={center} zoom={objectPoint || viewpoint ? 15 : 12} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution="&copy; OpenStreetMap"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler
            onPick={(next) => {
              if (selectedPin === 'object') onObjectChange(next)
              else onViewpointChange(next)
            }}
          />
          {neighbourhoods.map((item) =>
            item.boundary ? (
              <GeoJSON
                key={item.id}
                data={item.boundary as never}
                style={{ color: '#64748b', weight: 1, fillOpacity: 0.04 }}
              />
            ) : null,
          )}
          {objectPoint && viewpoint ? (
            <Polyline
              positions={[
                [viewpoint.lat, viewpoint.lng],
                [objectPoint.lat, objectPoint.lng],
              ]}
              pathOptions={{ color: '#1a3a52', weight: 2 }}
            />
          ) : null}
          {viewpoint && bearing != null ? (
            <Polygon positions={viewCone(viewpoint, bearing)} pathOptions={{ color: '#b45309', weight: 1, fillOpacity: 0.18 }} />
          ) : null}
          {objectPoint ? (
            <Marker
              position={[objectPoint.lat, objectPoint.lng]}
              icon={icon}
              draggable
              eventHandlers={{
                dragend: (event) => {
                  const latlng = event.target.getLatLng()
                  onObjectChange({
                    lat: Number(latlng.lat.toFixed(6)),
                    lng: Number(latlng.lng.toFixed(6)),
                  })
                },
              }}
            />
          ) : null}
          {viewpoint ? (
            <Marker
              position={[viewpoint.lat, viewpoint.lng]}
              icon={icon}
              draggable
              eventHandlers={{
                dragend: (event) => {
                  const latlng = event.target.getLatLng()
                  onViewpointChange({
                    lat: Number(latlng.lat.toFixed(6)),
                    lng: Number(latlng.lng.toFixed(6)),
                  })
                },
              }}
            />
          ) : null}
        </MapContainer>
      </div>
      <p className="studio-location-map__coords">
        {bearing != null
          ? `Bearing ${bearing.toFixed(1)}°${bearingLocked ? ' (locked)' : ''}`
          : 'Place the object and viewpoint pins'}
      </p>
    </div>
  )
}
