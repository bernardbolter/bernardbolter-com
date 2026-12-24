import type { Payload } from 'payload'

import { loadLiveProtocol, listLiveProtocolVersions } from '@/lib/artOfficial/protocol/protocolDocument'
import type { ProtocolVersionCheck } from '@/lib/artOfficial/contract/validateEnvelopeDryRun'

export async function loadProtocolVersionCheck(
  payload: Payload,
): Promise<ProtocolVersionCheck> {
  const live = await loadLiveProtocol(payload)
  const known = await listLiveProtocolVersions(payload)
  const knownVersions = known.includes(live.version) ? known : [...known, live.version]
  return { liveVersion: live.version, knownVersions }
}
