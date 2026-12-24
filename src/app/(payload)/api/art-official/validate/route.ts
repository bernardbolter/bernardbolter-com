import { getPayload } from 'payload'

import config from '@payload-config'
import { validateEnvelopeDryRun } from '@/lib/artOfficial/contract/validateEnvelopeDryRun'
import { loadProtocolVersionCheck } from '@/lib/protocol/protocolVersionCheck'

/**
 * Dry-run envelope validate — commits nothing.
 * Public: Claude sessions need to request a validate URL without studio auth.
 * Zod .strict() failure → wholePasteRejected with per-issue paths.
 */
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json(
      {
        ok: false,
        wholePasteRejected: true,
        rejected: [{ path: '(root)', reason: 'Invalid JSON body' }],
        accepted: [],
        silentlyDropped: [],
      },
      { status: 400 },
    )
  }

  let protocolCheck
  try {
    const payload = await getPayload({ config })
    protocolCheck = await loadProtocolVersionCheck(payload)
  } catch {
    protocolCheck = undefined
  }

  const result = validateEnvelopeDryRun(body, protocolCheck)
  const status = result.wholePasteRejected ? 400 : result.ok ? 200 : 422
  return Response.json(result, { status })
}
