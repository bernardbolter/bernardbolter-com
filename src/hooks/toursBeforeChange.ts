import type { CollectionBeforeValidateHook } from 'payload'

import { validateGeoJsonLine } from '@/lib/sourcePhotos/outline'
import { duplicateStopArtworkIds } from '@/lib/tours/stops'

export const toursBeforeValidate: CollectionBeforeValidateHook = ({ data }) => {
  if (!data) return data
  const duplicates = duplicateStopArtworkIds(data.stops)
  if (duplicates.length > 0) {
    throw new Error('The same painting cannot be a stop twice.')
  }
  const line = validateGeoJsonLine(data.line)
  if (line !== true) throw new Error(line)
  return data
}
