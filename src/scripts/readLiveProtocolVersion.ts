/**
 * Print the live protocol version from the database, or from the last corpus build.
 * Used by deploy-netcup.sh. Never prints env values.
 */
import dotenv from 'dotenv'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

import { getPayload } from 'payload'
import config from '@payload-config'
import { loadLiveProtocol } from '@/lib/artOfficial/protocol/protocolDocument'

async function main() {
  try {
    const payload = await getPayload({ config })
    const live = await loadLiveProtocol(payload)
    process.stdout.write(`${live.version}\n`)
    process.exit(0)
  } catch {
    const live = await loadLiveProtocol(null)
    process.stdout.write(`${live.version}\n`)
    process.exit(0)
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
