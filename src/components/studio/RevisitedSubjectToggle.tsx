'use client'

import { useState } from 'react'

import { publishStudioSuccess } from '@/lib/studio/studioFetch'
import { setStudioRevisitedSubject } from '@/lib/studio/revisitedSubjectClient'

export function RevisitedSubjectToggle({
  artworkId,
  initial,
}: {
  artworkId: number
  initial: boolean
}) {
  const [checked, setChecked] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function toggle(next: boolean) {
    setBusy(true)
    setError(null)
    const result = await setStudioRevisitedSubject(artworkId, next)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setChecked(result.revisitedSubjectAvailable)
    publishStudioSuccess(next ? 'Open for repainting' : 'No longer open for repainting')
  }

  return (
    <div>
      <label className="studio-revisit-toggle">
        <input
          type="checkbox"
          checked={checked}
          disabled={busy}
          onChange={(event) => void toggle(event.target.checked)}
        />
        <span>
          Revisited subject available
          <small className="studio-muted">Open for repainting</small>
        </span>
      </label>
      {error ? <p className="studio-inline-error">{error}</p> : null}
    </div>
  )
}
