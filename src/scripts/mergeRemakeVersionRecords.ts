/**
 * Merge sister remake records into canonical remakeVersions[] (Model B).
 *
 * Powell → powell-street-1895:
 *   v1 = -v1 (017, media #31 shared), v2 = base (018, #31), v3 = -v2 (2018, #300)
 * Lombard → lombard-street-1922:
 *   v1 = base (2014), v2 = -v2 (2017); ArtSpan event re-points 241 → 22
 * Golden Gate → golden-gate-bridge-1935 (D6, 11 Dec 2026):
 *   v1 = base (2014, #25), v2 = -v2 (2016, #71); no event/session/vision re-points
 *
 * Sisters → status draft + 308 redirects. Default dry-run; pass --apply to write.
 * Re-running on already-merged Powell/Lombard is safe (sisters already draft;
 * remakeVersions overwritten to the same plan).
 *
 * Usage:
 *   npx tsx src/scripts/mergeRemakeVersionRecords.ts
 *   npx tsx src/scripts/mergeRemakeVersionRecords.ts --only=golden-gate-bridge-1935
 *   npx tsx src/scripts/mergeRemakeVersionRecords.ts --only=golden-gate-bridge-1935 --apply
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env' })
dotenv.config({ path: '.env.local' })

import type { Payload } from 'payload'

import { recordSlugRedirect } from '@/lib/redirects/recordSlugRedirect'

const APPLY = process.argv.includes('--apply')
const onlyArg = process.argv.find((arg) => arg.startsWith('--only='))
const ONLY = onlyArg?.slice('--only='.length)?.trim() || null

type RemakeRow = {
  localId: string
  image: number
  yearCompleted: number
  catalogueNumber: string
  medium?: string
  notes?: string
  /** Optional when this remake’s physical size differs from siblings. */
  widthWhole?: number
  heightWhole?: number
}

type MergePlan = {
  canonicalSlug: string
  sisters: string[]
  versions: RemakeRow[]
  /** Fields copied onto the canonical artwork from the max-vN source record. */
  current: {
    catalogueNumber: string
    yearCreated: number
    medium: string
    /** When remakes differ in size, promote the current version’s footprint. */
    widthWhole?: number
    heightWhole?: number
    dimensionUnit?: 'in' | 'cm' | 'mm'
  }
  /** Event artwork id swaps: replace sisterId with canonicalId in events.artworks. */
  eventRepoints?: Array<{ eventSlug: string; fromArtworkId: number; toArtworkId: number }>
}

const PLANS: MergePlan[] = [
  {
    canonicalSlug: 'powell-street-1895',
    sisters: ['powell-street-1895-v1', 'powell-street-1895-v2'],
    versions: [
      {
        localId: 'v1',
        image: 31,
        yearCompleted: 2014,
        catalogueNumber: 'BB-ACH-2014-017',
        medium: 't-shirt-transfer-and-acrylic-on-canvas',
        notes: 'Shares media #31 with v2 until a distinct photograph is uploaded.',
      },
      {
        localId: 'v2',
        image: 31,
        yearCompleted: 2014,
        catalogueNumber: 'BB-ACH-2014-018',
        medium: 't-shirt-transfer-and-acrylic-on-canvas',
      },
      {
        localId: 'v3',
        image: 300,
        yearCompleted: 2018,
        catalogueNumber: 'BB-ACH-2018-009',
        medium: 'acrylic-photo-transfer-on-canvas',
      },
    ],
    current: {
      catalogueNumber: 'BB-ACH-2018-009',
      yearCreated: 2018,
      medium: 'acrylic-photo-transfer-on-canvas',
    },
  },
  {
    canonicalSlug: 'lombard-street-1922',
    sisters: ['lombard-street-1922-v2'],
    versions: [
      {
        localId: 'v1',
        image: 33,
        yearCompleted: 2014,
        catalogueNumber: 'BB-ACH-2014-022',
        medium: 't-shirt-transfer-and-acrylic-on-canvas',
      },
      {
        localId: 'v2',
        image: 341,
        yearCompleted: 2017,
        catalogueNumber: 'BB-ACH-2017-016',
        medium: 'acrylic-photo-transfer-on-canvas',
      },
    ],
    current: {
      catalogueNumber: 'BB-ACH-2017-016',
      yearCreated: 2017,
      medium: 'acrylic-photo-transfer-on-canvas',
    },
    eventRepoints: [
      {
        eventSlug: 'artspan-selections-2017-heron-arts',
        fromArtworkId: 241,
        toArtworkId: 22,
      },
    ],
  },
  {
    // D6 — same painting repainted (11 Dec 2026).
    // v1 = original (id 16, media #25); v2 = repaint currently at -v2 (id 44, media #71).
    // No events/sessions/throughlines/vision pointed at either id (scanned 11 Dec).
    canonicalSlug: 'golden-gate-bridge-1935',
    sisters: ['golden-gate-bridge-1935-v2'],
    versions: [
      {
        localId: 'v1',
        image: 25,
        yearCompleted: 2014,
        catalogueNumber: 'BB-ACH-2014-014',
        medium: 't-shirt transfer and acrylic on canvas',
        widthWhole: 16,
        heightWhole: 16,
      },
      {
        localId: 'v2',
        image: 71,
        yearCompleted: 2016,
        catalogueNumber: 'BB-ACH-2016-014',
        medium: 'acrylic-photo-transfer-on-canvas',
        widthWhole: 30,
        heightWhole: 30,
      },
    ],
    current: {
      catalogueNumber: 'BB-ACH-2016-014',
      yearCreated: 2016,
      medium: 'acrylic-photo-transfer-on-canvas',
      // v2 is 30×30 in; v1 was 16×16 — promote current footprint (beyond Powell fields).
      widthWhole: 30,
      heightWhole: 30,
      dimensionUnit: 'in',
    },
  },
]

function relationId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'number' && Number.isFinite(id)) return id
  }
  return null
}

async function findArtworkBySlug(payload: Payload, slug: string) {
  const result = await payload.find({
    collection: 'artworks',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return result.docs[0] as
    | {
        id: number
        slug?: string | null
        status?: string | null
        remakeVersions?: unknown
        primaryImage?: unknown
        catalogueNumber?: string | null
      }
    | undefined
}

async function applyPlan(payload: Payload, plan: MergePlan): Promise<void> {
  const canonical = await findArtworkBySlug(payload, plan.canonicalSlug)
  if (!canonical) throw new Error(`Canonical missing: ${plan.canonicalSlug}`)

  console.log(`\n=== ${plan.canonicalSlug} (id ${canonical.id}) ===`)
  console.log('  remakeVersions →', plan.versions.map((v) => `${v.localId}:${v.catalogueNumber}`).join(', '))
  console.log('  current fields →', plan.current)

  // Sisters first: draft + free unique catalogueNumber so canonical can take the current id.
  for (const sisterSlug of plan.sisters) {
    const sister = await findArtworkBySlug(payload, sisterSlug)
    if (!sister) {
      console.log(`  sister ${sisterSlug}: MISSING — skip`)
      continue
    }
    const freedCat = sister.catalogueNumber
      ? `${sister.catalogueNumber}~merged`
      : null
    console.log(
      `  sister ${sisterSlug} (id ${sister.id}): status ${sister.status} → draft` +
        (freedCat ? `; catalogueNumber → ${freedCat}` : ''),
    )
    console.log(`  redirect /${sisterSlug} → /${plan.canonicalSlug}`)
    console.log(`  redirect /${sisterSlug}/vision → /${plan.canonicalSlug}/vision`)

    if (APPLY) {
      await payload.update({
        collection: 'artworks',
        id: sister.id,
        data: {
          status: 'draft',
          ...(freedCat ? { catalogueNumber: freedCat } : {}),
        },
        overrideAccess: true,
      })
      await recordSlugRedirect(payload, {
        fromPath: `/${sisterSlug}`,
        toPath: `/${plan.canonicalSlug}`,
        source: 'manual',
      })
      await recordSlugRedirect(payload, {
        fromPath: `/${sisterSlug}/vision`,
        toPath: `/${plan.canonicalSlug}/vision`,
        source: 'manual',
      })
    }
  }

  // Canonical may also hold a catalogueNumber that a remake row keeps as history —
  // free it when it collides with the new current id (shouldn't for these plans).
  if (
    canonical.catalogueNumber &&
    canonical.catalogueNumber !== plan.current.catalogueNumber
  ) {
    const stillHeld = await payload.find({
      collection: 'artworks',
      where: {
        and: [
          { catalogueNumber: { equals: plan.current.catalogueNumber } },
          { id: { not_equals: canonical.id } },
        ],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (stillHeld.docs[0] && APPLY) {
      throw new Error(
        `catalogueNumber ${plan.current.catalogueNumber} still held by artwork id ${stillHeld.docs[0].id}`,
      )
    }
  }

  if (APPLY) {
    await payload.update({
      collection: 'artworks',
      id: canonical.id,
      data: {
        remakeVersions: plan.versions,
        catalogueNumber: plan.current.catalogueNumber,
        yearCreated: plan.current.yearCreated,
        yearCompleted: plan.current.yearCreated,
        medium: plan.current.medium,
        ...(plan.current.widthWhole != null ? { widthWhole: plan.current.widthWhole } : {}),
        ...(plan.current.heightWhole != null ? { heightWhole: plan.current.heightWhole } : {}),
        ...(plan.current.dimensionUnit ? { dimensionUnit: plan.current.dimensionUnit } : {}),
      },
      overrideAccess: true,
    })
  } else {
    console.log('  [dry-run] would update canonical remakeVersions + current fields', plan.current)
  }

  for (const repoint of plan.eventRepoints ?? []) {
    const eventResult = await payload.find({
      collection: 'events',
      where: { slug: { equals: repoint.eventSlug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const event = eventResult.docs[0] as
      | { id: number; artworks?: unknown[] }
      | undefined
    if (!event) {
      console.log(`  event ${repoint.eventSlug}: MISSING — skip`)
      continue
    }
    const ids = (event.artworks ?? [])
      .map((entry) => relationId(entry))
      .filter((id): id is number => id != null)
    const next = [...new Set(ids.map((id) => (id === repoint.fromArtworkId ? repoint.toArtworkId : id)))]
    console.log(
      `  event ${repoint.eventSlug}: artworks [${ids.join(', ')}] → [${next.join(', ')}]`,
    )
    if (APPLY) {
      await payload.update({
        collection: 'events',
        id: event.id,
        data: { artworks: next },
        overrideAccess: true,
      })
    }
  }
}

async function verify(payload: Payload, plans: MergePlan[] = PLANS): Promise<void> {
  console.log('\n=== verify ===')
  for (const plan of plans) {
    const canonical = await findArtworkBySlug(payload, plan.canonicalSlug)
    const versions = Array.isArray(canonical?.remakeVersions) ? canonical.remakeVersions : []
    const primaryId = relationId(canonical?.primaryImage)
    console.log({
      slug: plan.canonicalSlug,
      remakeCount: versions.length,
      localIds: versions.map((row: { localId?: string }) => row.localId),
      primaryImage: primaryId,
      catalogueNumber: canonical?.catalogueNumber,
      status: canonical?.status,
    })
    for (const sisterSlug of plan.sisters) {
      const sister = await findArtworkBySlug(payload, sisterSlug)
      console.log({
        sister: sisterSlug,
        status: sister?.status ?? 'MISSING',
      })
    }
  }
}

async function main() {
  const { getPayload } = await import('payload')
  const config = (await import('@payload-config')).default
  const payload = await getPayload({ config })

  console.log(APPLY ? 'APPLY mode — writing live DB' : 'Dry-run — pass --apply to write')
  if (ONLY) console.log(`Only: ${ONLY}`)

  const plans = ONLY ? PLANS.filter((plan) => plan.canonicalSlug === ONLY) : PLANS
  if (ONLY && plans.length === 0) {
    throw new Error(`No merge plan for --only=${ONLY}`)
  }

  for (const plan of plans) {
    await applyPlan(payload, plan)
  }

  if (APPLY) {
    await verify(payload, plans)
  }

  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
