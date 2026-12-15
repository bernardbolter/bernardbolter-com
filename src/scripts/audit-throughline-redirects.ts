/**
 * Compare short-title rename map + title-derived slug guesses against live
 * redirects and current throughline/bio slugs.
 *
 *   npx tsx src/scripts/audit-throughline-redirects.ts
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

import { getPayload } from 'payload'
import config from '@/payload.config'
import { slugifyArtworkTitle } from '@/lib/artOfficial/quickUploadDerived'
import { resolveRedirectTarget } from '@/lib/redirects/recordSlugRedirect'
import { bioEntryPublicPath, throughlinePublicPath } from '@/lib/redirects/paths'

/** Old long slug → current short slug (from apply-throughline-short-titles). */
const THROUGHLINE_RENAMES: Record<string, string> = {
  'inside-outside-position': 'inside-outside-position',
  'preconceived-compositional-rules-abandoned-once-actual': 'material-over-rules',
  'solitary-figure-placed-direct-relationship-architecture': 'figure-and-architecture',
  '51-time-left-lie-actual-premise': 'no-time-to-lie',
  'working-frame-art-official-doing-artist': 'speaker-scribe-archive',
  'ignorance-named-enacted-altar-ignorance-1993': 'ignorance-named-then-enacted',
  'overlooked-birth-civilization-recurring-argument-classical': 'arguing-with-the-canon',
  'sky-vantage-migration-traceable-across-three': 'sky-to-orbit',
  'nature-vs-nurture-1994-structural-homology': 'invented-nature',
  'space-time-stage-both-use-flat': 'space-blocks-time-grids',
  'way-la-1994-clean-representational-instance': 'fisheye-from-memory',
  'loose-gestural-brushwork-impulse-first-surfaced': 'loose-brushwork-glitch',
  'window-painting-ambiguity-self-portrait-1994': 'blur-became-the-art',
  'self-portrait-1995-bb-ogp-1995': 'both-vantages-at-once',
  'recurring-mechanism-across-artist-s-early': 'not-knowing-it-was-impossible',
  'self-taught-institution-exists-yet-pattern': 'self-taught-no-school',
  'transition-rgb-three-channels-light-based': 'rgb-to-cmyk',
  'transition-art-collision-made-specifically-against': 'against-the-subsidy-system',
  'invented-lived-romanticism-arc-nature-vs': 'invented-to-lived-romanticism',
  'foundational-tension-runs-across-bolter-s': 'settled-photograph-open-paint',
  'art-collision-stands-unrepeated-hybrid-moment': 'unrepeated-hybrid-moment',
  'square-exposed-confession-pixel-logic-four': 'square-confesses-the-pixel',
  'two-coexisting-photograph-paint-relationships-single': 'two-models-paint-photograph',
  'founding-four-s-ascent-earth-sky': 'founding-four-ascent',
  'world-war-one-2022-extension-world': 'hybrid-mode-returns',
  'confidence-transparency-arc-runs-art-collision': 'hidden-seams-open-record',
  'personal-fatalism-traced-hopi-prophecy-heard': 'fatalism-prophecy-spectacle',
  'camera-awareness-chain-across-triptych-world': 'camera-awareness-chain',
  'trust-economy-across-wwi-wwii-vietnam': 'moral-credit-spent-down',
  'korea-gap-korea-1950-53-entirely': 'the-korea-gap',
  'anachronism-leaking-across-medium-per-era': 'anachronism-leaks',
  'sourcing-method-mechanism-enabling-genuine-discovery': 'random-sourcing-discovery',
  'world-war-two-retroactive-bundling-painting': 'one-name-three-wars',
  'anonymous-witness-figure-viewer-surrogate-d': 'anonymous-witness-figure',
  'global-peace-walk-2000-shared-root': 'peace-walk-as-root',
}

async function main() {
  const payload = await getPayload({ config })
  const artist = (
    await payload.find({
      collection: 'artists',
      limit: 1,
      depth: 0,
      overrideAccess: false,
    })
  ).docs[0]

  if (!artist) {
    console.error('no artist')
    process.exit(1)
  }

  const liveThrough = new Map(
    (artist.statementThroughlines ?? [])
      .filter((e) => e.slug?.trim())
      .map((e) => [e.slug!.trim(), e.shortTitle?.trim() || e.text?.trim()?.slice(0, 60) || '']),
  )
  const liveBio = new Map(
    (artist.bioTimelineEntries ?? [])
      .filter((e) => e.slug?.trim())
      .map((e) => [e.slug!.trim(), e.shortTitle?.trim() || e.text?.trim()?.slice(0, 60) || '']),
  )

  console.log(JSON.stringify({ liveThroughlines: liveThrough.size, liveBioEntries: liveBio.size }))

  const missingLong: Array<{ from: string; expect: string; landed: string | null }> = []
  for (const [from, to] of Object.entries(THROUGHLINE_RENAMES)) {
    if (from === to) continue
    const landed = await resolveRedirectTarget(payload, throughlinePublicPath(from))
    if (landed !== throughlinePublicPath(to)) {
      missingLong.push({ from, expect: throughlinePublicPath(to), landed })
    }
  }
  console.log(JSON.stringify({ missingLongRedirects: missingLong }))

  // Title-derived slug guesses (ChatGPT-style) for throughlines with shortTitle
  const titleGuessGaps: Array<{ guess: string; current: string; shortTitle: string; landed: string | null }> =
    []
  for (const entry of artist.statementThroughlines ?? []) {
    const current = entry.slug?.trim()
    const title = entry.shortTitle?.trim()
    if (!current || !title) continue
    const guess = slugifyArtworkTitle(title)
    if (!guess || guess === current) continue
    if (liveThrough.has(guess)) continue
    const landed = await resolveRedirectTarget(payload, throughlinePublicPath(guess))
    if (landed !== throughlinePublicPath(current)) {
      titleGuessGaps.push({
        guess,
        current,
        shortTitle: title,
        landed,
      })
    }
  }
  console.log(JSON.stringify({ titleDerivedSlugGaps: titleGuessGaps }, null, 2))

  const bioTitleGaps: Array<{ guess: string; current: string; shortTitle: string; landed: string | null }> =
    []
  for (const entry of artist.bioTimelineEntries ?? []) {
    const current = entry.slug?.trim()
    const title = entry.shortTitle?.trim()
    if (!current || !title) continue
    const guess = slugifyArtworkTitle(title)
    if (!guess || guess === current) continue
    if (liveBio.has(guess)) continue
    const landed = await resolveRedirectTarget(payload, bioEntryPublicPath(guess))
    if (landed !== bioEntryPublicPath(current)) {
      bioTitleGaps.push({ guess, current, shortTitle: title, landed })
    }
  }
  console.log(JSON.stringify({ bioTitleDerivedSlugGaps: bioTitleGaps }, null, 2))
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
