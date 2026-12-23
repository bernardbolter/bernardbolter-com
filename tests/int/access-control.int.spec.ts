import config from '@payload-config'
import { getPool } from '@/lib/payload/getPool'
import { beforeAll, describe, expect, it } from 'vitest'
import { getPayload } from 'payload'

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)('Payload access control (anonymous)', () => {
  let schemaHasArtworkRecordOrigin = false
  let schemaHasInterview = false

  beforeAll(async () => {
    const payload = await getPayload({ config })
    const pool = getPool(payload)
    const { rows } = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'artworks'
          AND column_name = 'record_origin'
      ) AS exists`,
    )
    schemaHasArtworkRecordOrigin = Boolean(rows[0]?.exists)
    const interview = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'artworks_interview'
      ) AS exists`,
    )
    schemaHasInterview = Boolean(interview.rows[0]?.exists)
  })

  it('artworks find uses published + artist-catalogued constraint', async () => {
    if (!schemaHasArtworkRecordOrigin || !schemaHasInterview) return

    const payload = await getPayload({ config })
    const res = await payload.find({
      collection: 'artworks',
      limit: 5,
      overrideAccess: false,
    })
    for (const doc of res.docs) {
      expect(doc.status).toBe('published')
      expect(doc.recordOrigin).toBe('artist-catalogued')
    }
  })

  it('askingPrice is not returned to anonymous local API reads', async () => {
    if (!schemaHasArtworkRecordOrigin || !schemaHasInterview) return

    const payload = await getPayload({ config })
    const res = await payload.find({
      collection: 'artworks',
      limit: 1,
      overrideAccess: false,
    })
    const doc = res.docs[0]
    if (!doc) return
    expect(doc.askingPrice).toBeUndefined()
    expect(doc).not.toHaveProperty('ownershipHistory')
    expect(doc).not.toHaveProperty('loanHistory')
    expect(doc).not.toHaveProperty('provenanceConfidenceLayer')
  })

  it('does not return source-photo storyNotes or notes to anonymous readers', async () => {
    const payload = await getPayload({ config })
    const res = await payload.find({
      collection: 'source-photos',
      where: { published: { equals: true } },
      limit: 5,
      depth: 0,
      overrideAccess: false,
    })
    expect(res.docs.length).toBeGreaterThan(0)
    for (const doc of res.docs) {
      expect(doc).not.toHaveProperty('storyNotes')
      expect(doc).not.toHaveProperty('notes')
    }
  })

  it('does not return interview to anonymous artwork readers', async () => {
    const payload = await getPayload({ config })
    const pool = getPool(payload)
    const { rows } = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'artworks_interview'
      ) AS exists`,
    )
    if (!rows[0]?.exists) return

    const res = await payload.find({
      collection: 'artworks',
      where: { slug: { equals: 'hallesches-tor-1894' } },
      limit: 1,
      depth: 0,
      overrideAccess: false,
    })
    const doc = res.docs[0]
    if (!doc) return
    expect(doc).not.toHaveProperty('interview')
  })

  it('does not let anonymous readers list stories', async () => {
    const payload = await getPayload({ config })
    const pool = getPool(payload)
    const { rows } = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'stories'
      ) AS exists`,
    )
    if (!rows[0]?.exists) return

    await expect(
      payload.find({
        collection: 'stories',
        limit: 1,
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('does not return inactive now-lines to anonymous readers', async () => {
    const payload = await getPayload({ config })
    const pool = getPool(payload)
    const { rows } = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'now_lines'
      ) AS exists`,
    )
    if (!rows[0]?.exists) return

    const res = await payload.find({
      collection: 'now-lines',
      limit: 50,
      overrideAccess: false,
    })
    for (const doc of res.docs) {
      expect(doc.active).toBe(true)
    }
  })

  it('still reads old timeline rows that only have wikiLink', async () => {
    const payload = await getPayload({ config })
    const pool = getPool(payload)
    const { rows } = await pool.query<{
      year: number
      wiki_link: string | null
      event: string | null
    }>(
      `SELECT d.year, d.wiki_link, l.event
       FROM artworks a
       JOIN artworks_ach_location_key_historical_dates d ON d._parent_id = a.id
       LEFT JOIN artworks_ach_location_key_historical_dates_locales l
         ON l._parent_id = d.id AND l._locale = 'en'
       WHERE a.slug IN ('brandenburger-tor-1899', 'cliff-house-1863')
       ORDER BY a.slug, d._order`,
    )
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.year).toBeTruthy()
      expect(row.event).toBeTruthy()
      expect(row.wiki_link).toBeTruthy()
    }
  })
})
