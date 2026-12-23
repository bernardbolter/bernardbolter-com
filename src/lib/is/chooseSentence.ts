import { holidaysOnDate } from './holidays'
import { relationId, relationIds } from './ids'
import { localClock } from './localClock'
import { matchMoment } from './matchMoment'
import { linePlaceLevel, paintingPlaceChain } from './places'
import { randomFromSeed } from './rng'
import { lightAtPin } from './sun'
import {
  HOW_OFTEN_WEIGHT,
  PLACE_WEIGHT,
  PRECISION_WEIGHT,
  type ChooseInput,
  type ChooseResult,
  type HowOften,
  type MatchedLine,
  type MomentRecord,
  type NowLineRecord,
} from './types'

function momentById(moments: MomentRecord[], value: unknown): MomentRecord | null {
  if (value && typeof value === 'object' && 'id' in value && ('days' in value || 'slug' in value || 'timeRanges' in value)) {
    return value as MomentRecord
  }
  const id = relationId(value)
  if (!id) return null
  return moments.find((moment) => String(moment.id) === id) ?? null
}

function lineMoments(line: NowLineRecord, moments: MomentRecord[]): Array<MomentRecord | null> {
  const refs = Array.isArray(line.moments) ? line.moments : []
  if (refs.length === 0) return [null]
  return refs.map((ref) => momentById(moments, ref)).filter((moment, index) => moment != null || refs[index] == null)
}

export function matchLines(input: ChooseInput): Omit<ChooseResult, 'chosen'> {
  const local = localClock(input.instant, input.painting.timeZone)
  const light = lightAtPin(input.instant, input.painting.lat, input.painting.lng, local.date)
  const holidays = holidaysOnDate(local.date, input.painting.citySlug)
  const paintingChain = paintingPlaceChain({
    places: input.places,
    neighbourhoodId: input.painting.neighbourhoodId != null ? String(input.painting.neighbourhoodId) : null,
    districtId: input.painting.districtId != null ? String(input.painting.districtId) : null,
    cityId: input.painting.cityId != null ? String(input.painting.cityId) : null,
  })

  const matched: MatchedLine[] = []
  for (const line of input.lines) {
    if (line.active === false) continue
    const placeLevel = linePlaceLevel({
      artworkIds: relationIds(line.artworks),
      placeIds: relationIds(line.places),
      paintingId: String(input.painting.artworkId),
      neighbourhoodId: input.painting.neighbourhoodId != null ? String(input.painting.neighbourhoodId) : null,
      districtId: input.painting.districtId != null ? String(input.painting.districtId) : null,
      cityId: input.painting.cityId != null ? String(input.painting.cityId) : null,
    })
    if (!placeLevel) continue

    let best: { special: boolean; precise: boolean } | null = null
    for (const moment of lineMoments(line, input.moments)) {
      const result = matchMoment({
        moment,
        local,
        light,
        citySlug: input.painting.citySlug,
        paintingChain,
        onlyDays: line.onlyDays,
        lineLight: line.light,
      })
      if (!result.matched) continue
      if (!best || (result.special && !best.special) || (result.precise && !best.precise)) {
        best = { special: result.special, precise: result.precise }
      }
    }
    if (!best) continue

    const howOften = (line.howOften ?? 'normal') as HowOften
    const weight =
      (HOW_OFTEN_WEIGHT[howOften] ?? 2) *
      PLACE_WEIGHT[placeLevel] *
      (best.precise ? PRECISION_WEIGHT : 1)
    matched.push({
      line,
      weight,
      chance: 0,
      special: best.special,
      placeLevel,
    })
  }

  const special = matched.filter((row) => row.special)
  const pool = special.length > 0 ? special : matched
  const total = pool.reduce((sum, row) => sum + row.weight, 0)
  const withChance = pool.map((row) => ({
    ...row,
    chance: total > 0 ? (row.weight / total) * 100 : 0,
  }))

  return { local, light, holidays, matches: withChance }
}

export function chooseIsLine(input: ChooseInput): ChooseResult {
  const matched = matchLines(input)
  let pool = matched.matches
  if (input.notId != null && pool.length > 1) {
    const filtered = pool.filter((row) => String(row.line.id) !== String(input.notId))
    if (filtered.length > 0) {
      const total = filtered.reduce((sum, row) => sum + row.weight, 0)
      pool = filtered.map((row) => ({
        ...row,
        chance: total > 0 ? (row.weight / total) * 100 : 0,
      }))
    }
  }
  if (pool.length === 0) return { ...matched, chosen: null }

  const random = randomFromSeed(input.seed)
  const total = pool.reduce((sum, row) => sum + row.weight, 0)
  let ticket = random() * total
  let chosen = pool[pool.length - 1]!
  for (const row of pool) {
    ticket -= row.weight
    if (ticket <= 0) {
      chosen = row
      break
    }
  }
  return { ...matched, matches: pool, chosen }
}
