import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { corpusArtifactDir } from '@/lib/corpus/artifact/paths'

export type ProtocolPublishStatus = {
  state: 'idle' | 'queued' | 'running' | 'done' | 'failed'
  step: string
  version?: string
  message: string
  updatedAt: string
}

export function protocolPublishStatusPath(cwd?: string): string {
  return path.join(corpusArtifactDir(cwd), 'protocol-publish-status.json')
}

export function corpusNextDir(cwd?: string): string {
  return path.join(cwd ?? process.cwd(), 'data', 'corpus-next')
}

export async function readProtocolPublishStatus(cwd?: string): Promise<ProtocolPublishStatus> {
  try {
    const raw = await readFile(protocolPublishStatusPath(cwd), 'utf8')
    return JSON.parse(raw) as ProtocolPublishStatus
  } catch {
    return {
      state: 'idle',
      step: 'idle',
      message: '',
      updatedAt: new Date().toISOString(),
    }
  }
}

export async function writeProtocolPublishStatus(
  status: Omit<ProtocolPublishStatus, 'updatedAt'>,
  cwd?: string,
): Promise<void> {
  await mkdir(corpusArtifactDir(cwd), { recursive: true })
  const next: ProtocolPublishStatus = { ...status, updatedAt: new Date().toISOString() }
  await writeFile(protocolPublishStatusPath(cwd), `${JSON.stringify(next, null, 2)}\n`, 'utf8')
}
