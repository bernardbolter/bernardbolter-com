'use client'

import { useEffect, useMemo, useState } from 'react'

import { streetViewEmbedUrl, streetViewMapsUrl } from '@/lib/sourcePhotos/streetViewEmbed'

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
  const [storedPanoUnavailable, setStoredPanoUnavailable] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced({ heading, pitch, fov, panoId })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [heading, pitch, fov, panoId])

  useEffect(() => {
    const id = debounced.panoId.trim()
    if (!id) {
      setStoredPanoUnavailable(false)
      return
    }
    let cancelled = false
    void fetch(`/api/studio/street-view/pano-status?pano=${encodeURIComponent(id)}`, {
      credentials: 'include',
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((json: { available?: boolean | null } | null) => {
        if (!cancelled) setStoredPanoUnavailable(json?.available === false)
      })
      .catch(() => {
        if (!cancelled) setStoredPanoUnavailable(false)
      })
    return () => {
      cancelled = true
    }
  }, [debounced.panoId])

  const headingValue = Number(heading)
  const pitchValue = Number(pitch)
  const fovValue = Number(fov)

  const useStoredPano = !storedPanoUnavailable
  const iframeSrc = useMemo(
    () =>
      streetViewEmbedUrl({
        key: embedKey,
        viewpoint,
        heading: debounced.heading,
        pitch: debounced.pitch,
        fov: debounced.fov,
        panoId: debounced.panoId,
        useStoredPano,
      }),
    [embedKey, viewpoint, debounced, useStoredPano],
  )
  const openUrl = streetViewMapsUrl({
    viewpoint,
    heading: debounced.heading,
    pitch: debounced.pitch,
    fov: debounced.fov,
    panoId: debounced.panoId,
    useStoredPano,
  })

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
      ) : openUrl ? (
        <p>
          <a href={openUrl} target="_blank" rel="noreferrer">
            Open in Google Maps
          </a>
        </p>
      ) : null}
      {storedPanoUnavailable ? (
        <p className="studio-muted">stored panorama unavailable — showing nearest</p>
      ) : null}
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
