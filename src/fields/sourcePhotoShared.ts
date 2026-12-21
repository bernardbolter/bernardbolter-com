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

export const SOURCE_PHOTO_SOURCE_TYPE_OPTIONS = [
  { label: 'Commons', value: 'commons' },
  { label: 'Archive', value: 'archive' },
  { label: 'Own', value: 'own' },
  { label: 'Client', value: 'client' },
] as const

export const SOURCE_PHOTO_DATE_PRECISION_OPTIONS = [
  { label: 'Exact year', value: 'exact-year' },
  { label: 'Circa', value: 'circa' },
  { label: 'Range', value: 'range' },
  { label: 'Decade', value: 'decade' },
] as const

export const SOURCE_PHOTO_SKY_ROOM_OPTIONS = [
  { label: 'Plenty', value: 'plenty' },
  { label: 'Some', value: 'some' },
  { label: 'None', value: 'none' },
] as const

export const SOURCE_PHOTO_CROP_ASPECT_OPTIONS = [
  { label: '1:1', value: '1:1' },
  { label: '1:2', value: '1:2' },
  { label: '2:1', value: '2:1' },
  { label: 'Other', value: 'other' },
] as const

export const SOURCE_PHOTO_HOLD_STATE_OPTIONS = [
  { label: 'None', value: 'none' },
  { label: 'Held', value: 'held' },
  { label: 'Commissioned', value: 'commissioned' },
] as const

export const SOURCE_PHOTO_USED_IN_KIND_OPTIONS = [
  { label: 'History video', value: 'history-video' },
  { label: 'Neighbourhood video', value: 'neighbourhood-video' },
  { label: 'Instagram', value: 'instagram' },
  { label: 'Tour', value: 'tour' },
  { label: 'Other', value: 'other' },
] as const

export const SOURCE_PHOTO_LINK_ROLE_OPTIONS = [
  { label: 'Main', value: 'main' },
  { label: 'Secondary', value: 'secondary' },
  { label: 'Reference', value: 'reference' },
] as const

export const SUBJECT_TYPE_OPTIONS = [
  { label: 'Building', value: 'building' },
  { label: 'Street', value: 'street' },
  { label: 'Square', value: 'square' },
  { label: 'Bridge', value: 'bridge' },
  { label: 'Monument', value: 'monument' },
  { label: 'Event', value: 'event' },
  { label: 'Other', value: 'other' },
] as const

export const NEIGHBOURHOOD_LEVEL_OPTIONS = [
  { label: 'Neighbourhood', value: 'neighbourhood' },
  { label: 'District', value: 'district' },
  { label: 'City', value: 'city' },
] as const

export const NEIGHBOURHOOD_PRIMARY_LEVEL_OPTIONS = [
  { label: 'District', value: 'district' },
  { label: 'Neighbourhood', value: 'neighbourhood' },
] as const

export const NEIGHBOURHOOD_RELEASE_STATE_OPTIONS = [
  { label: 'Researching', value: 'researching' },
  { label: 'Ready', value: 'ready' },
  { label: 'Released', value: 'released' },
] as const

export const SOURCE_PHOTO_CITY_VALUES = SOURCE_PHOTO_CITY_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_LICENCE_VALUES = SOURCE_PHOTO_LICENCE_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_USE_VALUES = SOURCE_PHOTO_USE_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_STATUS_VALUES = SOURCE_PHOTO_STATUS_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_SOURCE_TYPE_VALUES = SOURCE_PHOTO_SOURCE_TYPE_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_DATE_PRECISION_VALUES = SOURCE_PHOTO_DATE_PRECISION_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_SKY_ROOM_VALUES = SOURCE_PHOTO_SKY_ROOM_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_CROP_ASPECT_VALUES = SOURCE_PHOTO_CROP_ASPECT_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_HOLD_STATE_VALUES = SOURCE_PHOTO_HOLD_STATE_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_USED_IN_KIND_VALUES = SOURCE_PHOTO_USED_IN_KIND_OPTIONS.map((o) => o.value)
export const SOURCE_PHOTO_LINK_ROLE_VALUES = SOURCE_PHOTO_LINK_ROLE_OPTIONS.map((o) => o.value)
export const SUBJECT_TYPE_VALUES = SUBJECT_TYPE_OPTIONS.map((o) => o.value)
export const NEIGHBOURHOOD_LEVEL_VALUES = NEIGHBOURHOOD_LEVEL_OPTIONS.map((o) => o.value)
export const NEIGHBOURHOOD_PRIMARY_LEVEL_VALUES = NEIGHBOURHOOD_PRIMARY_LEVEL_OPTIONS.map((o) => o.value)
export const NEIGHBOURHOOD_RELEASE_STATE_VALUES = NEIGHBOURHOOD_RELEASE_STATE_OPTIONS.map((o) => o.value)

export const PHASH_DUPLICATE_MAX_DISTANCE = 8
