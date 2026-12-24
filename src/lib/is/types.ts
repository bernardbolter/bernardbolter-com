export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type Weekday = (typeof WEEKDAYS)[number]

export const LIGHT_OPTIONS = ['any', 'light', 'dark'] as const
export type LightOption = (typeof LIGHT_OPTIONS)[number]

export const HOW_OFTEN_OPTIONS = ['often', 'normal', 'rare'] as const
export type HowOften = (typeof HOW_OFTEN_OPTIONS)[number]

export const HOW_OFTEN_WEIGHT: Record<HowOften, number> = {
  often: 3,
  normal: 2,
  rare: 1,
}

export const PLACE_WEIGHT = {
  painting: 4,
  neighbourhood: 3,
  district: 2,
  city: 2,
  anywhere: 1,
} as const

/** Applied when a line matches exact hours or chosen days. */
export const PRECISION_WEIGHT = 1.5

export type PlaceLevel = keyof typeof PLACE_WEIGHT

export type HolidayPlace = 'berlin' | 'san-francisco' | 'netherlands' | 'everywhere'

export type HolidayDef = {
  key: string
  name: { en: string; de: string }
  place: HolidayPlace
}

export type HolidayOccurrence = HolidayDef & {
  date: string
}

export type TimeRange = { from: string; to: string }
export type MonthDayRange = { fromMonth: number; fromDay: number; toMonth: number; toDay: number }

export type MomentRecord = {
  id: number | string
  name?: string | null
  slug?: string | null
  days?: Weekday[] | null
  timeRanges?: TimeRange[] | null
  dateRanges?: MonthDayRange[] | null
  dates?: Array<string | { date?: string | null }> | null
  holidays?: string[] | null
  light?: LightOption | null
  places?: Array<number | string | { id: number | string }> | null
  specialDay?: boolean | null
}

export type NowLineRecord = {
  id: number | string
  text?: string | { en?: string | null; de?: string | null } | null
  active?: boolean | null
  places?: Array<number | string | { id: number | string }> | null
  artworks?: Array<number | string | { id: number | string }> | null
  moments?: Array<number | string | MomentRecord> | null
  onlyDays?: Weekday[] | null
  light?: LightOption | null
  howOften?: HowOften | null
}

export type PlaceNode = {
  id: number | string
  level?: 'city' | 'district' | 'neighbourhood' | string | null
  parentId?: number | string | null
  cityId?: number | string | null
  slug?: string | null
}

export type PaintingPlace = {
  artworkId: number | string
  neighbourhoodId?: number | string | null
  districtId?: number | string | null
  cityId?: number | string | null
  citySlug?: string | null
  lat?: number | null
  lng?: number | null
  timeZone: string
}

export type LocalClock = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  weekday: Weekday
  date: string
  time: string
  minutes: number
}

export type ChooseInput = {
  lines: NowLineRecord[]
  moments: MomentRecord[]
  places: PlaceNode[]
  painting: PaintingPlace
  instant: Date
  seed?: number | string | null
  notId?: number | string | null
}

export type MatchedLine = {
  line: NowLineRecord
  weight: number
  chance: number
  special: boolean
  placeLevel: PlaceLevel
}

export type ChooseResult = {
  local: LocalClock
  light: 'light' | 'dark'
  holidays: HolidayOccurrence[]
  matches: MatchedLine[]
  chosen: MatchedLine | null
}
