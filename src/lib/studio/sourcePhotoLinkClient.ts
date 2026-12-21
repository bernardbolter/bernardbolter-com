import { studioFetch } from '@/lib/studio/studioFetch'

export type StudioLinkRole = 'main' | 'secondary' | 'reference'

export type StudioLinkMutation = {
  ok: true
  links: Array<{ photo: number; role: StudioLinkRole }>
  photoStatus: { id: number; status: string | null; statusReason: string | null } | null
  replacedPhotoStatus: { id: number; status: string | null; statusReason: string | null } | null
  revisitedSubjectAvailable?: boolean
}

export type StudioLinkFailure = {
  ok: false
  error: string
  code?: 'main-exists'
  existingMainPhotoId?: number
}

function failure(result: Awaited<ReturnType<typeof studioFetch>>, fallback: string): StudioLinkFailure {
  return {
    ok: false,
    error: result.message || fallback,
    code: result.data.code === 'main-exists' ? 'main-exists' : undefined,
    existingMainPhotoId:
      typeof result.data.existingMainPhotoId === 'number' ? result.data.existingMainPhotoId : undefined,
  }
}

export async function addStudioSourcePhotoLink(args: {
  artworkId: number
  photoId: number
  role: StudioLinkRole
  replaceMain?: boolean
}): Promise<StudioLinkMutation | StudioLinkFailure> {
  const result = await studioFetch(`/api/studio/paintings/${args.artworkId}/source-photo-link`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      photoId: args.photoId,
      role: args.role,
      replaceMain: args.replaceMain === true,
    }),
  })
  if (!result.ok) return failure(result, 'Could not link.')
  return result.data as unknown as StudioLinkMutation
}

export async function removeStudioSourcePhotoLink(
  artworkId: number,
  photoId: number,
): Promise<StudioLinkMutation | StudioLinkFailure> {
  const result = await studioFetch(
    `/api/studio/paintings/${artworkId}/source-photo-link?photoId=${photoId}`,
    { method: 'DELETE' },
  )
  if (!result.ok) return failure(result, 'Could not remove the link.')
  return result.data as unknown as StudioLinkMutation
}

export async function reorderStudioSourcePhotoLinks(
  artworkId: number,
  links: Array<{ photo: number; role: StudioLinkRole }>,
): Promise<StudioLinkMutation | StudioLinkFailure> {
  const result = await studioFetch(`/api/studio/paintings/${artworkId}/source-photo-link`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ links }),
  })
  if (!result.ok) return failure(result, 'Could not save the links.')
  return result.data as unknown as StudioLinkMutation
}
