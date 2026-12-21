'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { StudioButton } from '@/components/studio/StudioButton'

export function StudioLogoutButton() {
  const router = useRouter()
  const [submitting, setSubmitting] = useState(false)

  async function onLogout() {
    setSubmitting(true)
    try {
      await fetch('/api/studio/logout', { method: 'POST', credentials: 'include' })
      router.replace('/studio/login')
      router.refresh()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <StudioButton
      type="button"
      variant="subtle"
      className="studio-shell__logout"
      onClick={onLogout}
      loading={submitting}
    >
      {submitting ? 'Signing out…' : 'Log out'}
    </StudioButton>
  )
}
