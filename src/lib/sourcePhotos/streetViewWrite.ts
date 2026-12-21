export type StreetViewWrite = {
  panoId?: string | null
  heading?: number | null
  pitch?: number | null
  fov?: number | null
}

export function streetViewFromWrite(value: StreetViewWrite | null | undefined): StreetViewWrite | undefined {
  if (!value) return undefined
  return {
    panoId: typeof value.panoId === 'string' && value.panoId.trim() ? value.panoId.trim() : null,
    heading: typeof value.heading === 'number' && Number.isFinite(value.heading) ? value.heading : null,
    pitch: typeof value.pitch === 'number' && Number.isFinite(value.pitch) ? value.pitch : null,
    fov: typeof value.fov === 'number' && Number.isFinite(value.fov) ? value.fov : null,
  }
}

export function streetViewFormFromPhoto(photo: {
  bearing?: number | null
  streetView?: StreetViewWrite | null
}): { heading: number; pitch: number; fov: number; panoId: string } {
  return {
    heading: photo.streetView?.heading ?? photo.bearing ?? 0,
    pitch: photo.streetView?.pitch ?? 0,
    fov: photo.streetView?.fov ?? 90,
    panoId: photo.streetView?.panoId ?? '',
  }
}
