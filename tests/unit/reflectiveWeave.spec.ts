import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

const PROTOCOL_TEXT = readFileSync(
  path.join(process.cwd(), 'tests/fixtures/protocol-1.2.0-filled.txt'),
  'utf8',
)

import {
  buildAchSessionBlock,
  buildDcsSessionBlock,
  buildReflectiveWeaveBlock,
  buildSessionCloseBlock,
  buildVisionPhaseBlock,
  buildWhereHasThisLivedBlock,
} from '@/lib/artOfficial/promptBlocks'

describe('reflective weave prompt blocks', () => {
  it('defines weave, staging-as-you-go, and extension caps', () => {
    const block = buildReflectiveWeaveBlock()
    expect(block).toContain('REFLECTIVE CORE')
    expect(block).toContain('After no more than two practical')
    expect(block).toContain('stage it immediately')
    expect(block).toContain('intent')
    expect(block).toContain('seriesContext')
    expect(block).toContain('DEFERRABLE')
  })

  it('requires reflective close-gate before wrap-up', () => {
    const block = buildSessionCloseBlock()
    expect(block).toContain('REFLECTIVE CLOSE-GATE')
    expect(block).toContain('makingNote')
    expect(block).toContain('encounterNote')
    expect(block).toContain('firstImpression')
    expect(block).toContain('secondDescription')
    expect(block).toContain('WHERE-HAS-THIS-LIVED CLOSE-GATE')
    expect(block).toContain('Do NOT invite wrap-up')
  })

  it('keeps first-sight acknowledgment short and defers deep re-ask', () => {
    const block = buildVisionPhaseBlock()
    expect(block).toContain('2-4 sentences')
    expect(block).toContain('Do NOT perform the full blind-vs-image reconciliation here')
    expect(block).toContain('formal late-session re-ask tied to firstImpression')
  })

  it('marks where-has-this-lived as mandatory with explicit deferral only', () => {
    const block = buildWhereHasThisLivedBlock()
    expect(block).toContain('mandatory in every artwork-cataloguing session')
    expect(block).toContain('deferred only when the artist explicitly says to come back later')
    expect(block).not.toContain('salesRecord')
    expect(block).not.toContain('insuranceValue')
    expect(block).toContain('PRIVATE NOTE')
    expect(block).toContain('Do NOT write exhibition history into workContext')
  })

  it('marks DCS edition tiers and stats as deferrable', () => {
    const block = buildDcsSessionBlock()
    expect(block).toContain('DEFERRABLE')
    expect(block).toContain('dcs.editionTiers')
    expect(block).toContain('reflective close-gate')
  })

  it('uses protocol beat 8b as the ACH session block', () => {
    const block = buildAchSessionBlock(PROTOCOL_TEXT)
    expect(block).toContain('### 8b. The place (A Colorful History)')
    expect(block).toContain('a-colorful-history')
    expect(block).toContain('gates-of-perception')
  })
})
