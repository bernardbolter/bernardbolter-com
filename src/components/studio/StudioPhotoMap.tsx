'use client'

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useState } from 'react'
import type { DivIcon, LeafletMouseEvent } from 'leaflet'

import 'leaflet/dist/leaflet.css'

import { cityMapCenter, CITY_MAP_ZOOM, PIN_MAP_ZOOM } from '@/lib/sourcePhotos/cityCenters'
import { bearingDegrees, formatBearing } from '@/lib/sourcePhotos/geo'
import { displayBearing } from '@/lib/sourcePhotos/neighbourhoodAssign'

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

export type MapPoint = { lat: number; lng: number }

export type NeighbourhoodBoundary = {
  id: number
  name: string
  slug?: string
  boundary: unknown
  cityId?: number | null
  level?: string | null
  parentId?: number | null
}

type StudioPhotoMapProps = {
  city?: string | null
  objectPoint: MapPoint | null
  viewpoint: MapPoint | null
  objectEstimate?: boolean
  viewpointEstimate?: boolean
  selectedPin: 'object' | 'viewpoint'
  bearingLocked: boolean
  storedBearing?: number | null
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

function MapViewSync({
  lat,
  lng,
  zoom,
  enabled,
}: {
  lat: number
  lng: number
  zoom: number
  enabled: boolean
}) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useMap } = require('react-leaflet') as typeof import('react-leaflet')
  const map = useMap()
  useEffect(() => {
    if (!enabled) return
    map.setView([lat, lng], zoom)
  }, [enabled, lat, lng, zoom, map])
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

function pinCenter(objectPoint: MapPoint | null, viewpoint: MapPoint | null): MapPoint | null {
  if (objectPoint && viewpoint) {
    return {
      lat: (objectPoint.lat + viewpoint.lat) / 2,
      lng: (objectPoint.lng + viewpoint.lng) / 2,
    }
  }
  return viewpoint ?? objectPoint
}

export function StudioPhotoMap({
  city,
  objectPoint,
  viewpoint,
  objectEstimate = false,
  viewpointEstimate = false,
  selectedPin,
  bearingLocked,
  storedBearing = null,
  neighbourhoods,
  onObjectChange,
  onViewpointChange,
}: StudioPhotoMapProps) {
  const [mounted, setMounted] = useState(false)
  const [objectIcon, setObjectIcon] = useState<DivIcon | null>(null)
  const [viewpointIcon, setViewpointIcon] = useState<DivIcon | null>(null)
  const [objectEstimateIcon, setObjectEstimateIcon] = useState<DivIcon | null>(null)
  const [viewpointEstimateIcon, setViewpointEstimateIcon] = useState<DivIcon | null>(null)

  useEffect(() => {
    setMounted(true)
    void import('leaflet').then((leaflet) => {
      const pin = (className: string) =>
        leaflet.default.divIcon({
          className,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        })
      setObjectIcon(pin('studio-map-pin studio-map-pin--object'))
      setViewpointIcon(pin('studio-map-pin studio-map-pin--viewpoint'))
      setObjectEstimateIcon(pin('studio-map-pin studio-map-pin--object studio-map-pin--estimate'))
      setViewpointEstimateIcon(pin('studio-map-pin studio-map-pin--viewpoint studio-map-pin--estimate'))
    })
  }, [])

  const computedBearing = useMemo(() => {
    if (!objectPoint || !viewpoint) return null
    return bearingDegrees(viewpoint.lat, viewpoint.lng, objectPoint.lat, objectPoint.lng)
  }, [objectPoint, viewpoint])
  const bearing = displayBearing({
    stored: storedBearing,
    locked: bearingLocked,
    computed: computedBearing,
  })

  const pins = pinCenter(objectPoint, viewpoint)
  const fallback = cityMapCenter(city)
  const center: [number, number] = pins ? [pins.lat, pins.lng] : [fallback.lat, fallback.lng]
  const zoom = pins ? PIN_MAP_ZOOM : CITY_MAP_ZOOM

  if (!mounted || !objectIcon || !viewpointIcon || !objectEstimateIcon || !viewpointEstimateIcon) {
    return <p className="studio-muted">Loading map…</p>
  }

  return (
    <div className="studio-location-map">
      <div className="studio-location-map__canvas studio-photo-map__canvas">
        <MapContainer center={center} zoom={zoom} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution="&copy; OpenStreetMap"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapViewSync lat={center[0]} lng={center[1]} zoom={zoom} enabled={!pins} />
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
              icon={objectEstimate ? objectEstimateIcon : objectIcon}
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
              icon={viewpointEstimate ? viewpointEstimateIcon : viewpointIcon}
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
          ? `${formatBearing(bearing)}${bearingLocked ? ' (locked)' : ''}`
          : 'Place the object and viewpoint pins'}
      </p>
    </div>
  )
}
