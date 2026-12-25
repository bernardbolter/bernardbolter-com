/** Same rule as `/api/pool`. */
export function photoCanBePainted(photo: {
  published?: boolean | null
  use?: string | null
  status?: string | null
  sourceType?: string | null
}): boolean {
  if (photo.published !== true) return false
  if (photo.sourceType === 'client') return false
  if (photo.use !== 'paintable') return false
  return photo.status === 'available' || photo.status === 'open-for-repainting'
}
