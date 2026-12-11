/**
 * Report-only: session transcript + vision analysis corpus shape measurements.
 * Usage: npx tsx src/scripts/measureSessionVisionShapes.ts
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env' })
dotenv.config({ path: '.env.local' })

import { getPayload } from 'payload'

import config from '@payload-config'
import { messagesForPublicTranscript } from '@/lib/corpus/sessionTranscript'

function median(nums: number[]): number | null {
  if (nums.length === 0) return null
  const sorted = [...nums].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? (sorted[mid - 1]! + sorted[mid]!) / 2
    : sorted[mid]!
}

function percentile(nums: number[], p: number): number | null {
  if (nums.length === 0) return null
  const sorted = [...nums].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return sorted[idx]!
}

function contentLen(content: unknown): number {
  if (typeof content === 'string') return content.length
  if (content == null) return 0
  try {
    return JSON.stringify(content).length
  } catch {
    return 0
  }
}

async function main() {
  const payload = await getPayload({ config })

  const sessions = await payload.find({
    collection: 'sessions',
    where: { status: { equals: 'completed' } },
    limit: 500,
    depth: 0,
    overrideAccess: true,
  })

  console.log('\n=== SESSIONS (completed) ===')
  console.log('count', sessions.docs.length, 'totalDocs', sessions.totalDocs)

  const msgCountsRaw: number[] = []
  const msgCountsPublic: number[] = []
  const msgLensPublic: number[] = []
  const keyCounter = new Map<string, number>()
  const roleCounter = new Map<string, number>()
  const kindCounter = new Map<string, number>()
  let withToolUses = 0
  let withToolResults = 0
  let withTimestamp = 0
  let withNonStringContent = 0
  let bracketSummarisedMsgs = 0
  let bracketAnyMsgs = 0
  const bracketSamples: string[] = []
  let withFieldTimeline = 0
  let timelineWithMessageLink = 0
  const timelineKeyCounter = new Map<string, number>()
  const phaseValues = new Map<string, number>()
  let withCurrentPhase = 0
  let withWeakPhases = 0

  const bracketRe = /\[[^\]]{0,80}\]/g
  const summarisedRe = /\[\s*summaris/i

  for (const session of sessions.docs) {
    const messages = Array.isArray(session.messages) ? session.messages : []
    msgCountsRaw.push(messages.length)

    const publicTurns = messagesForPublicTranscript(messages)
    msgCountsPublic.push(publicTurns.length)
    for (const turn of publicTurns) {
      msgLensPublic.push(turn.content.length)
      if (summarisedRe.test(turn.content)) {
        bracketSummarisedMsgs += 1
      }
      const brackets = turn.content.match(bracketRe)
      if (brackets) {
        bracketAnyMsgs += 1
        for (const b of brackets) {
          if (bracketSamples.length < 20 && !bracketSamples.includes(b)) {
            bracketSamples.push(b)
          }
        }
      }
    }

    for (const entry of messages) {
      if (!entry || typeof entry !== 'object') continue
      const record = entry as Record<string, unknown>
      for (const key of Object.keys(record)) {
        keyCounter.set(key, (keyCounter.get(key) ?? 0) + 1)
      }
      const role = typeof record.role === 'string' ? record.role : '(none)'
      roleCounter.set(role, (roleCounter.get(role) ?? 0) + 1)
      if (typeof record.kind === 'string') {
        kindCounter.set(record.kind, (kindCounter.get(record.kind) ?? 0) + 1)
      }
      if (Array.isArray(record.toolUses) && record.toolUses.length > 0) withToolUses += 1
      if (Array.isArray(record.toolResults) && record.toolResults.length > 0) withToolResults += 1
      if (typeof record.timestamp === 'string' && record.timestamp) withTimestamp += 1
      if (typeof record.content !== 'string') withNonStringContent += 1
    }

    const timeline = Array.isArray(session.fieldUpdateTimeline)
      ? session.fieldUpdateTimeline
      : null
    if (timeline && timeline.length > 0) {
      withFieldTimeline += 1
      for (const row of timeline) {
        if (!row || typeof row !== 'object') continue
        const rec = row as Record<string, unknown>
        for (const key of Object.keys(rec)) {
          timelineKeyCounter.set(key, (timelineKeyCounter.get(key) ?? 0) + 1)
        }
        if (
          'messageId' in rec ||
          'messageIndex' in rec ||
          'turnId' in rec ||
          'turnIndex' in rec ||
          'messageTimestamp' in rec
        ) {
          timelineWithMessageLink += 1
        }
      }
    }

    if (session.currentPhase) {
      withCurrentPhase += 1
      const p = String(session.currentPhase)
      phaseValues.set(p, (phaseValues.get(p) ?? 0) + 1)
    }
    if (Array.isArray(session.weakPhases) && session.weakPhases.length > 0) {
      withWeakPhases += 1
    }
  }

  const summarize = (label: string, nums: number[]) => {
    console.log(
      label,
      JSON.stringify({
        n: nums.length,
        min: nums.length ? Math.min(...nums) : null,
        median: median(nums),
        p90: percentile(nums, 90),
        max: nums.length ? Math.max(...nums) : null,
        mean: nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null,
      }),
    )
  }

  summarize('raw message count (array length)', msgCountsRaw)
  summarize('public transcript turn count (role+string content, skip empty)', msgCountsPublic)
  summarize('public message length (chars)', msgLensPublic)

  console.log(
    'message object keys (count of messages containing key):',
    Object.fromEntries([...keyCounter.entries()].sort((a, b) => b[1] - a[1])),
  )
  console.log('roles:', Object.fromEntries(roleCounter))
  console.log('kinds:', Object.fromEntries(kindCounter))
  console.log({
    messagesWithToolUses: withToolUses,
    messagesWithToolResults: withToolResults,
    messagesWithTimestamp: withTimestamp,
    messagesWithNonStringContent: withNonStringContent,
  })
  console.log({
    publicMsgsWithSummarisedBracket: bracketSummarisedMsgs,
    publicMsgsWithAnyBracket: bracketAnyMsgs,
    bracketSamples,
  })
  console.log({
    sessionsWithFieldUpdateTimeline: withFieldTimeline,
    timelineRowsWithMessageLinkKeys: timelineWithMessageLink,
    timelineKeys: Object.fromEntries(
      [...timelineKeyCounter.entries()].sort((a, b) => b[1] - a[1]),
    ),
  })
  console.log({
    sessionsWithCurrentPhase: withCurrentPhase,
    currentPhaseValues: Object.fromEntries(phaseValues),
    sessionsWithWeakPhases: withWeakPhases,
  })

  // Extreme sessions by public turn count
  const ranked = sessions.docs
    .map((s) => ({
      id: s.sessionId,
      raw: Array.isArray(s.messages) ? s.messages.length : 0,
      pub: messagesForPublicTranscript(s.messages).length,
    }))
    .sort((a, b) => a.pub - b.pub)
  console.log('shortest public', ranked.slice(0, 3))
  console.log('longest public', ranked.slice(-3))

  // Vision
  const artworks = await payload.find({
    collection: 'artworks',
    limit: 500,
    depth: 0,
    overrideAccess: true,
    select: {
      slug: true,
      title: true,
      visionAnalyses: true,
    },
  })

  console.log('\n=== VISION (published artworks) ===')
  const withVision = artworks.docs.filter(
    (a) => Array.isArray(a.visionAnalyses) && a.visionAnalyses.length > 0,
  )
  const analysisCounts = withVision.map((a) => a.visionAnalyses!.length)
  const multi = withVision.filter((a) => (a.visionAnalyses?.length ?? 0) > 1)
  const textLens: number[] = []
  const modelCounter = new Map<string, number>()
  const analysisKeyCounter = new Map<string, number>()
  const headingPatterns = new Map<string, number>()
  const structureSamples: Array<{ slug: string; model: string; date: string; head: string }> = []

  const headingRe = /^(#{1,3}\s+.+|[A-Z][A-Za-z /-]{2,40}:)\s*$/gm

  for (const a of withVision) {
    for (const row of a.visionAnalyses ?? []) {
      if (!row || typeof row !== 'object') continue
      const rec = row as Record<string, unknown>
      for (const key of Object.keys(rec)) {
        analysisKeyCounter.set(key, (analysisKeyCounter.get(key) ?? 0) + 1)
      }
      const text = typeof rec.text === 'string' ? rec.text : ''
      textLens.push(text.length)
      const model = typeof rec.model === 'string' ? rec.model : '(none)'
      modelCounter.set(model, (modelCounter.get(model) ?? 0) + 1)
      const headings = text.match(headingRe) ?? []
      const sig = headings
        .slice(0, 8)
        .map((h) => h.trim())
        .join(' | ')
      if (sig) headingPatterns.set(sig, (headingPatterns.get(sig) ?? 0) + 1)
      if (structureSamples.length < 6) {
        structureSamples.push({
          slug: a.slug ?? '',
          model,
          date: typeof rec.date === 'string' ? rec.date : String(rec.date ?? ''),
          head: text.slice(0, 280).replace(/\s+/g, ' '),
        })
      }
    }
  }

  console.log({
    published: artworks.docs.length,
    withVision: withVision.length,
    multiAnalysisWorks: multi.length,
    multiSlugs: multi.map((a) => ({
      slug: a.slug,
      n: a.visionAnalyses!.length,
      models: a.visionAnalyses!.map((r) => r?.model),
      dates: a.visionAnalyses!.map((r) => r?.date),
      lens: a.visionAnalyses!.map((r) => (typeof r?.text === 'string' ? r.text.length : 0)),
    })),
  })
  summarize('analyses per work (works with ≥1)', analysisCounts)
  summarize('analysis text length (chars)', textLens)
  console.log('analysis object keys:', Object.fromEntries(analysisKeyCounter))
  console.log('models:', Object.fromEntries([...modelCounter.entries()].sort((a, b) => b[1] - a[1])))
  console.log(
    'top heading signatures:',
    [...headingPatterns.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12),
  )
  console.log('structure samples:', structureSamples)

  // Longest analysis
  let longest: { slug: string; model: string; date: string; len: number } | null = null
  for (const a of withVision) {
    for (const row of a.visionAnalyses ?? []) {
      const len = typeof row?.text === 'string' ? row.text.length : 0
      if (!longest || len > longest.len) {
        longest = {
          slug: a.slug ?? '',
          model: row?.model ?? '',
          date: String(row?.date ?? ''),
          len,
        }
      }
    }
  }
  console.log('longest analysis', longest)

  // Brackets, length buckets, phase tools, dual-vision diffs
  const bracketCounts = new Map<string, number>()
  const summarisedish: Array<{ session: string; bracket: string; ctx: string }> = []
  let setPhaseTools = 0
  const toolNameCounts = new Map<string, number>()
  const lenBuckets: Record<string, number> = {
    '1-40': 0,
    '41-120': 0,
    '121-400': 0,
    '401-1000': 0,
    '1001+': 0,
  }

  for (const session of sessions.docs) {
    const messages = Array.isArray(session.messages) ? session.messages : []
    for (const entry of messages) {
      if (!entry || typeof entry !== 'object') continue
      const record = entry as Record<string, unknown>
      if (Array.isArray(record.toolUses)) {
        for (const tool of record.toolUses) {
          if (!tool || typeof tool !== 'object') continue
          const name = typeof (tool as { name?: unknown }).name === 'string'
            ? (tool as { name: string }).name
            : '(unnamed)'
          toolNameCounts.set(name, (toolNameCounts.get(name) ?? 0) + 1)
          if (name === 'set_phase' || name === 'setPhase') setPhaseTools += 1
        }
      }
    }
    for (const turn of messagesForPublicTranscript(messages)) {
      const L = turn.content.length
      if (L <= 40) lenBuckets['1-40'] += 1
      else if (L <= 120) lenBuckets['41-120'] += 1
      else if (L <= 400) lenBuckets['121-400'] += 1
      else if (L <= 1000) lenBuckets['401-1000'] += 1
      else lenBuckets['1001+'] += 1

      const brackets = turn.content.match(/\[[^\]]{1,120}\]/g) ?? []
      for (const b of brackets) {
        bracketCounts.set(b, (bracketCounts.get(b) ?? 0) + 1)
        if (
          /summar|editorial|omitted|redacted|continued|truncated|note:/i.test(b) &&
          summarisedish.length < 12
        ) {
          summarisedish.push({
            session: session.sessionId ?? '',
            bracket: b,
            ctx: turn.content.slice(0, 200).replace(/\s+/g, ' '),
          })
        }
      }
    }
  }

  console.log('\n=== BRACKETS / PHASE / LENGTH BUCKETS ===')
  console.log({
    setPhaseTools,
    topToolNames: [...toolNameCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20),
    lenBuckets,
    topBrackets: [...bracketCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25),
    summarisedish,
  })

  const dual = await payload.find({
    collection: 'artworks',
    where: {
      slug: {
        in: ['world-war-one', 'brandenburg-gate-1947-1961-2020', 'basel-switzerland'],
      },
    },
    limit: 10,
    depth: 0,
    overrideAccess: true,
    select: { slug: true, visionAnalyses: true },
  })
  console.log('dual vision', JSON.stringify(
    dual.docs.map((a) => ({
      slug: a.slug,
      rows: (a.visionAnalyses ?? []).map((r, i, rows) => ({
        model: r?.model,
        date: r?.date,
        len: typeof r?.text === 'string' ? r.text.length : 0,
        identicalToFirst: i === 0 ? null : r?.text === rows[0]?.text,
        head: typeof r?.text === 'string' ? r.text.slice(0, 90).replace(/\s+/g, ' ') : '',
      })),
    })),
    null,
    2,
  ))

  const timelineSamples: unknown[] = []
  for (const s of sessions.docs) {
    if (!Array.isArray(s.fieldUpdateTimeline)) continue
    for (const row of s.fieldUpdateTimeline) {
      if (row && typeof row === 'object') {
        timelineSamples.push({ sessionId: s.sessionId, keys: Object.keys(row), row })
        if (timelineSamples.length >= 3) break
      }
    }
    if (timelineSamples.length >= 3) break
  }
  console.log('timeline entry samples', JSON.stringify(timelineSamples, null, 2))

  // deutsche-stadt session public turn count (for HTML context)
  const ds = sessions.docs.filter((s) => {
    const msgs = messagesForPublicTranscript(s.messages)
    return msgs.length > 0
  })
  void ds
  const artDs = await payload.find({
    collection: 'artworks',
    where: { slug: { equals: 'deutsche-stadt' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { slug: true, visionAnalyses: true },
  })
  const dsSessions = await payload.find({
    collection: 'sessions',
    where: {
      and: [
        { status: { equals: 'completed' } },
        {
          or: [
            { 'primaryArtwork.slug': { equals: 'deutsche-stadt' } },
            { 'artworkRecord.slug': { equals: 'deutsche-stadt' } },
          ],
        },
      ],
    },
    limit: 20,
    depth: 0,
    overrideAccess: true,
  }).catch(async () => {
    // relationship slug query may fail — fall back to all and filter in JS
    return { docs: sessions.docs }
  })

  const dsRelated = (dsSessions.docs.length ? dsSessions.docs : sessions.docs).filter((s) => {
    // best-effort: sessionId contains slug or we already filtered
    return (
      (s.sessionId ?? '').includes('deutsche-stadt') ||
      (s.sessionId ?? '').includes('deutsche')
    )
  })
  console.log(
    'deutsche-stadt sessions',
    dsRelated.map((s) => ({
      id: s.sessionId,
      pub: messagesForPublicTranscript(s.messages).length,
      raw: Array.isArray(s.messages) ? s.messages.length : 0,
    })),
  )
  console.log(
    'deutsche-stadt vision',
    (artDs.docs[0]?.visionAnalyses ?? []).map((r) => ({
      model: r?.model,
      date: r?.date,
      len: typeof r?.text === 'string' ? r.text.length : 0,
    })),
  )

  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
