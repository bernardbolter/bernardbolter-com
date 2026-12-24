import { mkdir, open, readFile, unlink } from 'node:fs/promises'
import path from 'node:path'

import { corpusArtifactDir } from '@/lib/corpus/artifact/paths'

export type CorpusBuildLockHandle = {
  path: string
  release: () => Promise<void>
}

function lockPath(cwd?: string): string {
  return path.join(corpusArtifactDir(cwd), '.corpus-build.lock')
}

export async function readCorpusBuildLock(cwd?: string): Promise<string | null> {
  try {
    return await readFile(lockPath(cwd), 'utf8')
  } catch {
    return null
  }
}

/** Exclusive lock shared by nightly corpus:build and protocol publish. */
export async function acquireCorpusBuildLock(
  owner: string,
  cwd?: string,
): Promise<CorpusBuildLockHandle> {
  await mkdir(corpusArtifactDir(cwd), { recursive: true })
  const file = lockPath(cwd)
  try {
    const handle = await open(file, 'wx')
    await handle.writeFile(`${owner} ${new Date().toISOString()}\n`, 'utf8')
    await handle.close()
  } catch (error) {
    const held = await readCorpusBuildLock(cwd)
    const reason = held?.trim() || 'another build'
    throw new Error(`A corpus build is already running (${reason}).`)
  }
  return {
    path: file,
    release: async () => {
      try {
        await unlink(file)
      } catch {
        // already released
      }
    },
  }
}
