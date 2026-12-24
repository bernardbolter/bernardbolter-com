import type { Job, PgBoss } from 'pg-boss'
import { getPayload } from 'payload'

import config from '@payload-config'
import { JOB_NAMES, type PublishProtocolPayload } from '@/lib/queue/jobs'
import { publishProtocol } from '@/lib/protocol/publishProtocol'

export async function handlePublishProtocol(jobs: Job<PublishProtocolPayload>[]) {
  const payload = await getPayload({ config })
  for (const job of jobs) {
    await publishProtocol({
      payload,
      version: job.data.version,
      changeNote: job.data.changeNote,
    })
  }
}

export async function registerPublishProtocolWorker(boss: PgBoss): Promise<void> {
  await boss.work(JOB_NAMES.PUBLISH_PROTOCOL, handlePublishProtocol)
}
