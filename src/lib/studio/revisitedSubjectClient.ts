import { studioFetch } from '@/lib/studio/studioFetch'

export type RevisitedPhotoStatus = {
  id: number
  status: string | null
  statusReason: string | null
}

export async function setStudioRevisitedSubject(
  artworkId: number,
  revisitedSubjectAvailable: boolean,
): Promise<
  | { ok: true; revisitedSubjectAvailable: boolean; photos: RevisitedPhotoStatus[] }
  | { ok: false; error: string }
> {
  const result = await studioFetch(`/api/studio/paintings/${artworkId}/revisited`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ revisitedSubjectAvailable }),
  })
  if (!result.ok) return { ok: false, error: result.message || 'Could not update the painting.' }
  const photos = Array.isArray(result.data.photos) ? result.data.photos : []
  return {
    ok: true,
    revisitedSubjectAvailable: result.data.revisitedSubjectAvailable === true,
    photos: photos.flatMap((item) => {
      if (!item || typeof item !== 'object') return []
      const row = item as { id?: unknown; status?: unknown; statusReason?: unknown }
      const id = typeof row.id === 'number' ? row.id : Number(row.id)
      if (!Number.isFinite(id)) return []
      return [
        {
          id,
          status: typeof row.status === 'string' ? row.status : null,
          statusReason: typeof row.statusReason === 'string' ? row.statusReason : null,
        },
      ]
    }),
  }
}
