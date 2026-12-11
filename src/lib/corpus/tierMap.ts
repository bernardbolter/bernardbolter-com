import { CORPUS_BASE } from '@/lib/corpus/constants'

export type BuildTierMapOptions = {
  /**
   * Include Tier 3 (vision analysis HTML page). Default true for corpus ladders.
   * Pass false for per-artwork responses with zero vision analyses.
   */
  includeVisionTier?: boolean
}

/**
 * Self-description block on corpus / Tier 5 envelopes.
 * Addresses are stable export URLs — descriptions name the current shape
 * (corpus / work / throughline; HTML primary, JSON as export), not the retired
 * five-tier ladder narrative. Do not change url / urlTemplate values.
 */
export function buildTierMap(
  baseUrl: string = CORPUS_BASE,
  options: BuildTierMapOptions = {},
): Record<string, unknown> {
  const includeVision = options.includeVisionTier !== false

  const map: Record<string, unknown> = {
    '1': {
      url: `${baseUrl}/api/corpus/index`,
      scope: 'corpus',
      depth: 'gist',
      description:
        'JSON export of the corpus index (gist). HTML counterpart: /corpus. Start here for corpus-wide triage.',
    },
    '2': {
      url: `${baseUrl}/api/corpus/index?depth=survey`,
      scope: 'subset',
      depth: 'survey',
      description:
        'JSON export of the corpus index at survey depth — more per-entry context, still corpus-wide.',
    },
  }

  if (includeVision) {
    map['3'] = {
      urlTemplate: `${baseUrl}/{slug}/vision`,
      scope: 'work',
      depth: 'vision',
      description:
        'HTML vision page for one work (machine analyses). No separate JSON vision endpoint; analyses also appear on the work JSON export and the artwork page.',
    }
  }

  map['4'] = {
    urlTemplate: `${baseUrl}/api/corpus/{slug}`,
    scope: 'work',
    depth: 'record',
    description:
      'JSON export of one work’s full structured record. HTML counterpart: /{slug}. Throughline links appear here when present.',
  }

  map['5'] = {
    urlTemplate: `${baseUrl}/api/corpus/{slug}/sessions`,
    scope: 'work',
    depth: 'sessions',
    description:
      'JSON export of cataloguing sessions for this work. HTML: transcript on /{slug}#sessions; canonical session pages at /sessions/{id}.',
  }

  return map
}
