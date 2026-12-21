import type { CollectionBeforeChangeHook } from 'payload'

import { parseApproximateDateYear } from '@/hooks/artworkAch'
import { cityRelationId } from '@/lib/sourcePhotos/cityRelation'
import { buildSourcePhotoCredit } from '@/lib/sourcePhotos/credit'
import { resolveAssignedNeighbourhood } from '@/lib/sourcePhotos/neighbourhoodAssign'
import { parsePhotoDatePrecision } from '@/lib/sourcePhotos/dates'
import {
  originalRelationChanged,
  relationId,
  resolveFitsFlags,
} from '@/lib/sourcePhotos/fits'
import {
  bearingDegrees,
  findSmallestContainingBoundaryId,
  isFiniteCoord,
} from '@/lib/sourcePhotos/geo'
import { linkedArtworksForPhoto } from '@/lib/sourcePhotos/recomputeStatus'
import { computeSourcePhotoStatus } from '@/lib/sourcePhotos/status'

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function neighbourhoodOverrideOn(args: {
  incomingFlag: unknown
  previousFlag: unknown
  incomingNeighbourhood: unknown
  previousNeighbourhood: unknown
  operation: string
}): boolean {
  if (args.incomingFlag === false) return false
  if (args.incomingFlag === true) return true
  if (args.previousFlag === true) return true
  const incomingId = relationId(args.incomingNeighbourhood)
  const previousId = relationId(args.previousNeighbourhood)
  if (args.operation === 'create') return incomingId != null
  return incomingId != null && incomingId !== previousId
}

function dateFieldsEmpty(data: Record<string, unknown>, originalDoc: Record<string, unknown> | undefined) {
  const from = data.dateFrom !== undefined ? data.dateFrom : originalDoc?.dateFrom
  const to = data.dateTo !== undefined ? data.dateTo : originalDoc?.dateTo
  const precision = data.datePrecision !== undefined ? data.datePrecision : originalDoc?.datePrecision
  return from == null && to == null && (precision == null || precision === '')
}

export const sourcePhotosBeforeChange: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  operation,
  req,
  context,
}) => {
  if (!data) return data

  // Crops stay on the table until the next schema cleanup, but nothing writes them.
  delete data.crops

  data.approximateDateYear = parseApproximateDateYear(
    data.approximateDate !== undefined ? data.approximateDate : originalDoc?.approximateDate,
  )

  const approximateDate =
    data.approximateDate !== undefined ? data.approximateDate : originalDoc?.approximateDate
  if (dateFieldsEmpty(data as Record<string, unknown>, originalDoc as Record<string, unknown> | undefined)) {
    const parsed = parsePhotoDatePrecision(approximateDate)
    if (parsed.dateFrom != null) data.dateFrom = parsed.dateFrom
    if (parsed.dateTo != null) data.dateTo = parsed.dateTo
    if (parsed.datePrecision) data.datePrecision = parsed.datePrecision
  }

  const sourceType = data.sourceType !== undefined ? data.sourceType : originalDoc?.sourceType
  if (sourceType === 'client') {
    data.published = false
  }

  if (Array.isArray(data.copies)) {
    let seenOriginal = false
    data.copies = data.copies.map((copy: Record<string, unknown>) => {
      if (!copy?.isOriginal) return copy
      if (seenOriginal) return { ...copy, isOriginal: false }
      seenOriginal = true
      return copy
    })
  }

  data.credit = buildSourcePhotoCredit({
    ...(originalDoc as Record<string, unknown> | undefined),
    ...(data as Record<string, unknown>),
  })

  const originalChanged =
    operation === 'create' ||
    (data.original !== undefined && originalRelationChanged(originalDoc?.original, data.original))

  const pixelWidth = asNumber(data.pixelWidth) ?? asNumber(originalDoc?.pixelWidth)
  const pixelHeight = asNumber(data.pixelHeight) ?? asNumber(originalDoc?.pixelHeight)

  if (!originalChanged && pixelWidth != null && pixelHeight != null) {
    const computed = {
      fitsA4: Math.max(pixelWidth, pixelHeight) >= 1500,
      fitsA3: Math.max(pixelWidth, pixelHeight) >= 2120,
    }
    const resolved = resolveFitsFlags({
      originalChanged: false,
      computed,
      incomingA4: data.fitsA4,
      incomingA3: data.fitsA3,
      previousA4: originalDoc?.fitsA4,
      previousA3: originalDoc?.fitsA3,
    })
    data.fitsA4 = resolved.fitsA4
    data.fitsA3 = resolved.fitsA3
  } else if (!originalChanged) {
    if (data.fitsA4 === undefined && originalDoc?.fitsA4 !== undefined) {
      data.fitsA4 = originalDoc.fitsA4
    }
    if (data.fitsA3 === undefined && originalDoc?.fitsA3 !== undefined) {
      data.fitsA3 = originalDoc.fitsA3
    }
  }

  const viewpointLat = asNumber(data.viewpointLat) ?? asNumber(originalDoc?.viewpointLat)
  const viewpointLng = asNumber(data.viewpointLng) ?? asNumber(originalDoc?.viewpointLng)
  const objectLat = asNumber(data.objectLat) ?? asNumber(originalDoc?.objectLat)
  const objectLng = asNumber(data.objectLng) ?? asNumber(originalDoc?.objectLng)
  const bearingLocked = Boolean(data.bearingLocked ?? originalDoc?.bearingLocked ?? false)
  const incomingBearing = data.bearing !== undefined ? data.bearing : originalDoc?.bearing
  const bearingEmpty = incomingBearing == null || incomingBearing === ''

  if (
    isFiniteCoord(viewpointLat) &&
    isFiniteCoord(viewpointLng) &&
    isFiniteCoord(objectLat) &&
    isFiniteCoord(objectLng) &&
    (bearingEmpty || !bearingLocked)
  ) {
    data.bearing = bearingDegrees(viewpointLat, viewpointLng, objectLat, objectLng)
  }

  const neighbourhoodIncoming =
    data.neighbourhood !== undefined ? data.neighbourhood : originalDoc?.neighbourhood
  const override = neighbourhoodOverrideOn({
    incomingFlag: data.neighbourhoodOverride,
    previousFlag: originalDoc?.neighbourhoodOverride,
    incomingNeighbourhood: data.neighbourhood !== undefined ? data.neighbourhood : neighbourhoodIncoming,
    previousNeighbourhood: originalDoc?.neighbourhood,
    operation,
  })
  data.neighbourhoodOverride = override

  let autoId: number | null = null
  const cityId = cityRelationId(data.city !== undefined ? data.city : originalDoc?.city)
  if (isFiniteCoord(objectLat) && isFiniteCoord(objectLng) && req?.payload) {
    const found = await req.payload.find({
      collection: 'neighbourhoods',
      depth: 0,
      limit: 2000,
      pagination: false,
      overrideAccess: true,
      req,
    })
    autoId = findSmallestContainingBoundaryId(
      objectLat,
      objectLng,
      found.docs
        .filter((doc) => doc.hidden !== true)
        .map((doc) => ({
          id: doc.id as number,
          boundary: doc.boundary,
          city: cityRelationId(doc.city) ?? (doc.level === 'city' ? doc.id : null),
          level: typeof doc.level === 'string' ? doc.level : 'neighbourhood',
        })),
      cityId,
    )
  }

  const assigned = resolveAssignedNeighbourhood({
    override,
    overrideId: relationId(neighbourhoodIncoming),
    autoId,
  })
  data.neighbourhood = assigned.neighbourhoodId


  if (!context?.skipSourcePhotoStatus) {
    const hold = (data.hold !== undefined ? data.hold : originalDoc?.hold) as
      | { state?: string | null; until?: unknown }
      | undefined
    const photoId = originalDoc?.id
    const linked =
      typeof photoId === 'number' && req?.payload
        ? await linkedArtworksForPhoto(req.payload, photoId, req)
        : []
    data.status = computeSourcePhotoStatus({
      holdState: hold?.state ?? 'none',
      holdUntil: hold?.until,
      linked,
    }).status
  }

  return data
}
