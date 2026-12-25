import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

const PROTOCOL_TEXT = readFileSync(
  path.join(process.cwd(), 'tests/fixtures/protocol-1.2.0-filled.txt'),
  'utf8',
)

import { omitPrivateArtworkCommerceFields } from '@/hooks/artworkAfterRead'
import { Artworks } from '@/collections/Artworks'
import { NowLines } from '@/collections/NowLines'
import { SourcePhotos } from '@/collections/SourcePhotos'
import { Stories } from '@/collections/Stories'
import { historicalDateSourceUrl } from '@/lib/ach/historicalDateSource'
import { isFieldAllowedForAgent } from '@/lib/artOfficial/fieldAllowlist'
import { buildAchSessionBlock } from '@/lib/artOfficial/promptBlocks'
import type { Field } from 'payload'

function fieldNamed(fields: Field[] | undefined, name: string): Field | undefined {
  if (!fields) return undefined
  for (const field of fields) {
    if ('name' in field && field.name === name) return field
    if (field.type === 'tabs') {
      for (const tab of field.tabs) {
        const found = fieldNamed(tab.fields, name)
        if (found) return found
      }
    }
    if ('fields' in field && Array.isArray(field.fields)) {
      const found = fieldNamed(field.fields, name)
      if (found) return found
    }
  }
  return undefined
}

const anonymousReq = { req: { user: null } } as never
const signedInReq = { req: { user: { id: 1, roles: ['artist'] } } } as never

describe('content field privacy', () => {
  it('keeps source-photo storyNotes and notes private', () => {
    const storyNotes = fieldNamed(SourcePhotos.fields, 'storyNotes')
    const notes = fieldNamed(SourcePhotos.fields, 'notes')
    expect(storyNotes && 'access' in storyNotes && storyNotes.access?.read?.(anonymousReq)).toBe(false)
    expect(notes && 'access' in notes && notes.access?.read?.(anonymousReq)).toBe(false)
    expect(storyNotes && 'access' in storyNotes && storyNotes.access?.read?.(signedInReq)).toBe(true)
    expect(notes && 'access' in notes && notes.access?.read?.(signedInReq)).toBe(true)
  })

  it('keeps artwork interview private', () => {
    const interview = fieldNamed(Artworks.fields, 'interview')
    expect(interview && 'access' in interview && interview.access?.read?.(anonymousReq)).toBe(false)
    expect(interview && 'access' in interview && interview.access?.read?.(signedInReq)).toBe(true)
    expect(
      omitPrivateArtworkCommerceFields({
        title: 'Hallesches Tor',
        interview: [{ question: 'Why?', answer: 'Because.' }],
      }),
    ).not.toHaveProperty('interview')
  })

  it('lets only signed-in users read stories', () => {
    expect(Stories.access?.read?.(anonymousReq)).toBe(false)
    expect(Stories.access?.read?.(signedInReq)).toBe(true)
  })

  it('hides inactive now-lines from anonymous readers', () => {
    expect(NowLines.access?.read?.(anonymousReq)).toEqual({ active: { equals: true } })
    expect(NowLines.access?.read?.(signedInReq)).toBe(true)
  })
})

describe('historical date readers', () => {
  it('falls back to wikiLink when sourceUrl is empty', () => {
    expect(
      historicalDateSourceUrl({
        year: 1791,
        event: 'Brandenburg Gate completed by Carl Gotthard Langhans',
        wikiLink: 'https://en.wikipedia.org/wiki/Brandenburg_Gate',
      }),
    ).toBe('https://en.wikipedia.org/wiki/Brandenburg_Gate')
  })

  it('prefers sourceUrl when it is present', () => {
    expect(
      historicalDateSourceUrl({
        wikiLink: 'https://en.wikipedia.org/wiki/Brandenburg_Gate',
        sourceUrl: 'https://example.org/monument',
      }),
    ).toBe('https://example.org/monument')
  })
})

describe('Art/Official content fields', () => {
  it('lets the agent stage the new artwork fields', () => {
    expect(isFieldAllowedForAgent('artworks', 'interview')).toBe(true)
    expect(isFieldAllowedForAgent('artworks', 'ach.location.colorfulFact')).toBe(true)
    expect(isFieldAllowedForAgent('artworks', 'ach.location.colorfulFactSourceUrl')).toBe(true)
    expect(isFieldAllowedForAgent('artworks', 'ach.revealSlider.photoRect')).toBe(true)
  })

  it('uses the same ACH beat 8b text as the protocol', () => {
    const block = buildAchSessionBlock(PROTOCOL_TEXT)
    expect(block).toContain('### 8b. The place (A Colorful History)')
    expect(block).toContain('ach.location.keyHistoricalDates')
    expect(block).toContain('ach.location.colorfulFact')
    expect(block).toContain('Never ask for `olderStory` or `newerStory`')
    expect(block).toContain('Don\'t fill')
    expect(block).toContain('interview')
  })
})
