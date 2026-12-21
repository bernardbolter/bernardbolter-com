'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'

import {
  SOURCE_PHOTO_CROP_ASPECT_OPTIONS,
  SOURCE_PHOTO_LICENCE_OPTIONS,
  SOURCE_PHOTO_SOURCE_TYPE_OPTIONS,
  SOURCE_PHOTO_USE_OPTIONS,
} from '@/fields/sourcePhotoShared'
import { parseApproximateDateYear } from '@/hooks/artworkAch'
import { PhotoCardPanel, type PhotoCardCurrentValues } from '@/components/studio/PhotoCardPanel'
import {
  PhotoRecordV2Panel,
  type PhotoRecordV2Handle,
} from '@/components/studio/PhotoRecordV2Panel'
import { StreetViewMatch } from '@/components/studio/StreetViewMatch'
import { StudioPhotoMap, type MapPoint, type NeighbourhoodBoundary } from '@/components/studio/StudioPhotoMap'
import { cityFormValue, cityWriteId } from '@/lib/sourcePhotos/cityWrite'
import { streetViewFormFromPhoto, streetViewFromWrite } from '@/lib/sourcePhotos/streetViewWrite'
import { suggestCaptureTechnology } from '@/lib/sourcePhotos/captureSuggestion'
import { findSmallestContainingBoundaryId } from '@/lib/sourcePhotos/geo'
import type { SourcePhotoCardFields } from '@/lib/sourcePhotos/photoCard'

type LinkedPainting = { id: number; title: string }

type CaptureTechnologyOption = {
  id: number
  slug?: string | null
  name: string
}

type CropRow = {
  aspect: '1:1' | '1:2' | '2:1' | 'other'
  x: number
  y: number
  w: number
  h: number
}

type PhotoEditorProps = {
  photo: {
    id: number
    title?: string | null
    altText?: string | null
    creator?: string | null
    approximateDate?: string | null
    approximateDateYear?: number | null
    sourceUrl?: string | null
    institution?: string | null
    licence?: string | null
    licenceUrl?: string | null
    city?: string | number | { id: number; slug?: string | null; name?: string | null } | null
    neighbourhoodOverride?: boolean | null
    sourceType?: string | null
    clientPermission?: boolean | null
    clientPermissionNote?: string | null
    copies?: unknown
    dateFrom?: number | null
    dateTo?: number | null
    datePrecision?: string | null
    depicts?: unknown
    skyRoom?: string | null
    conditionNotes?: string | null
    crops?: CropRow[] | null
    hold?: { state?: string | null; inquiryRef?: string | null; until?: string | null } | null
    usedIn?: unknown
    duplicates?: Array<{ id: number; title: string; distance: number }>
    use?: string | null
    status?: string | null
    published?: boolean | null
    fitsA4?: boolean | null
    fitsA3?: boolean | null
    sharpEnough?: boolean | null
    notes?: string | null
    storyNotesText?: string
    pixelWidth?: number | null
    pixelHeight?: number | null
    webImageUrl?: string | null
    webImageDisplayUrl?: string | null
    objectLat?: number | null
    objectLng?: number | null
    viewpointLat?: number | null
    viewpointLng?: number | null
    bearing?: number | null
    bearingLocked?: boolean | null
    imageCaptureTypeId?: number | null
    streetView?: {
      panoId?: string | null
      heading?: number | null
      pitch?: number | null
      fov?: number | null
    } | null
    neighbourhood?: { id: number; name?: string | null; slug?: string | null } | number | null
    artworks?: { docs?: Array<{ id: number; title?: string | null } | number> } | null
    linkedArtworks?: Array<{ id: number; title?: string | null; role?: string | null }> | null
    statusReason?: string | null
  }
  downloadPath: string | null
  embedKey: string | null
  neighbourhoods: NeighbourhoodBoundary[]
  cities: Array<{ id: number; name: string; slug: string }>
  captureTechnologies: CaptureTechnologyOption[]
  useReason?: string | null
}

type EditorForm = {
  title: string
  altText: string
  creator: string
  approximateDate: string
  sourceUrl: string
  institution: string
  licence: string
  licenceUrl: string
  city: string
  use: string
  status: string
  published: boolean
  fitsA4: boolean
  fitsA3: boolean
  sharpEnough: boolean
  notes: string
  storyNotes: string
  imageCaptureType: string
  neighbourhood: string
  bearing: number | null
  bearingLocked: boolean
  object: MapPoint | null
  viewpoint: MapPoint | null
  heading: number
  pitch: number
  fov: number
  panoId: string
  sourceType: string
  clientPermission: boolean
  clientPermissionNote: string
  depicts: string[]
  skyRoom: string
  dateFrom: string
  dateTo: string
  datePrecision: string
  conditionNotes: string
}

function neighbourhoodId(value: PhotoEditorProps['photo']['neighbourhood']): string {
  if (typeof value === 'number') return String(value)
  if (value && typeof value === 'object') return String(value.id)
  return ''
}

function point(lat?: number | null, lng?: number | null): MapPoint | null {
  if (typeof lat === 'number' && typeof lng === 'number') return { lat, lng }
  return null
}

function formFromPhoto(
  photo: PhotoEditorProps['photo'],
  cities: PhotoEditorProps['cities'] = [],
): EditorForm {
  const streetView = streetViewFormFromPhoto(photo)
  return {
    title: photo.title ?? '',
    altText: photo.altText ?? '',
    creator: photo.creator ?? '',
    approximateDate: photo.approximateDate ?? '',
    sourceUrl: photo.sourceUrl ?? '',
    institution: photo.institution ?? '',
    licence: photo.licence ?? '',
    licenceUrl: photo.licenceUrl ?? '',
    city: cityFormValue(photo.city, cities),
    use: photo.use ?? '',
    status: photo.status ?? 'available',
    published: Boolean(photo.published),
    fitsA4: Boolean(photo.fitsA4),
    fitsA3: Boolean(photo.fitsA3),
    sharpEnough: Boolean(photo.sharpEnough),
    notes: photo.notes ?? '',
    storyNotes: photo.storyNotesText ?? '',
    imageCaptureType: photo.imageCaptureTypeId != null ? String(photo.imageCaptureTypeId) : '',
    neighbourhood: neighbourhoodId(photo.neighbourhood),
    bearing: typeof photo.bearing === 'number' ? photo.bearing : null,
    bearingLocked: Boolean(photo.bearingLocked),
    object: point(photo.objectLat, photo.objectLng),
    viewpoint: point(photo.viewpointLat, photo.viewpointLng),
    heading: streetView.heading,
    pitch: streetView.pitch,
    fov: streetView.fov,
    panoId: streetView.panoId,
    sourceType: photo.sourceType ?? '',
    clientPermission: Boolean(photo.clientPermission),
    clientPermissionNote: photo.clientPermissionNote ?? '',
    depicts: [],
    skyRoom: '',
    dateFrom: '',
    dateTo: '',
    datePrecision: '',
    conditionNotes: '',
  }
}

export function PhotoEditor({
  photo,
  downloadPath,
  embedKey,
  neighbourhoods,
  cities,
  captureTechnologies,
  useReason,
}: PhotoEditorProps) {
  const v2Ref = useRef<PhotoRecordV2Handle | null>(null)
  const cropImageRef = useRef<HTMLImageElement | null>(null)
  const cropDrag = useRef<{ x: number; y: number } | null>(null)
  const viewerDrag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const [viewerOpen, setViewerOpen] = useState(false)
  const [viewerZoom, setViewerZoom] = useState(1)
  const [viewerPan, setViewerPan] = useState({ x: 0, y: 0 })
  const [drawCrop, setDrawCrop] = useState(false)
  const [cropAspect, setCropAspect] = useState<CropRow['aspect']>('1:1')
  const [crops, setCrops] = useState<CropRow[]>(photo.crops ?? [])
  const [cropDraft, setCropDraft] = useState<CropRow | null>(null)
  const [neighbourhoodOverride, setNeighbourhoodOverride] = useState(Boolean(photo.neighbourhoodOverride))
  const [assignedName, setAssignedName] = useState<string | null>(
    photo.neighbourhood && typeof photo.neighbourhood === 'object'
      ? photo.neighbourhood.name ?? `Neighbourhood ${photo.neighbourhood.id}`
      : typeof photo.neighbourhood === 'number'
        ? neighbourhoods.find((item) => item.id === photo.neighbourhood)?.name ??
          `Neighbourhood ${photo.neighbourhood}`
        : null,
  )
  const [selectedPin, setSelectedPin] = useState<'object' | 'viewpoint'>('object')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [form, setForm] = useState<EditorForm>(() => formFromPhoto(photo, cities))
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(formFromPhoto(photo, cities)))
  const [objectEstimate, setObjectEstimate] = useState(false)
  const [viewpointEstimate, setViewpointEstimate] = useState(false)

  const dirty = JSON.stringify(form) !== savedSnapshot
  const displayImage = photo.webImageDisplayUrl || photo.webImageUrl

  const selectedCity = cities.find((item) => String(item.id) === form.city)
  const cityPlaces = neighbourhoods.filter(
    (item) => item.level !== 'city' && (!form.city || String(item.cityId ?? '') === form.city),
  )
  const autoNeighbourhood = useMemo(() => {
    if (!form.object) return null
    const matchId = findSmallestContainingBoundaryId(
      form.object.lat,
      form.object.lng,
      cityPlaces.map((item) => ({
        id: item.id,
        boundary: item.boundary,
        city: item.cityId ?? null,
        level: item.level ?? 'neighbourhood',
      })),
      form.city ? Number(form.city) : null,
    )
    return cityPlaces.find((item) => item.id === matchId) ?? null
  }, [cityPlaces, form.city, form.object])

  const districts = cityPlaces.filter((item) => item.level === 'district')
  const neighbourhoodOptions = cityPlaces.filter((item) => item.level !== 'district')

  const linked: Array<LinkedPainting & { role?: string | null }> = (photo.linkedArtworks ?? []).map((item) => ({
    id: item.id,
    title: item.title || `Painting ${item.id}`,
    role: item.role,
  }))

  const year = parseApproximateDateYear(form.approximateDate)
  const suggestion = suggestCaptureTechnology(year)
  const suggestedTech = suggestion
    ? captureTechnologies.find((item) => item.slug === suggestion.slug) ?? null
    : null
  const showSuggestion = Boolean(suggestion && !form.imageCaptureType)

  const cardCurrent: PhotoCardCurrentValues = {
    approximateDate: form.approximateDate,
    approximateDateYear: year,
    imageCaptureType:
      captureTechnologies.find((item) => String(item.id) === form.imageCaptureType)?.slug ?? '',
    city: selectedCity?.slug ?? form.city,
    neighbourhood:
      neighbourhoods.find((item) => String(item.id) === form.neighbourhood)?.slug ?? form.neighbourhood,
    use: form.use,
    status: form.status,
    institution: form.institution,
    creator: form.creator,
    licence: form.licence,
    licenceUrl: form.licenceUrl,
    objectPin: form.object,
    viewpointPin: form.viewpoint,
    bearing: form.bearing,
    bearingLocked: form.bearingLocked,
    streetView: {
      heading: form.heading,
      pitch: form.pitch,
      fov: form.fov,
      panoId: form.panoId,
    },
    storyNotes: form.storyNotes,
    notes: form.notes,
    title: form.title,
    altText: form.altText,
    sourceType: form.sourceType,
    depicts: form.depicts,
    skyRoom: form.skyRoom,
    dateFrom: form.dateFrom ? Number(form.dateFrom) : '',
    dateTo: form.dateTo ? Number(form.dateTo) : '',
    datePrecision: form.datePrecision,
    conditionNotes: form.conditionNotes,
  }

  function applyCardFields(fields: SourcePhotoCardFields) {
    setForm((current) => {
      const next = { ...current }
      if (fields.title !== undefined) next.title = fields.title
      if (fields.altText !== undefined) next.altText = fields.altText
      if (fields.creator !== undefined) next.creator = fields.creator
      if (fields.approximateDate !== undefined) next.approximateDate = fields.approximateDate
      if (fields.institution !== undefined) next.institution = fields.institution
      if (fields.licence !== undefined) next.licence = fields.licence
      if (fields.licenceUrl !== undefined) next.licenceUrl = fields.licenceUrl
      if (fields.city !== undefined) {
        const match = cities.find((item) => item.slug === fields.city)
        if (match) next.city = String(match.id)
      }
      if (fields.use !== undefined) next.use = fields.use
      if (fields.status !== undefined) next.status = fields.status
      if (fields.notes !== undefined) next.notes = fields.notes
      if (fields.storyNotes !== undefined) next.storyNotes = fields.storyNotes
      if (fields.imageCaptureType) {
        const match = captureTechnologies.find((item) => item.slug === fields.imageCaptureType)
        if (match) next.imageCaptureType = String(match.id)
      }
      if (fields.neighbourhood) {
        const match = neighbourhoods.find((item) => item.slug === fields.neighbourhood)
        if (match) {
          next.neighbourhood = String(match.id)
          setNeighbourhoodOverride(true)
        }
      }
      if (fields.objectPin) next.object = fields.objectPin
      if (fields.viewpointPin) next.viewpoint = fields.viewpointPin
      if (fields.bearing !== undefined) next.bearing = fields.bearing
      if (fields.bearingLocked !== undefined) next.bearingLocked = fields.bearingLocked
      if (fields.streetView) {
        if (fields.streetView.heading !== undefined) next.heading = fields.streetView.heading
        if (fields.streetView.pitch !== undefined) next.pitch = fields.streetView.pitch
        if (fields.streetView.fov !== undefined) next.fov = fields.streetView.fov
        if (fields.streetView.panoId !== undefined) next.panoId = fields.streetView.panoId
      }
      if (fields.sourceType !== undefined) next.sourceType = fields.sourceType
      if (fields.depicts !== undefined) next.depicts = fields.depicts
      if (fields.skyRoom !== undefined) next.skyRoom = fields.skyRoom
      if (fields.dateFrom !== undefined) next.dateFrom = String(fields.dateFrom)
      if (fields.dateTo !== undefined) next.dateTo = String(fields.dateTo)
      if (fields.datePrecision !== undefined) next.datePrecision = fields.datePrecision
      if (fields.conditionNotes !== undefined) next.conditionNotes = fields.conditionNotes
      return next
    })
    if (fields.objectPin) setObjectEstimate(true)
    if (fields.viewpointPin) setViewpointEstimate(true)
  }

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirty) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!dirty) return
      const target = event.target
      if (!(target instanceof Element)) return
      const anchor = target.closest('a')
      if (!anchor || anchor.target === '_blank') return
      if (!window.confirm('You have unsaved changes. Leave this page?')) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [dirty])

  function cropPointerFrac(event: React.PointerEvent<HTMLDivElement>) {
    const image = cropImageRef.current
    if (!image) return null
    const rect = image.getBoundingClientRect()
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    }
  }

  function cropAspectRatio() {
    if (cropAspect === '1:1') return 1
    if (cropAspect === '1:2') return 0.5
    if (cropAspect === '2:1') return 2
    return null
  }

  async function save() {
    setSaving(true)
    setMessage(null)
    try {
      const response = await fetch(`/api/studio/photos/${photo.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(v2Ref.current?.getWrite() ?? {}),
          title: form.title,
          altText: form.altText,
          creator: form.creator,
          approximateDate: form.approximateDate,
          sourceUrl: form.sourceUrl,
          institution: form.institution,
          licence: form.licence || undefined,
          licenceUrl: form.licenceUrl,
          city: cityWriteId(form.city, cities),
          use: form.use || undefined,
          published: form.published,
          fitsA4: form.fitsA4,
          fitsA3: form.fitsA3,
          sharpEnough: form.sharpEnough,
          notes: form.notes,
          storyNotes: form.storyNotes,
          imageCaptureType: form.imageCaptureType ? Number(form.imageCaptureType) : null,
          neighbourhood: neighbourhoodOverride && form.neighbourhood ? Number(form.neighbourhood) : null,
          neighbourhoodOverride,
          bearing: form.bearingLocked ? form.bearing : undefined,
          bearingLocked: form.bearingLocked,
          objectLat: form.object?.lat ?? null,
          objectLng: form.object?.lng ?? null,
          viewpointLat: form.viewpoint?.lat ?? null,
          viewpointLng: form.viewpoint?.lng ?? null,
          streetView: streetViewFromWrite({
            panoId: form.panoId || null,
            heading: form.heading,
            pitch: form.pitch,
            fov: form.fov,
          }),
          sourceType: form.sourceType || undefined,
          clientPermission: form.clientPermission,
          clientPermissionNote: form.clientPermissionNote,
          skyRoom: form.skyRoom || undefined,
          dateFrom: form.dateFrom ? Number(form.dateFrom) : undefined,
          dateTo: form.dateTo ? Number(form.dateTo) : undefined,
          datePrecision: form.datePrecision || undefined,
          conditionNotes: form.conditionNotes || undefined,
          crops,
        }),
      })
      const json = (await response.json()) as {
        error?: string
        photo?: {
          city?: number | string | { id: number } | null
          neighbourhood?: { name?: string | null; id: number } | number | null
          neighbourhoodOverride?: boolean | null
          bearing?: number | null
          streetView?: {
            panoId?: string | null
            heading?: number | null
            pitch?: number | null
            fov?: number | null
          } | null
        }
      }
      if (!response.ok) throw new Error(json.error || 'Save failed.')
      const savedNeighbourhood = json.photo?.neighbourhood
      let nextForm = form
      if (savedNeighbourhood && typeof savedNeighbourhood === 'object') {
        setAssignedName(savedNeighbourhood.name ?? `Neighbourhood ${savedNeighbourhood.id}`)
        nextForm = { ...form, neighbourhood: String(savedNeighbourhood.id) }
      } else if (typeof savedNeighbourhood === 'number') {
        const match = neighbourhoods.find((item) => item.id === savedNeighbourhood)
        setAssignedName(match?.name ?? `Neighbourhood ${savedNeighbourhood}`)
        nextForm = { ...form, neighbourhood: String(savedNeighbourhood) }
      } else {
        setAssignedName(null)
        nextForm = { ...form, neighbourhood: '' }
      }
      if (typeof json.photo?.bearing === 'number') {
        nextForm = { ...nextForm, bearing: json.photo.bearing }
      }
      if (json.photo?.city !== undefined) {
        nextForm = { ...nextForm, city: cityFormValue(json.photo.city, cities) }
      }
      if (json.photo?.streetView) {
        const savedStreet = streetViewFormFromPhoto({
          bearing: nextForm.bearing,
          streetView: json.photo.streetView,
        })
        nextForm = { ...nextForm, ...savedStreet }
      }
      if (json.photo?.neighbourhoodOverride != null) {
        setNeighbourhoodOverride(Boolean(json.photo.neighbourhoodOverride))
      }
      setForm(nextForm)
      setSavedSnapshot(JSON.stringify(nextForm))
      setObjectEstimate(false)
      setViewpointEstimate(false)
      setMessage('Saved')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  const sourceImage = displayImage ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={displayImage} alt={form.altText || form.title} />
  ) : (
    <p className="studio-muted">Web image is still being generated.</p>
  )

  return (
    <div className="studio-photo-editor">
      <div className="studio-photo-savebar">
        <p className="studio-photo-savebar__status" aria-live="polite">
          {dirty ? 'Unsaved changes' : message === 'Saved' ? 'Saved' : message}
        </p>
        <button type="button" onClick={() => void save()} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>

      <p className="studio-photo-status-badge">{photo.statusReason || form.status}</p>

      <PhotoCardPanel
        current={cardCurrent}
        resolveCaptureSlug={(slug) => captureTechnologies.some((item) => item.slug === slug)}
        resolveNeighbourhoodSlug={(slug) => neighbourhoods.some((item) => item.slug === slug)}
        onApply={applyCardFields}
      />

      <div className="studio-photo-hero">
        {displayImage ? (
          <div
            className="studio-photo-crop"
            onPointerDown={(event) => {
              if (!drawCrop) return
              const pointFrac = cropPointerFrac(event)
              if (!pointFrac) return
              cropDrag.current = pointFrac
              setCropDraft({ aspect: cropAspect, x: pointFrac.x, y: pointFrac.y, w: 0, h: 0 })
            }}
            onPointerMove={(event) => {
              if (!drawCrop || !cropDrag.current) return
              const pointFrac = cropPointerFrac(event)
              if (!pointFrac) return
              let w = pointFrac.x - cropDrag.current.x
              let h = pointFrac.y - cropDrag.current.y
              const ratio = cropAspectRatio()
              if (ratio) {
                const image = cropImageRef.current
                const pixelRatio = image ? image.naturalWidth / image.naturalHeight : 1
                h = w / ratio / pixelRatio
              }
              const x = w < 0 ? cropDrag.current.x + w : cropDrag.current.x
              const y = h < 0 ? cropDrag.current.y + h : cropDrag.current.y
              setCropDraft({
                aspect: cropAspect,
                x: Math.max(0, x),
                y: Math.max(0, y),
                w: Math.min(1, Math.abs(w)),
                h: Math.min(1, Math.abs(h)),
              })
            }}
            onPointerUp={() => {
              if (cropDraft && cropDraft.w > 0.01 && cropDraft.h > 0.01) {
                setCrops((current) => [...current, cropDraft])
              }
              cropDrag.current = null
              setCropDraft(null)
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={cropImageRef}
              src={displayImage}
              alt={form.altText || form.title}
              onClick={() => {
                if (!drawCrop) {
                  setViewerOpen(true)
                  setViewerZoom(1)
                  setViewerPan({ x: 0, y: 0 })
                }
              }}
            />
            {[...crops, ...(cropDraft ? [cropDraft] : [])].map((crop, index) => (
              <span
                key={index}
                className="studio-photo-crop__rect"
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.w * 100}%`,
                  height: `${crop.h * 100}%`,
                }}
              />
            ))}
          </div>
        ) : (
          sourceImage
        )}
        <div className="studio-photo-checks">
          <label>
            <input type="checkbox" checked={drawCrop} onChange={(event) => setDrawCrop(event.target.checked)} />
            Draw crop
          </label>
          <label>
            Crop aspect
            <select
              value={cropAspect}
              onChange={(event) => setCropAspect(event.target.value as CropRow['aspect'])}
            >
              {SOURCE_PHOTO_CROP_ASPECT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {viewerOpen && displayImage ? (
        <div
          className="studio-photo-viewer"
          onClick={() => setViewerOpen(false)}
          onWheel={(event) => {
            event.preventDefault()
            setViewerZoom((value) => Math.min(8, Math.max(1, value + (event.deltaY < 0 ? 0.25 : -0.25))))
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo.webImageUrl || displayImage}
            alt={form.altText || form.title}
            style={{ transform: `translate(${viewerPan.x}px, ${viewerPan.y}px) scale(${viewerZoom})` }}
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => {
              viewerDrag.current = {
                x: event.clientX,
                y: event.clientY,
                panX: viewerPan.x,
                panY: viewerPan.y,
              }
            }}
            onPointerMove={(event) => {
              if (!viewerDrag.current) return
              setViewerPan({
                x: viewerDrag.current.panX + (event.clientX - viewerDrag.current.x),
                y: viewerDrag.current.panY + (event.clientY - viewerDrag.current.y),
              })
            }}
            onPointerUp={() => {
              viewerDrag.current = null
            }}
          />
        </div>
      ) : null}

      <section className="studio-photo-section">
        <h3>Photo</h3>
        <p>
          {photo.pixelWidth && photo.pixelHeight
            ? `${photo.pixelWidth} × ${photo.pixelHeight} px`
            : 'Pixel size unknown'}
        </p>
        <div className="studio-photo-checks">
          <label>
            <input
              type="checkbox"
              checked={form.fitsA4}
              onChange={(event) => setForm({ ...form, fitsA4: event.target.checked })}
            />
            Fits A4
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.fitsA3}
              onChange={(event) => setForm({ ...form, fitsA3: event.target.checked })}
            />
            Fits A3
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.sharpEnough}
              onChange={(event) => setForm({ ...form, sharpEnough: event.target.checked })}
            />
            Sharp enough
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.published}
              onChange={(event) => setForm({ ...form, published: event.target.checked })}
            />
            Published
          </label>
        </div>
        {downloadPath ? (
          <p>
            <a href={downloadPath}>Download original</a>
          </p>
        ) : null}
        {useReason ? <p className="studio-photo-note">{useReason}</p> : null}
      </section>

      <section className="studio-photo-section">
        <h3>Details</h3>
        <div className="studio-photo-form">
          <label>
            Title
            <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          </label>
          <label>
            Alt text
            <input value={form.altText} onChange={(event) => setForm({ ...form, altText: event.target.value })} />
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
            Capture technology
            <select
              value={form.imageCaptureType}
              onChange={(event) => setForm({ ...form, imageCaptureType: event.target.value })}
            >
              <option value="">—</option>
              {captureTechnologies.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          {showSuggestion && suggestion ? (
            <div className="studio-photo-suggestion">
              <p>
                Suggested from {form.approximateDate || year}: {suggestion.name}. Confirm before it is saved.
              </p>
              <button
                type="button"
                disabled={!suggestedTech}
                onClick={() => {
                  if (!suggestedTech) return
                  setForm({ ...form, imageCaptureType: String(suggestedTech.id) })
                }}
              >
                Confirm {suggestion.name}
              </button>
            </div>
          ) : null}
        </div>
      </section>

      <section className="studio-photo-section">
        <h3>Source & rights</h3>
        <div className="studio-photo-form">
          <label>
            Source URL
            <input value={form.sourceUrl} onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })} />
          </label>
          <label>
            Institution
            <input
              value={form.institution}
              onChange={(event) => setForm({ ...form, institution: event.target.value })}
            />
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
            Source type
            <select
              value={form.sourceType}
              onChange={(event) => setForm({ ...form, sourceType: event.target.value })}
            >
              <option value="">—</option>
              {SOURCE_PHOTO_SOURCE_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {form.sourceType === 'client' ? (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={form.clientPermission}
                  onChange={(event) => setForm({ ...form, clientPermission: event.target.checked })}
                />
                Client permission
              </label>
              <label>
                Client permission note
                <textarea
                  value={form.clientPermissionNote}
                  onChange={(event) => setForm({ ...form, clientPermissionNote: event.target.value })}
                />
              </label>
            </>
          ) : null}
        </div>
      </section>

      <section className="studio-photo-section">
        <h3>Location</h3>
        <div className="studio-photo-form">
          <label>
            City
            <select
              value={form.city}
              onChange={(event) => {
                const nextCity = event.target.value
                setForm({ ...form, city: nextCity, neighbourhood: '' })
                setNeighbourhoodOverride(false)
              }}
            >
              <option value="">—</option>
              {cities.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </label>
          <p>
            {autoNeighbourhood
              ? `auto: ${autoNeighbourhood.name} (from object pin)`
              : 'auto: none (from object pin)'}
          </p>
          {neighbourhoodOverride ? (
            <>
              <label>
                Neighbourhood override
                <select
                  value={form.neighbourhood}
                  onChange={(event) => setForm({ ...form, neighbourhood: event.target.value })}
                >
                  <option value="">—</option>
                  {districts.map((district) => (
                    <optgroup key={district.id} label={district.name}>
                      {neighbourhoodOptions
                        .filter((item) => item.parentId === district.id)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                  {neighbourhoodOptions
                    .filter((item) => !item.parentId || !districts.some((district) => district.id === item.parentId))
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => {
                  setNeighbourhoodOverride(false)
                  setForm({ ...form, neighbourhood: autoNeighbourhood ? String(autoNeighbourhood.id) : '' })
                }}
              >
                Clear override
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setNeighbourhoodOverride(true)}>
              Override neighbourhood
            </button>
          )}
        </div>
        <div className="studio-photo-pins">
          <button
            type="button"
            onClick={() => setSelectedPin('object')}
            className={selectedPin === 'object' ? 'active studio-photo-pins__object' : 'studio-photo-pins__object'}
          >
            Place object pin
          </button>
          <button
            type="button"
            onClick={() => setSelectedPin('viewpoint')}
            className={
              selectedPin === 'viewpoint' ? 'active studio-photo-pins__viewpoint' : 'studio-photo-pins__viewpoint'
            }
          >
            Place viewpoint pin
          </button>
          <label className="studio-photo-checks__item">
            <input
              type="checkbox"
              checked={form.bearingLocked}
              onChange={(event) => setForm({ ...form, bearingLocked: event.target.checked })}
            />
            Lock bearing
          </label>
        </div>
        <ul className="studio-photo-legend">
          <li>
            <span className="studio-photo-legend__swatch studio-photo-legend__swatch--object" />
            Object
          </li>
          <li>
            <span className="studio-photo-legend__swatch studio-photo-legend__swatch--viewpoint" />
            Viewpoint
          </li>
        </ul>
        <p>Assigned neighbourhood: {assignedName ?? autoNeighbourhood?.name ?? 'none yet'}</p>
        {objectEstimate || viewpointEstimate ? (
          <div className="studio-photo-pins">
            <p className="studio-muted">Dashed pins are card estimates. Drag or confirm them.</p>
            {objectEstimate ? (
              <button type="button" onClick={() => setObjectEstimate(false)}>
                Confirm object pin
              </button>
            ) : null}
            {viewpointEstimate ? (
              <button type="button" onClick={() => setViewpointEstimate(false)}>
                Confirm viewpoint pin
              </button>
            ) : null}
          </div>
        ) : null}
        <StudioPhotoMap
          city={selectedCity?.slug ?? null}
          objectPoint={form.object}
          viewpoint={form.viewpoint}
          objectEstimate={objectEstimate}
          viewpointEstimate={viewpointEstimate}
          selectedPin={selectedPin}
          bearingLocked={form.bearingLocked}
          storedBearing={form.bearing}
          neighbourhoods={cityPlaces}
          onObjectChange={(next) => {
            setObjectEstimate(false)
            setForm({ ...form, object: next })
          }}
          onViewpointChange={(next) => {
            setViewpointEstimate(false)
            setForm({
              ...form,
              viewpoint: next,
              heading: form.heading || photo.bearing || 0,
            })
          }}
        />
      </section>

      <section className="studio-photo-section studio-photo-match">
        <h3>Match today</h3>
        <div className="studio-photo-match__pair">
          <div className="studio-photo-match__source">
            {displayImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={displayImage} alt="" />
            ) : (
              <p className="studio-muted">Web image is still being generated.</p>
            )}
          </div>
          <StreetViewMatch
            embedKey={embedKey}
            viewpoint={form.viewpoint}
            heading={form.heading}
            pitch={form.pitch}
            fov={form.fov}
            panoId={form.panoId}
            onHeading={(heading) => setForm({ ...form, heading })}
            onPitch={(pitch) => setForm({ ...form, pitch })}
            onFov={(fov) => setForm({ ...form, fov })}
            onPanoId={(panoId) => setForm({ ...form, panoId })}
          />
        </div>
      </section>

      <section className="studio-photo-section">
        <h3>Story & notes</h3>
        <div className="studio-photo-form">
          <label>
            Notes
            <textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </label>
          <label>
            Story notes
            <textarea
              value={form.storyNotes}
              onChange={(event) => setForm({ ...form, storyNotes: event.target.value })}
            />
          </label>
        </div>
      </section>

      <section className="studio-photo-section">
        <h3>Linked paintings</h3>
        {linked.length === 0 ? (
          <p className="studio-muted">No paintings link to this photograph yet.</p>
        ) : (
          <ul>
            {linked.map((painting) => (
              <li key={painting.id}>
                <Link href={`/studio/paintings/${painting.id}`}>
                  {painting.title}
                  {painting.role ? ` · ${painting.role}` : ''}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PhotoRecordV2Panel
        ref={v2Ref}
        photoId={photo.id}
        webImageUrl={displayImage}
        crops={crops}
        onCropsChange={setCrops}
        copies={photo.copies as never}
        dateFrom={photo.dateFrom}
        dateTo={photo.dateTo}
        datePrecision={photo.datePrecision}
        depicts={photo.depicts as never}
        objectLat={form.object?.lat ?? null}
        objectLng={form.object?.lng ?? null}
        skyRoom={photo.skyRoom}
        conditionNotes={photo.conditionNotes}
        hold={photo.hold}
        usedIn={photo.usedIn as never}
        status={photo.status}
        statusReason={photo.statusReason}
        duplicates={photo.duplicates}
      />
    </div>
  )
}
