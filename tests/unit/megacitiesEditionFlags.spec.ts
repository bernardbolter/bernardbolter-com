import { describe, expect, it } from 'vitest'

import { syncMegacitiesEditionFlags } from '@/lib/artwork/megacitiesEditionFlags'

describe('syncMegacitiesEditionFlags', () => {
  it('derives printAvailable + hasEditions and marks full-size original', () => {
    const data: Record<string, unknown> = {
      seriesSlug: 'megacities',
      megacities: {
        print: {
          printAvailable: false,
          editions: [
            { seriesTierKey: 'full-size', available: true, isOriginalTier: false },
            { seriesTierKey: 'a0', available: true, isOriginalTier: false },
            { seriesTierKey: 'a1', available: true, isOriginalTier: false },
          ],
        },
      },
    }

    syncMegacitiesEditionFlags(data)

    const print = (data.megacities as { print: Record<string, unknown> }).print
    expect(print.printAvailable).toBe(true)
    expect(data.hasEditions).toBe('limited')
    const editions = print.editions as Array<{ seriesTierKey: string; isOriginalTier: boolean }>
    expect(editions.find((row) => row.seriesTierKey === 'full-size')?.isOriginalTier).toBe(true)
    expect(editions.find((row) => row.seriesTierKey === 'a0')?.isOriginalTier).toBe(false)
  })

  it('sets none/false when no edition rows', () => {
    const data: Record<string, unknown> = {
      seriesSlug: 'megacities',
      megacities: { print: { printAvailable: true, editions: [] } },
    }
    syncMegacitiesEditionFlags(data)
    const print = (data.megacities as { print: Record<string, unknown> }).print
    expect(print.printAvailable).toBe(false)
    expect(data.hasEditions).toBe('none')
  })

  it('ignores non-megacities series', () => {
    const data: Record<string, unknown> = {
      seriesSlug: 'digital-city-series',
      hasEditions: 'none',
      megacities: {
        print: {
          printAvailable: false,
          editions: [{ seriesTierKey: 'full-size', available: true }],
        },
      },
    }
    syncMegacitiesEditionFlags(data)
    expect(data.hasEditions).toBe('none')
  })
})
