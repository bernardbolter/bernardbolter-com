'use client'

import { useEffect, useMemo, useState } from 'react'

type StreetViewMatchProps = {
  embedKey: string | null
  viewpoint: { lat: number; lng: number } | null
  heading: number
  pitch: number
  fov: number
  panoId: string
  onHeading: (value: number) => void
  onPitch: (value: number) => void
  onFov: (value: number) => void
  onPanoId: (value: string) => void
}

function mapsUrl(args: {
  viewpoint: { lat: number; lng: number }
  heading: number
  pitch: number
  fov: number
  panoId: string
}) {
  const params = new URLSearchParams({
    api: '1',
    map_action: 'pano',
    viewpoint: `${args.viewpoint.lat},${args.viewpoint.lng}`,
    heading: String(args.heading),
    pitch: String(args.pitch),
    fov: String(args.fov),
  })
  if (args.panoId.trim()) params.set('pano', args.panoId.trim())
  return `https://www.google.com/maps/@?${params.toString()}`
}

function embedUrl(args: {
  key: string
  viewpoint: { lat: number; lng: number }
  heading: number
  pitch: number
  fov: number
  panoId: string
}) {
  const params = new URLSearchParams({
    key: args.key,
    heading: String(args.heading),
    pitch: String(args.pitch),
    fov: String(args.fov),
  })
  if (args.panoId.trim()) params.set('pano', args.panoId.trim())
  else params.set('location', `${args.viewpoint.lat},${args.viewpoint.lng}`)
  return `https://www.google.com/maps/embed/v1/streetview?${params.toString()}`
}

export function StreetViewMatch({
  embedKey,
  viewpoint,
  heading,
  pitch,
  fov,
  panoId,
  onHeading,
  onPitch,
  onFov,
  onPanoId,
}: StreetViewMatchProps) {
  const [debounced, setDebounced] = useState({ heading, pitch, fov, panoId })

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced({ heading, pitch, fov, panoId })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [heading, pitch, fov, panoId])

  const headingValue = Number(heading)
  const pitchValue = Number(pitch)
  const fovValue = Number(fov)

  const iframeSrc = useMemo(() => {
    if (!embedKey || !viewpoint) return null
    return embedUrl({ key: embedKey, viewpoint, ...debounced })
  }, [embedKey, viewpoint, debounced])

  if (!viewpoint) {
    return <p className="studio-muted">Place the viewpoint pin to match Street View.</p>
  }

  return (
    <div className="studio-streetview">
      {iframeSrc ? (
        <iframe
          title="Street View match"
          src={iframeSrc}
          className="studio-streetview__frame"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      ) : (
        <p>
          <a href={mapsUrl({ viewpoint, heading, pitch, fov, panoId })} target="_blank" rel="noreferrer">
            Open in Google Maps
          </a>
        </p>
      )}
      <label>
        Heading {Number.isFinite(headingValue) ? headingValue.toFixed(0) : '0'}°
        <input
          type="range"
          min={0}
          max={360}
          value={heading}
          onChange={(event) => onHeading(Number(event.target.value))}
        />
      </label>
      <label>
        Pitch {Number.isFinite(pitchValue) ? pitchValue.toFixed(0) : '0'}°
        <input
          type="range"
          min={-90}
          max={90}
          value={pitch}
          onChange={(event) => onPitch(Number(event.target.value))}
        />
      </label>
      <label>
        Field of view {Number.isFinite(fovValue) ? fovValue.toFixed(0) : '0'}°
        <input
          type="range"
          min={10}
          max={120}
          value={fov}
          onChange={(event) => onFov(Number(event.target.value))}
        />
      </label>
      <label>
        Pano id
        <input value={panoId} onChange={(event) => onPanoId(event.target.value)} />
      </label>
    </div>
  )
}
