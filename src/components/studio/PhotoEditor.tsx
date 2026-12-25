'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import {
  SOURCE_PHOTO_LICENCE_OPTIONS,
  SOURCE_PHOTO_SOURCE_TYPE_OPTIONS,
  SOURCE_PHOTO_USE_OPTIONS,
} from '@/fields/sourcePhotoShared'
import { parseApproximateDateYear } from '@/hooks/artworkAch'
import { PhotoCardPanel, type PhotoCardCurrentValues } from '@/components/studio/PhotoCardPanel'
import { PhotoLinkedPaintings } from '@/components/studio/PhotoLinkedPaintings'
import {
  PhotoRecordV2Panel,
  type PhotoRecordV2Handle,
} from '@/components/studio/PhotoRecordV2Panel'
import { StreetViewMatch } from '@/components/studio/StreetViewMatch'
import { StudioButton } from '@/components/studio/StudioButton'
import { StudioPhotoMap, type MapPoint, type NeighbourhoodBoundary } from '@/components/studio/StudioPhotoMap'
import { cityFormValue, cityWriteId } from '@/lib/sourcePhotos/cityWrite'
import { streetViewFormFromPhoto, streetViewFromWrite } from '@/lib/sourcePhotos/streetViewWrite'
import { publishStudioSuccess, studioFetch } from '@/lib/studio/studioFetch'
import { setStudioLeaveGuard } from '@/lib/studio/studioLeave'
import { suggestCaptureTechnology } from '@/lib/sourcePhotos/captureSuggestion'
import { findSmallestContainingBoundaryId } from '@/lib/sourcePhotos/geo'
import {
  bearingAfterCard,
  pinsFromCardFields,
  type SourcePhotoCardFields,
} from '@/lib/sourcePhotos/photoCard'

type CaptureTechnologyOption = {
  id: number
  slug?: string | null
  name: string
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
    captureNote?: string | null
    streetView?: {
      panoId?: string | null
      heading?: number | null
      pitch?: number | null
      fov?: number | null
    } | null
    neighbourhood?: { id: number; name?: string | null; slug?: string | null } | number | null
    artworks?: { docs?: Array<{ id: number; title?: string | null } | number> } | null
    linkedArtworks?: Array<{
      id: number
      title?: string | null
      year?: number | null
      thumbnail?: string | null
      role?: string | null
      revisitedSubjectAvailable?: boolean | null
    }> | null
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
  captureNote: string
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
    captureNote: photo.captureNote ?? '',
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
  const formRef = useRef<EditorForm | null>(null)
  const viewerDrag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const [viewerOpen, setViewerOpen] = useState(false)
  const [viewerZoom, setViewerZoom] = useState(1)
  const [viewerPan, setViewerPan] = useState({ x: 0, y: 0 })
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
  const [statusReason, setStatusReason] = useState(photo.statusReason ?? null)
  const [form, setForm] = useState<EditorForm>(() => formFromPhoto(photo, cities))
  formRef.current = form
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(formFromPhoto(photo, cities)))

  function applyPhotoStatus(snapshot: { status: string | null; statusReason: string | null } | null) {
    if (!snapshot?.statusReason) return
    setStatusReason(snapshot.statusReason)
    if (!snapshot.status) return
    const status = snapshot.status
    setForm((current) => {
      const next = { ...current, status }
      formRef.current = next
      return next
    })
    setSavedSnapshot((saved) => {
      try {
        const parsed = JSON.parse(saved) as EditorForm
        parsed.status = status
        return JSON.stringify(parsed)
      } catch {
        return saved
      }
    })
  }

  function patchForm(patch: Partial<EditorForm> | ((current: EditorForm) => EditorForm)) {
    setForm((current) => {
      const next = typeof patch === 'function' ? patch(current) : { ...current, ...patch }
      formRef.current = next
      return next
    })
  }
  const [objectEstimate, setObjectEstimate] = useState(false)
  const [viewpointEstimate, setViewpointEstimate] = useState(false)

  const [recordDirty, setRecordDirty] = useState(false)
  const dirty = JSON.stringify(form) !== savedSnapshot || recordDirty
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
    captureNote: form.captureNote,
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
    objectLat: form.object?.lat ?? '',
    objectLng: form.object?.lng ?? '',
    viewpointPin: form.viewpoint,
    viewpointLat: form.viewpoint?.lat ?? '',
    viewpointLng: form.viewpoint?.lng ?? '',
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
    const pins = pinsFromCardFields(fields)
    const current = formRef.current ?? form
    let nextCity = current.city
    if (fields.city) {
      const cityMatch = cities.find((item) => item.slug === fields.city)
      if (cityMatch) nextCity = String(cityMatch.id)
    }

    let autoNeighbourhoodId: string | null = null
    if (pins.object && !fields.neighbourhood && !neighbourhoodOverride) {
      const places = neighbourhoods.filter(
        (item) => item.level !== 'city' && (!nextCity || String(item.cityId ?? '') === nextCity),
      )
      const matchId = findSmallestContainingBoundaryId(
        pins.object.lat,
        pins.object.lng,
        places.map((item) => ({
          id: item.id,
          boundary: item.boundary,
          city: item.cityId ?? null,
          level: item.level ?? 'neighbourhood',
        })),
        nextCity ? Number(nextCity) : null,
      )
      const match = places.find((item) => item.id === matchId) ?? null
      autoNeighbourhoodId = match ? String(match.id) : ''
      setAssignedName(match?.name ?? null)
    }

    patchForm((state) => {
      const next = { ...state }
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
      if (fields.captureNote !== undefined) next.captureNote = fields.captureNote
      if (fields.neighbourhood) {
        const match = neighbourhoods.find((item) => item.slug === fields.neighbourhood)
        if (match) {
          next.neighbourhood = String(match.id)
          setNeighbourhoodOverride(true)
          setAssignedName(match.name)
        }
      } else if (autoNeighbourhoodId != null) {
        next.neighbourhood = autoNeighbourhoodId
      }
      if (pins.object) next.object = pins.object
      if (pins.viewpoint) next.viewpoint = pins.viewpoint
      if (
        pins.object ||
        pins.viewpoint ||
        fields.bearing !== undefined ||
        fields.bearingLocked !== undefined
      ) {
        const bearing = bearingAfterCard({
          bearing: fields.bearing,
          bearingLocked: fields.bearingLocked,
          object: pins.object ?? state.object,
          viewpoint: pins.viewpoint ?? state.viewpoint,
          currentBearing: state.bearing,
          currentLocked: state.bearingLocked,
        })
        next.bearing = bearing.bearing
        next.bearingLocked = bearing.locked
      }
      if (fields.streetView) {
        const street = streetViewFromWrite(fields.streetView)
        if (street?.heading != null) next.heading = street.heading
        if (street?.pitch != null) next.pitch = street.pitch
        if (street?.fov != null) next.fov = street.fov
        if (fields.streetView.panoId !== undefined) next.panoId = street?.panoId ?? ''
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
    if (pins.object) setObjectEstimate(true)
    if (pins.viewpoint) setViewpointEstimate(true)
  }

  useEffect(() => {
    setStudioLeaveGuard(() => {
      if (!dirty) return true
      return window.confirm('You have unsaved changes. Leave this page?')
    })
    return () => setStudioLeaveGuard(null)
  }, [dirty])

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

  async function save() {
    setSaving(true)
    setMessage(null)
    const current = formRef.current ?? form
    try {
      const result = await studioFetch(`/api/studio/photos/${photo.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(v2Ref.current?.getWrite() ?? {}),
          title: current.title,
          altText: current.altText,
          creator: current.creator,
          approximateDate: current.approximateDate,
          sourceUrl: current.sourceUrl,
          institution: current.institution,
          licence: current.licence || undefined,
          licenceUrl: current.licenceUrl,
          city: cityWriteId(current.city, cities),
          use: current.use || undefined,
          published: current.published,
          fitsA4: current.fitsA4,
          fitsA3: current.fitsA3,
          sharpEnough: current.sharpEnough,
          notes: current.notes,
          storyNotes: current.storyNotes,
          imageCaptureType: current.imageCaptureType ? Number(current.imageCaptureType) : null,
          captureNote: current.captureNote,
          neighbourhood: neighbourhoodOverride && current.neighbourhood ? Number(current.neighbourhood) : null,
          neighbourhoodOverride,
          bearing: current.bearingLocked ? current.bearing : undefined,
          bearingLocked: current.bearingLocked,
          objectLat: current.object?.lat ?? null,
          objectLng: current.object?.lng ?? null,
          viewpointLat: current.viewpoint?.lat ?? null,
          viewpointLng: current.viewpoint?.lng ?? null,
          streetView: streetViewFromWrite({
            panoId: current.panoId || null,
            heading: current.heading,
            pitch: current.pitch,
            fov: current.fov,
          }),
          sourceType: current.sourceType || undefined,
          clientPermission: current.clientPermission,
          clientPermissionNote: current.clientPermissionNote,
          skyRoom: current.skyRoom || undefined,
          dateFrom: current.dateFrom ? Number(current.dateFrom) : undefined,
          dateTo: current.dateTo ? Number(current.dateTo) : undefined,
          datePrecision: current.datePrecision || undefined,
          conditionNotes: current.conditionNotes || undefined,
        }),
      })
      const json = result.data as {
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
          status?: string | null
          statusReason?: string | null
        }
      }
      if (!result.ok) {
        setMessage(result.message || 'Save failed.')
        return
      }
      const savedNeighbourhood = json.photo?.neighbourhood
      let nextForm = current
      if (savedNeighbourhood && typeof savedNeighbourhood === 'object') {
        setAssignedName(savedNeighbourhood.name ?? `Neighbourhood ${savedNeighbourhood.id}`)
        nextForm = { ...nextForm, neighbourhood: String(savedNeighbourhood.id) }
      } else if (typeof savedNeighbourhood === 'number') {
        const match = neighbourhoods.find((item) => item.id === savedNeighbourhood)
        setAssignedName(match?.name ?? `Neighbourhood ${savedNeighbourhood}`)
        nextForm = { ...nextForm, neighbourhood: String(savedNeighbourhood) }
      } else {
        setAssignedName(null)
        nextForm = { ...nextForm, neighbourhood: '' }
      }
      if (typeof json.photo?.bearing === 'number') {
        nextForm = { ...nextForm, bearing: json.photo.bearing }
      }
      if (json.photo?.city !== undefined) {
        nextForm = { ...nextForm, city: cityFormValue(json.photo.city, cities) }
      }
      const savedStreet = streetViewFormFromPhoto({
        bearing: nextForm.bearing,
        streetView: json.photo?.streetView ?? {
          panoId: current.panoId,
          heading: current.heading,
          pitch: current.pitch,
          fov: current.fov,
        },
      })
      nextForm = { ...nextForm, ...savedStreet }
      if (json.photo?.neighbourhoodOverride != null) {
        setNeighbourhoodOverride(Boolean(json.photo.neighbourhoodOverride))
      }
      if (typeof json.photo?.status === 'string') {
        nextForm = { ...nextForm, status: json.photo.status }
      }
      if (typeof json.photo?.statusReason === 'string') {
        setStatusReason(json.photo.statusReason)
      }
      formRef.current = nextForm
      setForm(nextForm)
      setSavedSnapshot(JSON.stringify(nextForm))
      setObjectEstimate(false)
      setViewpointEstimate(false)
      setRecordDirty(false)
      setMessage('Saved')
      publishStudioSuccess('Saved')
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
        <p
          className={message && message !== 'Saved' ? 'studio-inline-error' : 'studio-photo-savebar__status'}
          aria-live="polite"
        >
          {message && message !== 'Saved' ? message : dirty ? 'Unsaved changes' : message === 'Saved' ? 'Saved' : ''}
        </p>
        <StudioButton type="button" variant="primary" loading={saving} onClick={() => void save()}>
          {saving ? 'Saving…' : 'Save'}
        </StudioButton>
      </div>

      <p className="studio-photo-status-badge">{statusReason || form.status}</p>

      <PhotoCardPanel
        current={cardCurrent}
        resolveCaptureSlug={(slug) => captureTechnologies.some((item) => item.slug === slug)}
        resolveNeighbourhoodSlug={(slug) => neighbourhoods.some((item) => item.slug === slug)}
        onApply={applyCardFields}
      />

      <div className="studio-photo-hero">
        {displayImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displayImage}
            alt={form.altText || form.title}
            onClick={() => {
              setViewerOpen(true)
              setViewerZoom(1)
              setViewerPan({ x: 0, y: 0 })
            }}
          />
        ) : (
          sourceImage
        )}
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
              onChange={(event) => patchForm({ fitsA4: event.target.checked })}
            />
            Fits A4
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.fitsA3}
              onChange={(event) => patchForm({ fitsA3: event.target.checked })}
            />
            Fits A3
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.sharpEnough}
              onChange={(event) => patchForm({ sharpEnough: event.target.checked })}
            />
            Sharp enough
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.published}
              onChange={(event) => patchForm({ published: event.target.checked })}
            />
            Published
          </label>
        </div>
        {downloadPath ? (
          <p>
            <StudioButton href={downloadPath} variant="secondary">
              Download original
            </StudioButton>
          </p>
        ) : null}
        {useReason ? <p className="studio-photo-note">{useReason}</p> : null}
      </section>

      <section className="studio-photo-section">
        <h3>Details</h3>
        <div className="studio-photo-form">
          <label>
            Title
            <input value={form.title} onChange={(event) => patchForm({ title: event.target.value })} />
          </label>
          <label>
            Alt text
            <input value={form.altText} onChange={(event) => patchForm({ altText: event.target.value })} />
          </label>
          <label>
            Creator
            <input value={form.creator} onChange={(event) => patchForm({ creator: event.target.value })} />
          </label>
          <label>
            Approximate date
            <input
              value={form.approximateDate}
              onChange={(event) => patchForm({ approximateDate: event.target.value })}
            />
          </label>
          <label>
            Capture technology
            <select
              value={form.imageCaptureType}
              onChange={(event) => patchForm({ imageCaptureType: event.target.value })}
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
              <StudioButton
                type="button"
                variant="secondary"
                disabled={!suggestedTech}
                onClick={() => {
                  if (!suggestedTech) return
                  patchForm({ imageCaptureType: String(suggestedTech.id) })
                }}
              >
                Confirm {suggestion.name}
              </StudioButton>
            </div>
          ) : null}
          <label>
            Capture note
            <input
              value={form.captureNote}
              onChange={(event) => patchForm({ captureNote: event.target.value })}
            />
          </label>
          <p className="studio-muted">
            What you can see in this picture because of how it was made. Only if the process is known.
          </p>
        </div>
      </section>

      <section className="studio-photo-section">
        <h3>Source & rights</h3>
        <div className="studio-photo-form">
          <label>
            Source URL
            <input value={form.sourceUrl} onChange={(event) => patchForm({ sourceUrl: event.target.value })} />
          </label>
          <label>
            Institution
            <input
              value={form.institution}
              onChange={(event) => patchForm({ institution: event.target.value })}
            />
          </label>
          <label>
            Licence
            <select value={form.licence} onChange={(event) => patchForm({ licence: event.target.value })}>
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
              onChange={(event) => patchForm({ licenceUrl: event.target.value })}
            />
          </label>
          <label>
            Use
            <select value={form.use} onChange={(event) => patchForm({ use: event.target.value })}>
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
              onChange={(event) => patchForm({ sourceType: event.target.value })}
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
                  onChange={(event) => patchForm({ clientPermission: event.target.checked })}
                />
                Client permission
              </label>
              <label>
                Client permission note
                <textarea
                  value={form.clientPermissionNote}
                  onChange={(event) => patchForm({ clientPermissionNote: event.target.value })}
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
                patchForm({ city: nextCity, neighbourhood: '' })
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
                  onChange={(event) => patchForm({ neighbourhood: event.target.value })}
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
              <StudioButton
                type="button"
                variant="subtle"
                size="small"
                onClick={() => {
                  setNeighbourhoodOverride(false)
                  patchForm({ neighbourhood: autoNeighbourhood ? String(autoNeighbourhood.id) : '' })
                }}
              >
                Clear override
              </StudioButton>
            </>
          ) : (
            <StudioButton type="button" variant="secondary" onClick={() => setNeighbourhoodOverride(true)}>
              Override neighbourhood
            </StudioButton>
          )}
        </div>
        <div className="studio-photo-pins">
          <StudioButton
            type="button"
            variant="secondary"
            pressed={selectedPin === 'object'}
            className="studio-photo-pins__object"
            onClick={() => setSelectedPin('object')}
          >
            Place object pin
          </StudioButton>
          <StudioButton
            type="button"
            variant="secondary"
            pressed={selectedPin === 'viewpoint'}
            className="studio-photo-pins__viewpoint"
            onClick={() => setSelectedPin('viewpoint')}
          >
            Place viewpoint pin
          </StudioButton>
          <label className="studio-photo-checks__item">
            <input
              type="checkbox"
              checked={form.bearingLocked}
              onChange={(event) => patchForm({ bearingLocked: event.target.checked })}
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
              <StudioButton type="button" variant="secondary" onClick={() => setObjectEstimate(false)}>
                Confirm object pin
              </StudioButton>
            ) : null}
            {viewpointEstimate ? (
              <StudioButton type="button" variant="secondary" onClick={() => setViewpointEstimate(false)}>
                Confirm viewpoint pin
              </StudioButton>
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
            patchForm({ object: next })
          }}
          onViewpointChange={(next) => {
            setViewpointEstimate(false)
            patchForm((current) => ({
              ...current,
              viewpoint: next,
              heading: current.heading || photo.bearing || 0,
            }))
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
            onHeading={(heading) => patchForm({ heading })}
            onPitch={(pitch) => patchForm({ pitch })}
            onFov={(fov) => patchForm({ fov })}
            onPanoId={(panoId) => patchForm({ panoId })}
          />
        </div>
      </section>

      <section className="studio-photo-section">
        <h3>Story & notes</h3>
        <div className="studio-photo-form">
          <label>
            Notes
            <textarea value={form.notes} onChange={(event) => patchForm({ notes: event.target.value })} />
          </label>
          <label>
            Story notes
            <textarea
              value={form.storyNotes}
              onChange={(event) => patchForm({ storyNotes: event.target.value })}
            />
          </label>
        </div>
      </section>

      <PhotoLinkedPaintings
        photoId={photo.id}
        initial={photo.linkedArtworks ?? []}
        onStatus={applyPhotoStatus}
      />

      <PhotoRecordV2Panel
        ref={v2Ref}
        photoId={photo.id}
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
        onUnsaved={() => setRecordDirty(true)}
      />
    </div>
  )
}
