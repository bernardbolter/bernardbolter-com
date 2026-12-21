import { afterEach, describe, expect, it, vi } from 'vitest'

import { STUDIO_SESSION_EXPIRED_EVENT, studioFetch } from '@/lib/studio/studioFetch'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('studioFetch 401', () => {
  it('sends the session cookie and reports an expired login', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const expired = vi.fn()
    window.addEventListener(STUDIO_SESSION_EXPIRED_EVENT, expired)

    const result = await studioFetch('/api/studio/subjects/search', {
      method: 'POST',
      body: '{}',
    })

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/studio/subjects/search',
      expect.objectContaining({ credentials: 'include', method: 'POST' }),
    )
    expect(result.ok).toBe(false)
    expect(result.expired).toBe(true)
    expect(result.message).toBe('Your login has expired')
    expect(expired).toHaveBeenCalledTimes(1)
    window.removeEventListener(STUDIO_SESSION_EXPIRED_EVENT, expired)
  })
})
