/**
 * Step 8b from the protocol document — single source for the ACH prompt block.
 */
export function getAchBeat8bText(protocolText: string): string {
  const start = protocolText.indexOf('### 8b. The place (A Colorful History)')
  const end = protocolText.indexOf('### 9. Describe it again')
  if (start < 0 || end < 0 || end <= start) {
    throw new Error('Protocol document is missing step 8b')
  }
  return protocolText.slice(start, end).trim()
}
