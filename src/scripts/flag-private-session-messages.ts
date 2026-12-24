/**
 * Mark selected session messages private. Dry-run by default.
 *
 *   npx tsx src/scripts/flag-private-session-messages.ts
 *   npx tsx src/scripts/flag-private-session-messages.ts --apply
 *
 * Message numbers are 1-based indexes in the stored messages array.
 * Does not print message text.
 */
import { getPayload } from 'payload'

import config from '../payload.config'

const APPLY = process.argv.includes('--apply')

/** sessionId → 1-based message numbers */
const FLAGS: Record<string, number[]> = {
  'baker-beach-1935-2026-08-01': [24, 25, 26, 27],
  'brandenburger-tor-1899-2026-05-30': [97],
  'brandenburger-tor-1899-2026-05-30-2': [53, 70],
  'cliff-house-1863-2026-06-02': [100],
  'cliff-house-1902-2026-08-05': [27],
  'oranienburger-tor-1867-2026-08-04': [45, 46],
  'nietzche-s-dream-2026-08-20': [26, 27, 29],
  'south-elliott-and-lafayette-2026-06-01': [67, 70],
  'the-thinker-2026-07-28': [35, 36],
  'session-the-end-2026-08-13': [28, 29, 31],
  'session-2026-07-31-2': [6, 7],
}

function asMessages(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return []
  return value.map((entry) =>
    entry && typeof entry === 'object' ? { ...(entry as Record<string, unknown>) } : {},
  )
}

async function main() {
  const payload = await getPayload({ config })
  let flagged = 0
  let already = 0

  for (const [sessionId, numbers] of Object.entries(FLAGS)) {
    const result = await payload.find({
      collection: 'sessions',
      where: { sessionId: { equals: sessionId } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const doc = result.docs[0]
    if (!doc) {
      throw new Error(`Session not found: ${sessionId}`)
    }
    const messages = asMessages(doc.messages)
    for (const number of numbers) {
      const index = number - 1
      const row = messages[index]
      if (!row || typeof row.role !== 'string') {
        throw new Error(`Missing message ${sessionId} #${number}`)
      }
      if (row.private === true) {
        already += 1
        console.log(`already ${sessionId} #${number}`)
        continue
      }
      row.private = true
      flagged += 1
      console.log(`${APPLY ? 'flag' : 'would-flag'} ${sessionId} #${number}`)
    }
    if (APPLY) {
      await payload.update({
        collection: 'sessions',
        id: doc.id,
        data: { messages },
        overrideAccess: true,
      })
    }
  }

  console.log(
    `${APPLY ? 'applied' : 'dry-run'} flagged=${flagged} already=${already} sessions=${Object.keys(FLAGS).length}`,
  )
}

main()
  .then(() => {
    process.exit(0)
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
