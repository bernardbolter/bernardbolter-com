import type { Field } from 'payload'

import { Sessions } from '@/collections/Sessions'
import {
  artworkImportFieldAt,
  getArtworkImportSchemaIndex,
} from '@/lib/artOfficial/artworkImportSchema'
import { isFieldAllowedForAgent, listForbiddenFieldPaths } from '@/lib/artOfficial/fieldAllowlist'
import { BRIEFING_HARD_CHAR_LIMIT } from '@/lib/corpus/constants'
import {
  envelopeImportSchema,
  visionAnalysisImportSchema,
} from '@/lib/studio/archiveImportSchemas'

export const PROTOCOL_BRIEFING_WARN_CHARS = 90_000

export type ProtocolCheckIssue = {
  level: 'stop' | 'warn'
  line: number
  text: string
  reason: string
}

export type ProtocolCheckResult = {
  stops: ProtocolCheckIssue[]
  warns: ProtocolCheckIssue[]
}

const NEVER_ASK_RE =
  /\b(never ask for|don't fill|do not fill|never estimate|never send|never in|don't ask|do not ask|^no )\b/i

const SEND_RE = /\b(send|include|write|fill|paste|stage|set)\b/i

const MAIN_SECTIONS: Array<{ id: string; test: (text: string) => boolean; label: string }> = [
  { id: 'rules', label: 'the rules', test: (text) => /FIVE RULES|## .*RULES/i.test(text) },
  { id: 'steps', label: 'the steps', test: (text) => /THE STEPS|## .*STEPS/i.test(text) },
  { id: 'export', label: 'the export', test: (text) => /THE EXPORT|## .*EXPORT/i.test(text) },
  {
    id: 'last-check',
    label: 'the last check',
    test: (text) => /LAST CHECK/i.test(text),
  },
]

type KnownIndex = {
  paths: Set<string>
  leaves: Set<string>
  selects: Map<string, string[]>
  forbiddenLeaves: Set<string>
}

function selectValues(field: Field): string[] | null {
  if (field.type !== 'select' && field.type !== 'radio') return null
  const options = 'options' in field ? field.options : undefined
  if (!Array.isArray(options)) return []
  return options.map((option) => (typeof option === 'string' ? option : String(option.value)))
}

function walkSessionFields(
  fields: Field[],
  prefix: string,
  paths: Set<string>,
  leaves: Set<string>,
  selects: Map<string, string[]>,
) {
  for (const field of fields) {
    if (!('name' in field) || typeof field.name !== 'string') {
      if ('fields' in field && Array.isArray(field.fields)) {
        walkSessionFields(field.fields, prefix, paths, leaves, selects)
      }
      continue
    }
    const path = prefix ? `${prefix}.${field.name}` : field.name
    paths.add(path)
    leaves.add(field.name)
    const options = selectValues(field)
    if (options) selects.set(path, options)
    if ('fields' in field && Array.isArray(field.fields)) {
      walkSessionFields(field.fields, path, paths, leaves, selects)
    }
  }
}

function zodObjectKeys(schema: unknown): string[] {
  if (!schema || typeof schema !== 'object') return []
  const def = (schema as { _def?: { shape?: () => Record<string, unknown>; innerType?: unknown; schema?: unknown; options?: unknown[]; left?: unknown; right?: unknown } })._def
  if (!def) return []
  if (typeof def.shape === 'function') return Object.keys(def.shape())
  if (def.innerType) return zodObjectKeys(def.innerType)
  if (def.schema) return zodObjectKeys(def.schema)
  if (Array.isArray(def.options)) return def.options.flatMap((option) => zodObjectKeys(option))
  return [...zodObjectKeys(def.left), ...zodObjectKeys(def.right)]
}

let cachedKnown: KnownIndex | null = null

/** Field names and select values from the same schema surfaces as the import. */
export function getProtocolKnownIndex(): KnownIndex {
  if (cachedKnown) return cachedKnown
  const artwork = getArtworkImportSchemaIndex()
  const paths = new Set(artwork.byPath.keys())
  const leaves = new Set(artwork.leafNames.keys())
  const selects = new Map<string, string[]>()
  for (const spec of artwork.byPath.values()) {
    if (spec.selectOptions) selects.set(spec.path, spec.selectOptions)
  }

  walkSessionFields(Sessions.fields ?? [], '', paths, leaves, selects)

  for (const key of zodObjectKeys(visionAnalysisImportSchema)) {
    paths.add(key)
    leaves.add(key)
  }
  for (const key of ['text', 'model', 'date', 'analyses', 'slug', 'items']) {
    leaves.add(key)
    paths.add(key)
  }
  for (const key of zodObjectKeys(envelopeImportSchema)) {
    leaves.add(key)
    paths.add(key)
  }
  for (const key of [
    'sessionId',
    'fields',
    'collection',
    'operation',
    'entry',
    'sourceSessionRef',
    'writes',
    'slug',
    'statement-throughlines',
    'bio-timeline',
    'fieldUpdateTimeline',
    'sessionNotes',
    'mentionedArtworks',
    'firstImpression',
    'secondDescription',
    'proposedAbstracts',
    'targetCollection',
    'reinforcingSessions',
    'reinforcementNote',
    'seriesSlug',
    'currentLocation',
    'category',
    'locationDetail',
  ]) {
    leaves.add(key)
    paths.add(key)
  }

  const forbiddenLeaves = new Set(
    listForbiddenFieldPaths().map((path) => path.slice(path.indexOf('.') + 1)),
  )

  cachedKnown = { paths, leaves, selects, forbiddenLeaves }
  return cachedKnown
}

function isSelectValue(token: string, known: KnownIndex): boolean {
  for (const options of known.selects.values()) {
    if (options.includes(token)) return true
  }
  return false
}

function lineLooksAllowedMention(line: string): boolean {
  return NEVER_ASK_RE.test(line) || /\bno\b/i.test(line)
}

function looksLikeSlugValue(token: string): boolean {
  return token.includes('-') && !token.includes('.')
}

function extractBackticks(line: string): string[] {
  return [...line.matchAll(/`([^`]+)`/g)].map((match) => match[1]!.trim()).filter(Boolean)
}

function looksLikeFieldToken(token: string): boolean {
  if (token.includes('://') || token.startsWith('/') || token.startsWith('POST ')) return false
  if (token.includes('{') || token.includes('[')) return false
  if (token.includes(' ')) return false
  return /^[A-Za-z][A-Za-z0-9_.*-]*(\.[A-Za-z][A-Za-z0-9_.*-]*)*$/.test(token)
}

function fieldKnown(token: string, known: KnownIndex): boolean {
  if (token.endsWith('*')) {
    const prefix = token.slice(0, -1)
    for (const leaf of known.leaves) {
      if (leaf.startsWith(prefix)) return true
    }
    return false
  }
  if (known.paths.has(token) || known.leaves.has(token)) return true
  if (artworkImportFieldAt(token)) return true
  return false
}

function forbiddenToken(token: string, known: KnownIndex): boolean {
  const leaf = token.includes('.') ? token.slice(token.lastIndexOf('.') + 1) : token
  if (!known.forbiddenLeaves.has(leaf) && !known.forbiddenLeaves.has(token)) return false
  return !isFieldAllowedForAgent('artworks', leaf) || !isFieldAllowedForAgent('artworks', token)
}

function mentionedSchemaFields(text: string, known: KnownIndex): Set<string> {
  const mentioned = new Set<string>()
  for (const line of text.split('\n')) {
    for (const token of extractBackticks(line)) {
      if (!looksLikeFieldToken(token)) continue
      if (fieldKnown(token, known)) mentioned.add(token)
    }
  }
  return mentioned
}

function selectIssuesForLine(
  line: string,
  lineNumber: number,
  known: KnownIndex,
): ProtocolCheckIssue[] {
  const issues: ProtocolCheckIssue[] = []
  const pattern = /`([^`]+)`\s*\(([^)]+)\)/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(line))) {
    const field = match[1]!.trim()
    const rawValues = match[2]!
      .split(/,| or /)
      .map((part) => part.trim().replace(/`/g, ''))
      .filter(Boolean)
    if (!looksLikeFieldToken(field) || rawValues.length === 0) continue
    const candidates = [
      known.selects.get(field),
      artworkImportFieldAt(field)?.selectOptions,
      ...[...known.selects.entries()]
        .filter(([path]) => path.endsWith(`.${field}`))
        .map(([, options]) => options),
    ].filter((options): options is string[] => Array.isArray(options) && options.length > 0)
    const options =
      candidates.find((candidate) => rawValues.some((value) => candidate.includes(value))) ??
      candidates[0] ??
      null
    if (!options) continue
    for (const value of rawValues) {
      if (!options.includes(value)) {
        issues.push({
          level: 'stop',
          line: lineNumber,
          text: line,
          reason: `${field} value ${JSON.stringify(value)} is not in its select. Use one of: ${options.join(', ')}`,
        })
      }
    }
  }
  return issues
}

export function checkProtocolDraft(args: {
  text: string
  liveText?: string | null
  briefingChars: number
}): ProtocolCheckResult {
  const stops: ProtocolCheckIssue[] = []
  const warns: ProtocolCheckIssue[] = []
  const text = args.text ?? ''
  const known = getProtocolKnownIndex()

  if (!text.trim()) {
    stops.push({
      level: 'stop',
      line: 1,
      text: '',
      reason: 'The protocol text is empty.',
    })
    return { stops, warns }
  }

  const lines = text.split('\n')
  lines.forEach((line, index) => {
    const lineNumber = index + 1
    const allowedMention = lineLooksAllowedMention(line)
    for (const token of extractBackticks(line)) {
      if (!looksLikeFieldToken(token)) continue
      if (isSelectValue(token, known) || looksLikeSlugValue(token)) continue
      if (!fieldKnown(token, known) && !allowedMention) {
        stops.push({
          level: 'stop',
          line: lineNumber,
          text: line,
          reason: `${token} is not a field in the import schema.`,
        })
      }
      if (forbiddenToken(token, known) && !allowedMention && SEND_RE.test(line)) {
        stops.push({
          level: 'stop',
          line: lineNumber,
          text: line,
          reason: `${token} is blocked and this line tells the agent to send it.`,
        })
      }
    }
    stops.push(...selectIssuesForLine(line, lineNumber, known))
  })

  if (args.briefingChars > BRIEFING_HARD_CHAR_LIMIT) {
    stops.push({
      level: 'stop',
      line: 1,
      text: '',
      reason: `The briefing would be ${args.briefingChars} characters, over ${BRIEFING_HARD_CHAR_LIMIT}.`,
    })
  } else if (args.briefingChars > PROTOCOL_BRIEFING_WARN_CHARS) {
    warns.push({
      level: 'warn',
      line: 1,
      text: '',
      reason: `The briefing would be ${args.briefingChars} characters, over ${PROTOCOL_BRIEFING_WARN_CHARS}.`,
    })
  }

  for (const section of MAIN_SECTIONS) {
    if (!section.test(text)) {
      warns.push({
        level: 'warn',
        line: 1,
        text: '',
        reason: `Missing main section: ${section.label}.`,
      })
    }
  }

  if (args.liveText) {
    const liveFields = mentionedSchemaFields(args.liveText, known)
    const draftFields = mentionedSchemaFields(text, known)
    for (const field of liveFields) {
      if (!draftFields.has(field)) {
        warns.push({
          level: 'warn',
          line: 1,
          text: '',
          reason: `The script no longer mentions ${field}.`,
        })
      }
    }
  }

  return { stops, warns }
}

export function protocolChecksAllowPublish(result: ProtocolCheckResult): boolean {
  return result.stops.length === 0
}
