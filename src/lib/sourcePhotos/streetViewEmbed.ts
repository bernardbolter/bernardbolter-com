export type StreetViewCamera = {
  key?: string | null
  viewpoint: { lat: number; lng: number } | null
  heading: number
  pitch: number
  fov: number
  panoId?: string | null
  /** When false, the stored pano id is omitted and the viewpoint is used. */
  useStoredPano?: boolean
}

function cameraParams(args: StreetViewCamera, includePano: boolean): URLSearchParams {
  const params = new URLSearchParams({
    heading: String(args.heading),
    pitch: String(args.pitch),
    fov: String(args.fov),
  })
  if (args.viewpoint) {
    params.set('location', `${args.viewpoint.lat},${args.viewpoint.lng}`)
  }
  const panoId = args.panoId?.trim() ?? ''
  if (includePano && panoId && args.useStoredPano !== false) {
    params.set('pano', panoId)
  }
  return params
}

/** Embed URL. Location is always sent when known, so a missing pano falls back to the nearest view. */
export function streetViewEmbedUrl(args: StreetViewCamera): string | null {
  if (!args.key || !args.viewpoint) return null
  const params = cameraParams(args, true)
  params.set('key', args.key)
  return `https://www.google.com/maps/embed/v1/streetview?${params.toString()}`
}

export function streetViewMapsUrl(args: Omit<StreetViewCamera, 'key'>): string | null {
  if (!args.viewpoint) return null
  const params = new URLSearchParams({
    api: '1',
    map_action: 'pano',
    viewpoint: `${args.viewpoint.lat},${args.viewpoint.lng}`,
    heading: String(args.heading),
    pitch: String(args.pitch),
    fov: String(args.fov),
  })
  const panoId = args.panoId?.trim() ?? ''
  if (panoId && args.useStoredPano !== false) params.set('pano', panoId)
  return `https://www.google.com/maps/@?${params.toString()}`
}

/**
 * A deleted or replaced panorama thumbnail answers 400.
 * A live panorama answers with an image. Anything else is unknown.
 */
export async function storedPanoLoads(panoId: string): Promise<boolean | null> {
  const id = panoId.trim()
  if (!id) return null
  const url = `https://streetviewpixels-pa.googleapis.com/v1/thumbnail?panoid=${encodeURIComponent(id)}&cb_client=maps_sv.tactile&w=16&h=16&yaw=0&pitch=0&thumbfov=90`
  try {
    const response = await fetch(url)
    if (response.status === 400) return false
    const type = response.headers.get('content-type') ?? ''
    if (response.ok && type.includes('image')) return true
    return null
  } catch {
    return null
  }
}
