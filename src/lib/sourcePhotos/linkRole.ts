export type SourcePhotoLinkRoleName = 'main' | 'secondary' | 'reference'

/** Main when the painting has no main photo yet; otherwise secondary. */
export function defaultSourcePhotoLinkRole(mainPhotoId: number | null | undefined): 'main' | 'secondary' {
  return mainPhotoId == null ? 'main' : 'secondary'
}

export function linkSuggestionLabel(
  role: SourcePhotoLinkRoleName,
  title: string,
  year?: number | null,
): string {
  const yearBit = year != null ? ` · ${year}` : ''
  return `Link as ${role}? ${title}${yearBit}`
}
