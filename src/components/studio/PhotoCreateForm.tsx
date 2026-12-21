'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { StudioButton } from '@/components/studio/StudioButton'
import { reportStudioHttpError } from '@/lib/studio/studioFetch'
import {
  SOURCE_PHOTO_LICENCE_OPTIONS,
  SOURCE_PHOTO_STATUS_OPTIONS,
  SOURCE_PHOTO_USE_OPTIONS,
} from '@/fields/sourcePhotoShared'

const CHUNK = 2 * 1024 * 1024

async function uploadOriginal(file: File): Promise<number> {
  const sessionRes = await fetch('/api/studio/upload-session', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: file.name,
      contentType: file.type || 'application/octet-stream',
      totalBytes: file.size,
    }),
  })
  const session = (await sessionRes.json()) as { uploadId?: string; error?: string }
  if (!sessionRes.ok || !session.uploadId) {
    throw new Error(reportStudioHttpError(sessionRes.status, session))
  }

  const totalChunks = Math.ceil(file.size / CHUNK)
  for (let index = 0; index < totalChunks; index++) {
    const blob = file.slice(index * CHUNK, Math.min(file.size, (index + 1) * CHUNK))
    const chunkRes = await fetch(`/api/studio/upload-session/${session.uploadId}/chunk?index=${index}`, {
      method: 'PUT',
      credentials: 'include',
      body: blob,
    })
    if (!chunkRes.ok) throw new Error(`Chunk ${index + 1} failed.`)
  }

  const completeRes = await fetch('/api/studio/photos/originals/complete', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uploadId: session.uploadId }),
  })
  const complete = (await completeRes.json()) as { originalId?: number; error?: string }
  if (!completeRes.ok || !complete.originalId) {
    throw new Error(reportStudioHttpError(completeRes.status, complete))
  }
  return complete.originalId
}

export function PhotoCreateForm({
  cities = [],
}: {
  cities?: Array<{ id: number; name: string }>
}) {
  const router = useRouter()
  const [commonsInput, setCommonsInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [useReason, setUseReason] = useState<string | null>(null)
  const [originalId, setOriginalId] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [form, setForm] = useState({
    title: '',
    creator: '',
    approximateDate: '',
    sourceUrl: '',
    licence: '',
    licenceUrl: '',
    city: '',
    use: '',
    status: 'available',
    notes: '',
  })

  async function importCommons() {
    setBusy(true)
    setError(null)
    setUseReason(null)
    try {
      const response = await fetch('/api/studio/photos/commons', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: commonsInput }),
      })
      const json = (await response.json()) as { id?: number; error?: string; useReason?: string | null }
      if (!response.ok || !json.id) throw new Error(reportStudioHttpError(response.status, json))
      if (json.useReason) setUseReason(json.useReason)
      router.push(`/studio/photos/${json.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.')
    } finally {
      setBusy(false)
    }
  }

  async function onFile(file: File) {
    setBusy(true)
    setError(null)
    try {
      const id = await uploadOriginal(file)
      setOriginalId(id)
      if (!form.title) setForm((current) => ({ ...current, title: file.name }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.')
    } finally {
      setBusy(false)
    }
  }

  async function saveManual() {
    if (!originalId) {
      setError('Upload an original first.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/studio/photos', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          original: originalId,
          title: form.title,
          creator: form.creator,
          approximateDate: form.approximateDate,
          sourceUrl: form.sourceUrl,
          licence: form.licence || undefined,
          licenceUrl: form.licenceUrl,
          city: form.city ? Number(form.city) : undefined,
          use: form.use || undefined,
          status: form.status,
          notes: form.notes,
          published: false,
        }),
      })
      const json = (await response.json()) as { id?: number; error?: string }
      if (!response.ok || !json.id) throw new Error(reportStudioHttpError(response.status, json))
      router.push(`/studio/photos/${json.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="studio-photo-create">
      <section>
        <h3>Import from Commons</h3>
        <label>
          Commons file-page URL or File: name
          <input
            value={commonsInput}
            onChange={(event) => setCommonsInput(event.target.value)}
            placeholder="https://commons.wikimedia.org/wiki/File:…"
          />
        </label>
        <StudioButton type="button" variant="secondary" loading={busy} onClick={() => void importCommons()}>
          Import
        </StudioButton>
        {useReason ? <p className="studio-photo-note">{useReason}</p> : null}
      </section>

      <section>
        <h3>Upload from computer</h3>
        <div
          className={dragOver ? 'studio-drop studio-drop--over' : 'studio-drop'}
          onDragOver={(event) => {
            event.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragOver(false)
            const file = event.dataTransfer.files[0]
            if (file) void onFile(file)
          }}
        >
          <p>Drop the original here, or choose a file.</p>
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void onFile(file)
            }}
          />
          {originalId ? <p>Original stored.</p> : null}
        </div>

        <div className="studio-photo-form">
          <label>
            Title
            <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          </label>
          <label>
            Creator
            <input value={form.creator} onChange={(event) => setForm({ ...form, creator: event.target.value })} />
          </label>
          <label>
            Approximate date
            <input
              value={form.approximateDate}
              onChange={(event) => setForm({ ...form, approximateDate: event.target.value })}
            />
          </label>
          <label>
            Source URL
            <input value={form.sourceUrl} onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })} />
          </label>
          <label>
            Licence
            <select value={form.licence} onChange={(event) => setForm({ ...form, licence: event.target.value })}>
              <option value="">—</option>
              {SOURCE_PHOTO_LICENCE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Licence URL
            <input
              value={form.licenceUrl}
              onChange={(event) => setForm({ ...form, licenceUrl: event.target.value })}
            />
          </label>
          <label>
            City
            <select value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })}>
              <option value="">—</option>
              {cities.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Use
            <select value={form.use} onChange={(event) => setForm({ ...form, use: event.target.value })}>
              <option value="">—</option>
              {SOURCE_PHOTO_USE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
              {SOURCE_PHOTO_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Notes
            <textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </label>
          <StudioButton
            type="button"
            variant="primary"
            loading={busy}
            disabled={!originalId}
            onClick={() => void saveManual()}
          >
            Save photo
          </StudioButton>
        </div>
      </section>
      {error ? <p className="studio-error">{error}</p> : null}
    </div>
  )
}
