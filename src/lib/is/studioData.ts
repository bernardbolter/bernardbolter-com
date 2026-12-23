import type { Payload } from 'payload'

import type { User } from '@/payload-types'

import { assembleIsSentences } from './assemble'
import { chooseIsLine, matchLines } from './chooseSentence'
import { describeMoment } from './describeMoment'
import { relationIds } from './ids'
import {
  artworkPlaceOverride,
  artworkSeriesSlug,
  artworkTitle,
  loadIsTemplates,
  loadMoments,
  loadNowLines,
  loadPaintingForIs,
  loadPlaceNodes,
} from './loadContext'
import { localizedText } from './sentences'
import { lineWarnings } from './warnings'
import type { MomentRecord, NowLineRecord } from './types'

const ACH_SERIES = [
  'a-colorful-history',
  'gates-of-perception',
  'mediums-of-perception',
  'mediums-of-war',
]

export async function listIsPaintings(payload: Payload, user: User) {
  const series = await payload.find({
    collection: 'series',
    where: { slug: { in: ACH_SERIES } },
    limit: 20,
    depth: 0,
    user,
    overrideAccess: false,
  })
  const seriesIds = series.docs.map((doc) => doc.id)
  const artworks = await payload.find({
    collection: 'artworks',
    where: {
      and: [{ series: { in: seriesIds } }, { status: { equals: 'published' } }],
    },
    limit: 200,
    depth: 0,
    locale: 'en',
    user,
    overrideAccess: false,
    sort: 'title',
  })
  return artworks.docs.map((doc) => ({
    id: doc.id,
    slug: doc.slug,
    title: typeof doc.title === 'string' ? doc.title : '',
  }))
}

export async function studioIsSnapshot(payload: Payload, user: User) {
  const [paintings, lines, moments, places, templates] = await Promise.all([
    listIsPaintings(payload, user),
    loadNowLines(payload),
    loadMoments(payload),
    loadPlaceNodes(payload),
    loadIsTemplates(payload),
  ])

  const neighbourhoods = await payload.find({
    collection: 'neighbourhoods',
    limit: 1000,
    depth: 0,
    locale: 'en',
    user,
    overrideAccess: false,
  })

  const usage = new Map<string, number>()
  for (const line of lines) {
    for (const id of relationIds(line.moments)) {
      usage.set(id, (usage.get(id) ?? 0) + 1)
    }
  }

  return {
    paintings,
    lines: lines.map((line) => ({
      ...line,
      textEn: localizedText(line.text, 'en').text,
      textDe: typeof line.text === 'object' && line.text ? (line.text as { de?: string }).de ?? '' : '',
      warnings: lineWarnings({ line, moments, places }),
    })),
    moments: moments.map((moment) => ({
      ...moment,
      description: describeMoment(moment),
      sentenceCount: usage.get(String(moment.id)) ?? 0,
    })),
    places: neighbourhoods.docs
      .map((doc) => ({
        id: doc.id,
        name: typeof doc.name === 'string' ? doc.name : '',
        slug: doc.slug,
        level: doc.level,
        city: doc.city,
        parent: doc.parent,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'en')),
    templates,
  }
}

export async function previewIs(opts: {
  payload: Payload
  slug: string
  instant: Date
  locale: 'en' | 'de'
  seed?: string | null
  notId?: string | null
}) {
  const loaded = await loadPaintingForIs(opts.payload, opts.slug, { publishedOnly: false })
  if (!loaded) return null
  const [lines, moments, places, templates] = await Promise.all([
    loadNowLines(opts.payload),
    loadMoments(opts.payload),
    loadPlaceNodes(opts.payload),
    loadIsTemplates(opts.payload),
  ])
  const input = {
    lines,
    moments,
    places,
    painting: loaded.painting,
    instant: opts.instant,
    seed: opts.seed,
    notId: opts.notId,
  }
  const matched = matchLines(input)
  const chosen = chooseIsLine(input)
  const assembled = assembleIsSentences({
    locale: opts.locale,
    templates,
    title: artworkTitle(loaded.artwork, opts.locale),
    seriesSlug: artworkSeriesSlug(loaded.artwork),
    placeOverride: artworkPlaceOverride(loaded.artwork),
    local: chosen.local,
    light: chosen.light,
    photo: loaded.photo,
    availabilityStatus: (loaded.artwork.availabilityStatus as string | null) ?? null,
    revisitedSubjectAvailable:
      ((loaded.artwork.ach as { neighborhoodCommission?: { revisitedSubjectAvailable?: boolean } } | undefined)
        ?.neighborhoodCommission?.revisitedSubjectAvailable === true),
    nowText: chosen.chosen?.line.text ?? null,
  })
  return {
    assembled,
    localTime: chosen.local.time,
    localDate: chosen.local.date,
    light: chosen.light,
    lineId: chosen.chosen?.line.id ?? null,
    candidates: matched.matches.map((row) => ({
      id: row.line.id,
      text: localizedText(row.line.text, opts.locale).text,
      chance: Math.round(row.chance * 10) / 10,
      special: row.special,
    })),
  }
}

export function slugifyMoment(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
}

export type { MomentRecord, NowLineRecord }
