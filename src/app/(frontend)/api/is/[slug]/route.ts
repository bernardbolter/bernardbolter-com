import { getPayload } from 'payload'
import config from '@payload-config'

import { assembleIsSentences } from '@/lib/is/assemble'
import { chooseIsLine } from '@/lib/is/chooseSentence'
import {
  artworkPlaceOverride,
  artworkSeriesSlug,
  artworkTitle,
  loadIsTemplates,
  loadMoments,
  loadNowLines,
  loadPaintingForIs,
  loadPlaceNodes,
} from '@/lib/is/loadContext'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params
  const url = new URL(request.url)
  const locale = url.searchParams.get('locale') === 'de' ? 'de' : 'en'
  const notId = url.searchParams.get('not')
  const payload = await getPayload({ config })

  const loaded = await loadPaintingForIs(payload, slug, { publishedOnly: true })
  if (!loaded) {
    return Response.json({ error: 'Not found' }, { status: 404, headers: noStore() })
  }

  const [lines, moments, places, templates] = await Promise.all([
    loadNowLines(payload),
    loadMoments(payload),
    loadPlaceNodes(payload),
    loadIsTemplates(payload),
  ])

  const chosen = chooseIsLine({
    lines: lines.filter((line) => line.active !== false),
    moments,
    places,
    painting: loaded.painting,
    instant: new Date(),
    notId,
  })

  const assembled = assembleIsSentences({
    locale,
    templates,
    title: artworkTitle(loaded.artwork, locale),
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

  return Response.json(
    {
      opening: assembled.opening,
      years: assembled.years,
      now: assembled.now,
      status: assembled.status,
      lineId: chosen.chosen ? chosen.chosen.line.id : null,
      localTime: chosen.local.time,
      light: chosen.light,
      locale,
      fallbackFromEnglish: assembled.fallbackFromEnglish,
    },
    { headers: noStore() },
  )
}

function noStore(): HeadersInit {
  return {
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    Pragma: 'no-cache',
  }
}
