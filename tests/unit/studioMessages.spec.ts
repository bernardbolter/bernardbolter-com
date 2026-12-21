import { describe, expect, it } from 'vitest'

import { STUDIO_MAIN_EXISTS, studioFailureMessage } from '@/lib/studio/studioMessages'

describe('studioFailureMessage', () => {
  it('maps 401 and Unauthorized to an expired login', () => {
    expect(studioFailureMessage(401, { error: 'Unauthorized' })).toBe('Your login has expired')
    expect(studioFailureMessage(401)).toBe('Your login has expired')
    expect(studioFailureMessage(200, { error: 'Unauthorized' })).toBe('Your login has expired')
  })

  it('maps 409 main-exists to the painting message', () => {
    expect(studioFailureMessage(409, { code: 'main-exists' })).toBe(STUDIO_MAIN_EXISTS)
    expect(studioFailureMessage(200, { code: 'main-exists' })).toBe(STUDIO_MAIN_EXISTS)
  })

  it('keeps a readable server sentence and fills in the rest', () => {
    expect(studioFailureMessage(400, { error: 'Wikidata did not answer' })).toBe('Wikidata did not answer')
    expect(studioFailureMessage(500, {})).toBe('The server had a problem. Try again.')
    expect(studioFailureMessage(400, {})).toBe('That did not work. Try again.')
  })
})
