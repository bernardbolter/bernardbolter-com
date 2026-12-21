export type StreetViewWrite = {
  panoId?: string | null
  heading?: number | string | null
  pitch?: number | string | null
  fov?: number | string | null
}

function asStreetNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

export function streetViewFromWrite(value: StreetViewWrite | null | undefined): {
  panoId: string | null
  heading: number | null
  pitch: number | null
  fov: number | null
} | undefined {
  if (!value) return undefined
  return {
    panoId: typeof value.panoId === 'string' && value.panoId.trim() ? value.panoId.trim() : null,
    heading: asStreetNumber(value.heading),
    pitch: asStreetNumber(value.pitch),
    fov: asStreetNumber(value.fov),
  }
}

export function streetViewFormFromPhoto(photo: {
  bearing?: number | null
  streetView?: StreetViewWrite | null
}): { heading: number; pitch: number; fov: number; panoId: string } {
  return {
    heading: asStreetNumber(photo.streetView?.heading) ?? photo.bearing ?? 0,
    pitch: asStreetNumber(photo.streetView?.pitch) ?? 0,
    fov: asStreetNumber(photo.streetView?.fov) ?? 90,
    panoId: photo.streetView?.panoId ?? '',
  }
}

export function streetViewSaveReload(value: StreetViewWrite): {
  heading: number
  pitch: number
  fov: number
  panoId: string
} {
  return streetViewFormFromPhoto({ streetView: streetViewFromWrite(value) })
}
