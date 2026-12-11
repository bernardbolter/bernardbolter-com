'use client'

import { useCallback, useEffect, useState } from 'react'

import ArtworkR2Image from '@/components/artwork/ArtworkR2Image'
import ArtworkSize from '@/components/artworks/ArtworkSize'
import MagnifyOverlay from '@/components/artwork/MagnifyOverlay'
import type { RemakeVersionDisplayItem } from '@/lib/artwork/remakeVersionsDisplay'
import {
  getInitialMagnifyDragPosition,
  type DragPosition,
} from '@/lib/artwork/magnifyDisplay'

type Props = {
  versions: RemakeVersionDisplayItem[]
  artworkTitle: string
  seriesColor: string
  blurDataURL: string
}

/** Non-current remake thumbs in the record column; magnify uses that version’s metadata. */
export default function RemakeVersionsRail({
  versions,
  artworkTitle,
  seriesColor,
  blurDataURL,
}: Props) {
  const nonCurrent = versions.filter((version) => !version.isCurrent)
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [dragPositions, setDragPositions] = useState<DragPosition[]>([])

  const active = openIndex != null ? versions[openIndex] : null
  const galleryImages = versions.map((version) => version.galleryImage)

  const openAt = useCallback(
    (index: number) => {
      const image = versions[index]?.galleryImage
      if (!image) return
      const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1200
      const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 900
      const positions = versions.map((version) =>
        getInitialMagnifyDragPosition(
          viewportWidth,
          viewportHeight,
          version.galleryImage.width,
          version.galleryImage.height,
        ),
      )
      setDragPositions(positions)
      setOpenIndex(index)
    },
    [versions],
  )

  const close = useCallback(() => setOpenIndex(null), [])

  const step = useCallback(
    (delta: number) => {
      setOpenIndex((current) => {
        if (current == null || versions.length === 0) return current
        return (current + delta + versions.length) % versions.length
      })
    },
    [versions.length],
  )

  useEffect(() => {
    if (openIndex == null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
      if (event.key === 'ArrowLeft') step(-1)
      if (event.key === 'ArrowRight') step(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openIndex, close, step])

  if (nonCurrent.length === 0) return null

  return (
    <section className="artwork-page__remakes" aria-label="Earlier remakes">
      <h3 className="artwork-page__remakes-heading">Earlier remakes</h3>
      <ul className="artwork-page__remakes-list">
        {nonCurrent.map((version) => {
          const fullIndex = versions.findIndex((row) => row.localId === version.localId)
          return (
            <li key={version.localId}>
              <button
                type="button"
                className="artwork-page__remake-thumb"
                onClick={() => openAt(fullIndex)}
                aria-label={`View remake ${version.localId}${version.yearLabel ? `, ${version.yearLabel}` : ''}`}
              >
                <ArtworkR2Image
                  className="artwork-page__remake-thumb-image"
                  src={version.thumbUrl}
                  fallbackSrc={version.galleryImage.fallbackUrl}
                  alt={version.galleryImage.alt}
                  width={96}
                  height={96}
                  loading="lazy"
                  decoding="async"
                />
                <span className="artwork-page__remake-thumb-meta">
                  <span className="artwork-page__remake-thumb-id">{version.localId}</span>
                  {version.yearLabel ? (
                    <span className="artwork-page__remake-thumb-year">{version.yearLabel}</span>
                  ) : null}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {active && openIndex != null ? (
        <>
          <MagnifyOverlay
            images={galleryImages}
            activeIndex={openIndex}
            dragPositions={dragPositions}
            onDrag={(index, position) => {
              setDragPositions((prev) => {
                const next = [...prev]
                next[index] = position
                return next
              })
            }}
            onClose={close}
            seriesColor={seriesColor}
            blurDataURL={blurDataURL}
            artworkTitle={`${artworkTitle} ${active.localId}`}
          />
          <div className="artwork-page__remake-magnify-caption" role="status">
            <p className="artwork-page__remake-magnify-title">
              {artworkTitle} · {active.localId}
            </p>
            <p className="artwork-page__remake-magnify-line">
              {[active.yearLabel, active.mediumLabel, active.catalogueNumber]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {active.sizeInput ? (
              <ArtworkSize
                width={active.sizeInput.width}
                height={active.sizeInput.height}
                units={active.sizeInput.units}
              />
            ) : null}
            {versions.length > 1 ? (
              <div className="artwork-page__remake-magnify-nav">
                <button type="button" onClick={() => step(-1)} aria-label="Previous remake">
                  Prev
                </button>
                <span>
                  {openIndex + 1} / {versions.length}
                </span>
                <button type="button" onClick={() => step(1)} aria-label="Next remake">
                  Next
                </button>
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  )
}
