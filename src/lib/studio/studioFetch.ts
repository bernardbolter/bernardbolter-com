import { studioFailureMessage } from '@/lib/studio/studioMessages'

export const STUDIO_NOTICE_EVENT = 'studio-notice'
export const STUDIO_SESSION_EXPIRED_EVENT = 'studio-session-expired'

export type StudioNotice = {
  kind: 'error' | 'success'
  message: string
}

export type StudioFetchResult = {
  ok: boolean
  status: number
  data: Record<string, unknown>
  message: string | null
  expired: boolean
}

export function publishStudioNotice(notice: StudioNotice) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<StudioNotice>(STUDIO_NOTICE_EVENT, { detail: notice }))
}

export function publishStudioSuccess(message: string) {
  publishStudioNotice({ kind: 'success', message })
}

export function reportStudioHttpError(
  status: number,
  body?: { error?: unknown; code?: unknown },
): string {
  const message = studioFailureMessage(status, body)
  if (status === 401) publishStudioSessionExpired()
  publishStudioNotice({ kind: 'error', message })
  return message
}

function publishStudioSessionExpired() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(STUDIO_SESSION_EXPIRED_EVENT))
}

/** Same-origin studio calls always send the session cookie. */
export async function studioFetch(input: RequestInfo | URL, init?: RequestInit): Promise<StudioFetchResult> {
  let response: Response
  try {
    response = await fetch(input, { ...init, credentials: 'include' })
  } catch {
    const message = 'The network request failed. Try again.'
    publishStudioNotice({ kind: 'error', message })
    return { ok: false, status: 0, data: {}, message, expired: false }
  }

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>
  if (response.ok) {
    return { ok: true, status: response.status, data, message: null, expired: false }
  }

  const message = studioFailureMessage(response.status, {
    error: data.error,
    code: data.code,
  })
  if (response.status === 401) publishStudioSessionExpired()
  publishStudioNotice({ kind: 'error', message })
  return { ok: false, status: response.status, data, message, expired: response.status === 401 }
}
