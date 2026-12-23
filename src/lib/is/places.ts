import { relationId } from './ids'
import type { PlaceLevel, PlaceNode } from './types'

export function placeById(places: PlaceNode[], id: string | null): PlaceNode | null {
  if (!id) return null
  return places.find((place) => String(place.id) === id) ?? null
}

export function ancestorIds(places: PlaceNode[], startId: string | null): string[] {
  const ids: string[] = []
  let current = startId
  const seen = new Set<string>()
  while (current && !seen.has(current)) {
    seen.add(current)
    ids.push(current)
    const node = placeById(places, current)
    current = relationId(node?.parentId) ?? (node?.level === 'city' ? null : relationId(node?.cityId))
  }
  return ids
}

export function paintingPlaceChain(opts: {
  places: PlaceNode[]
  neighbourhoodId?: string | null
  districtId?: string | null
  cityId?: string | null
}): string[] {
  const start = opts.neighbourhoodId || opts.districtId || opts.cityId || null
  const chain = ancestorIds(opts.places, start)
  if (opts.districtId && !chain.includes(opts.districtId)) chain.push(opts.districtId)
  if (opts.cityId && !chain.includes(opts.cityId)) chain.push(opts.cityId)
  return chain
}

/** A moment with a place counts there and in the areas inside it. */
export function momentPlaceMatches(
  momentPlaceIds: string[],
  paintingChain: string[],
): boolean {
  if (momentPlaceIds.length === 0) return true
  return momentPlaceIds.some((id) => paintingChain.includes(id))
}

export function linePlaceLevel(opts: {
  artworkIds: string[]
  placeIds: string[]
  paintingId: string
  neighbourhoodId?: string | null
  districtId?: string | null
  cityId?: string | null
}): PlaceLevel | null {
  if (opts.artworkIds.includes(opts.paintingId)) return 'painting'
  if (opts.placeIds.length === 0 && opts.artworkIds.length === 0) return 'anywhere'
  if (opts.neighbourhoodId && opts.placeIds.includes(opts.neighbourhoodId)) return 'neighbourhood'
  if (opts.districtId && opts.placeIds.includes(opts.districtId)) return 'district'
  if (opts.cityId && opts.placeIds.includes(opts.cityId)) return 'city'
  return null
}
