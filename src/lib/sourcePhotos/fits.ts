export const FITS_A4_LONG_SIDE = 1500
export const FITS_A3_LONG_SIDE = 2120

export function longSidePx(width: number, height: number): number {
  return Math.max(width, height)
}

export function fitsFromDimensions(
  width: number,
  height: number,
): { fitsA4: boolean; fitsA3: boolean } {
  const longSide = longSidePx(width, height)
  return {
    fitsA4: longSide >= FITS_A4_LONG_SIDE,
    fitsA3: longSide >= FITS_A3_LONG_SIDE,
  }
}

/**
 * Keep a manual fitsA4/fitsA3 value unless the original file changed.
 * On create, or when the original relation/filename changes, use the computed flags.
 */
export function resolveFitsFlags(args: {
  originalChanged: boolean
  computed: { fitsA4: boolean; fitsA3: boolean }
  incomingA4: unknown
  incomingA3: unknown
  previousA4: unknown
  previousA3: unknown
}): { fitsA4: boolean; fitsA3: boolean } {
  if (args.originalChanged) return args.computed
  return {
    fitsA4:
      typeof args.incomingA4 === 'boolean'
        ? args.incomingA4
        : typeof args.previousA4 === 'boolean'
          ? args.previousA4
          : args.computed.fitsA4,
    fitsA3:
      typeof args.incomingA3 === 'boolean'
        ? args.incomingA3
        : typeof args.previousA3 === 'boolean'
          ? args.previousA3
          : args.computed.fitsA3,
  }
}

export function relationId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id: unknown }).id
    if (typeof id === 'number' && Number.isFinite(id)) return id
  }
  return null
}

export function originalRelationChanged(previous: unknown, incoming: unknown): boolean {
  return relationId(previous) !== relationId(incoming)
}
