let leaveGuard: (() => boolean) | null = null

/** Return false to keep the user on the page. */
export function setStudioLeaveGuard(guard: (() => boolean) | null) {
  leaveGuard = guard
}

export function confirmStudioLeave(): boolean {
  if (!leaveGuard) return true
  return leaveGuard()
}
