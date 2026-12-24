import { getArtOfficialProtocolDocument } from '@/lib/artOfficial/protocol/protocolDocument'

/**
 * Step 8b from the protocol document — single source for the ACH prompt block.
 */
export function getAchBeat8bText(): string {
  const text = getArtOfficialProtocolDocument().text
  const start = text.indexOf('### 8b. The place (A Colorful History)')
  const end = text.indexOf('### 9. Describe it again')
  if (start < 0 || end < 0 || end <= start) {
    throw new Error('Protocol document is missing step 8b')
  }
  return text.slice(start, end).trim()
}
