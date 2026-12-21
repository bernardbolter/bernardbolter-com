export const STUDIO_LOGIN_EXPIRED = 'Your Studio login has expired — log in again'
export const STUDIO_MAIN_EXISTS = 'This painting already has a main photo'

type FailureBody = {
  error?: unknown
  code?: unknown
}

/** Turn a studio API failure into a short sentence that says what to do. */
export function studioFailureMessage(status: number, body?: FailureBody | null): string {
  if (status === 401 || body?.error === 'Unauthorized') return 'Your login has expired'
  if (status === 409 || body?.code === 'main-exists') return STUDIO_MAIN_EXISTS
  if (typeof body?.error === 'string' && body.error.trim()) return body.error.trim()
  if (status >= 500) return 'The server had a problem. Try again.'
  return 'That did not work. Try again.'
}
