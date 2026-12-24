import { readFile } from 'node:fs/promises'

import { buildArtOfficialContract } from '@/lib/artOfficial/contract/buildContractArtifact'
import { artOfficialContractPath } from '@/lib/artOfficial/contract/paths'
import type { ArtOfficialContract } from '@/lib/artOfficial/contract/types'
import { ART_OFFICIAL_CONTRACT_VERSION } from '@/lib/artOfficial/contract/versions'
import { loadLiveProtocol } from '@/lib/artOfficial/protocol/protocolDocument'
import type { Payload } from 'payload'

export async function readArtOfficialContract(
  cwd?: string,
): Promise<ArtOfficialContract | null> {
  try {
    const raw = await readFile(artOfficialContractPath(cwd), 'utf8')
    return JSON.parse(raw) as ArtOfficialContract
  } catch {
    return null
  }
}

/**
 * Prefer nightly artifact when it matches the live contract version.
 * After an importer/contract deploy, fall back to a live build so the page
 * cannot disagree with Zod until the next corpus:build writes a fresh artifact.
 */
export async function loadArtOfficialContractForPage(
  cwd?: string,
): Promise<ArtOfficialContract> {
  const fromDisk = await readArtOfficialContract(cwd)
  if (
    fromDisk &&
    fromDisk['art-official:contractVersion'] === ART_OFFICIAL_CONTRACT_VERSION
  ) {
    return fromDisk
  }
  return buildArtOfficialContract()
}

export async function loadArtOfficialProtocolText(
  cwd?: string,
  payload?: Payload | null,
): Promise<string> {
  const live = await loadLiveProtocol(payload, cwd)
  return live.text
}
