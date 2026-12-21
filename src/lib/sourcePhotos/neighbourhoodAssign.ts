export type NeighbourhoodAssignInput = {
  override: boolean
  overrideId: number | null
  autoId: number | null
}

/** Auto comes from the object pin. An override is kept until it is cleared. */
export function resolveAssignedNeighbourhood(input: NeighbourhoodAssignInput): {
  neighbourhoodId: number | null
  source: 'override' | 'auto' | 'none'
} {
  if (input.override && input.overrideId != null) {
    return { neighbourhoodId: input.overrideId, source: 'override' }
  }
  if (input.autoId != null) {
    return { neighbourhoodId: input.autoId, source: 'auto' }
  }
  return { neighbourhoodId: null, source: 'none' }
}

export function displayBearing(args: {
  stored: number | null
  locked: boolean
  computed: number | null
}): number | null {
  if (args.locked && args.stored != null) return args.stored
  return args.computed ?? args.stored
}

export function slugUniqueInCity(
  slug: string,
  cityId: number,
  existing: Array<{ id: number; slug: string; cityId: number | null }>,
  selfId?: number | null,
): boolean {
  return !existing.some(
    (item) => item.slug === slug && item.cityId === cityId && item.id !== selfId,
  )
}
