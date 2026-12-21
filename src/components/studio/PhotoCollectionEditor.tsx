'use client'

import { useState } from 'react'

import { StudioButton } from '@/components/studio/StudioButton'
import { publishStudioSuccess, reportStudioHttpError } from '@/lib/studio/studioFetch'

type PhotoOption = { id: number; title: string }

export function PhotoCollectionEditor({
  collectionId,
  photos,
  catalog,
}: {
  collectionId: number
  photos: PhotoOption[]
  catalog: PhotoOption[]
}) {
  const [selected, setSelected] = useState(photos)
  const [message, setMessage] = useState<string | null>(null)

  function move(index: number, direction: -1 | 1) {
    const next = [...selected]
    const target = index + direction
    if (target < 0 || target >= next.length) return
    const current = next[index]
    next[index] = next[target]
    next[target] = current
    setSelected(next)
  }

  async function save() {
    const response = await fetch(`/api/studio/photo-collections/${collectionId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photos: selected.map((item) => item.id) }),
    })
    const json = (await response.json()) as { error?: string }
    if (response.ok) {
      publishStudioSuccess('Saved order.')
      setMessage(null)
      return
    }
    setMessage(reportStudioHttpError(response.status, json))
  }

  return (
    <section>
      <ol>
        {selected.map((photo, index) => (
          <li key={photo.id}>
            {photo.title}
            <StudioButton type="button" variant="subtle" size="small" onClick={() => move(index, -1)}>
              Up
            </StudioButton>
            <StudioButton type="button" variant="subtle" size="small" onClick={() => move(index, 1)}>
              Down
            </StudioButton>
            <StudioButton
              type="button"
              variant="danger"
              size="small"
              onClick={() => setSelected(selected.filter((item) => item.id !== photo.id))}
            >
              Remove
            </StudioButton>
          </li>
        ))}
      </ol>
      <ul>
        {catalog
          .filter((photo) => !selected.some((item) => item.id === photo.id))
          .slice(0, 20)
          .map((photo) => (
            <li key={photo.id}>
              {photo.title}
              <StudioButton type="button" variant="secondary" size="small" onClick={() => setSelected([...selected, photo])}>
                Add
              </StudioButton>
            </li>
          ))}
      </ul>
      <StudioButton type="button" variant="primary" onClick={() => void save()}>
        Save order
      </StudioButton>
      {message ? <p className="studio-inline-error">{message}</p> : null}
    </section>
  )
}
