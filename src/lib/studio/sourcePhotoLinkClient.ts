export type StudioLinkRole = 'main' | 'secondary' | 'reference'

export type StudioLinkMutation = {
  ok: true
  links: Array<{ photo: number; role: StudioLinkRole }>
  photoStatus: { id: number; status: string | null; statusReason: string | null } | null
  replacedPhotoStatus: { id: number; status: string | null; statusReason: string | null } | null
}

export type StudioLinkFailure = {
  ok: false
  error: string
  code?: 'main-exists'
  existingMainPhotoId?: number
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  return (await response.json().catch(() => ({}))) as Record<string, unknown>
}

export async function addStudioSourcePhotoLink(args: {
  artworkId: number
  photoId: number
  role: StudioLinkRole
  replaceMain?: boolean
}): Promise<StudioLinkMutation | StudioLinkFailure> {
  const response = await fetch(`/api/studio/paintings/${args.artworkId}/source-photo-link`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      photoId: args.photoId,
      role: args.role,
      replaceMain: args.replaceMain === true,
    }),
  })
  const json = await readJson(response)
  if (!response.ok) {
    return {
      ok: false,
      error: typeof json.error === 'string' ? json.error : 'Could not link.',
      code: json.code === 'main-exists' ? 'main-exists' : undefined,
      existingMainPhotoId:
        typeof json.existingMainPhotoId === 'number' ? json.existingMainPhotoId : undefined,
    }
  }
  return json as unknown as StudioLinkMutation
}

export async function removeStudioSourcePhotoLink(
  artworkId: number,
  photoId: number,
): Promise<StudioLinkMutation | StudioLinkFailure> {
  const response = await fetch(
    `/api/studio/paintings/${artworkId}/source-photo-link?photoId=${photoId}`,
    { method: 'DELETE' },
  )
  const json = await readJson(response)
  if (!response.ok) {
    return { ok: false, error: typeof json.error === 'string' ? json.error : 'Could not remove the link.' }
  }
  return json as unknown as StudioLinkMutation
}

export async function reorderStudioSourcePhotoLinks(
  artworkId: number,
  links: Array<{ photo: number; role: StudioLinkRole }>,
): Promise<StudioLinkMutation | StudioLinkFailure> {
  const response = await fetch(`/api/studio/paintings/${artworkId}/source-photo-link`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ links }),
  })
  const json = await readJson(response)
  if (!response.ok) {
    return {
      ok: false,
      error: typeof json.error === 'string' ? json.error : 'Could not save the links.',
      code: json.code === 'main-exists' ? 'main-exists' : undefined,
    }
  }
  return json as unknown as StudioLinkMutation
}
