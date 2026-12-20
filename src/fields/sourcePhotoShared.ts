/** Shared vocabularies for the central photo archive (source-photos, neighbourhoods). */

export const SOURCE_PHOTO_CITY_OPTIONS = [
  { label: 'Berlin', value: 'berlin' },
  { label: 'San Francisco', value: 'san-francisco' },
  { label: 'Hamburg', value: 'hamburg' },
  { label: 'Rotterdam', value: 'rotterdam' },
  { label: 'New York', value: 'new-york' },
  { label: 'Munich', value: 'munich' },
  { label: 'Vienna', value: 'vienna' },
  { label: 'Other', value: 'other' },
] as const

export const SOURCE_PHOTO_LICENCE_OPTIONS = [
  { label: 'Public domain', value: 'public-domain' },
  { label: 'CC0', value: 'cc0' },
  { label: 'CC BY', value: 'cc-by' },
  { label: 'CC BY-SA', value: 'cc-by-sa' },
  { label: 'CC BY-NC-ND', value: 'cc-by-nc-nd' },
  { label: 'Other', value: 'other' },
] as const

export const SOURCE_PHOTO_USE_OPTIONS = [
  { label: 'Paintable', value: 'paintable' },
  { label: 'B-roll', value: 'b-roll' },
  { label: 'Not usable', value: 'not-usable' },
] as const

export const SOURCE_PHOTO_STATUS_OPTIONS = [
  { label: 'Available', value: 'available' },
  { label: 'Held', value: 'held' },
  { label: 'Commissioned', value: 'commissioned' },
  { label: 'Painted', value: 'painted' },
  { label: 'Open for repainting', value: 'open-for-repainting' },
] as const

export const SOURCE_PHOTO_CITY_VALUES = SOURCE_PHOTO_CITY_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_LICENCE_VALUES = SOURCE_PHOTO_LICENCE_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_USE_VALUES = SOURCE_PHOTO_USE_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_STATUS_VALUES = SOURCE_PHOTO_STATUS_OPTIONS.map((o) => o.value)
