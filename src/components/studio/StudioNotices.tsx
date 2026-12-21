'use client'

import { useEffect, useState, type ReactNode } from 'react'

import { StudioButton } from '@/components/studio/StudioButton'
import { confirmStudioLeave } from '@/lib/studio/studioLeave'
import {
  STUDIO_NOTICE_EVENT,
  STUDIO_SESSION_EXPIRED_EVENT,
  type StudioNotice,
} from '@/lib/studio/studioFetch'
import { STUDIO_LOGIN_EXPIRED } from '@/lib/studio/studioMessages'

type Toast = StudioNotice & { id: number }

let nextToastId = 1

function loginHref(): string {
  const path = `${window.location.pathname}${window.location.search}`
  return `/studio/login?from=${encodeURIComponent(path.startsWith('/studio') ? path : '/studio')}`
}

export function StudioNotices({ children }: { children: ReactNode }) {
  const [expired, setExpired] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => {
    function onNotice(event: Event) {
      const detail = (event as CustomEvent<StudioNotice>).detail
      if (!detail?.message) return
      const toast: Toast = { ...detail, id: nextToastId++ }
      setToasts((current) => [...current, toast])
      if (detail.kind === 'success') {
        window.setTimeout(() => {
          setToasts((current) => current.filter((item) => item.id !== toast.id))
        }, 4000)
      }
    }
    function onExpired() {
      setExpired(true)
    }
    window.addEventListener(STUDIO_NOTICE_EVENT, onNotice)
    window.addEventListener(STUDIO_SESSION_EXPIRED_EVENT, onExpired)
    return () => {
      window.removeEventListener(STUDIO_NOTICE_EVENT, onNotice)
      window.removeEventListener(STUDIO_SESSION_EXPIRED_EVENT, onExpired)
    }
  }, [])

  return (
    <>
      {expired ? (
        <div className="studio-session-banner" role="alert">
          <p>{STUDIO_LOGIN_EXPIRED}</p>
          <StudioButton
            type="button"
            variant="primary"
            size="small"
            onClick={() => {
              if (!confirmStudioLeave()) return
              window.location.assign(loginHref())
            }}
          >
            Log in again
          </StudioButton>
        </div>
      ) : null}
      {children}
      {toasts.length > 0 ? (
        <div className="studio-toasts" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={`studio-toast studio-toast--${toast.kind}`} role="status">
              <p>{toast.message}</p>
              {toast.kind === 'error' ? (
                <button
                  type="button"
                  className="studio-toast__dismiss"
                  onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
                >
                  Dismiss
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </>
  )
}
