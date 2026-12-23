import {
  artworkImportFieldAt,
  getArtworkImportSchemaIndex,
  suggestArtworkImportPath,
  type ArtworkImportFieldSpec,
} from './artworkImportSchema'

export type ArtworkImportFieldIssue = {
  path: string
  reason: string
}

export type ArtworkImportFieldsCheck = {
  ok: boolean
  issues: ArtworkImportFieldIssue[]
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function unknownFieldMessage(
  name: string,
  parentPath: string | null,
  rowSiblingSuggestion?: string | null,
): string {
  const suggestion = rowSiblingSuggestion || suggestArtworkImportPath(name)
  const where = parentPath ? ` on ${parentPath}` : ''
  const display = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1) : name
  const label = parentPath ? display : name
  if (suggestion && suggestion !== label && suggestion !== name) {
    return `${label} is not a field${where}. Did you mean ${suggestion}?`
  }
  return `${label} is not a field${where}.`
}

function suggestRowKey(unknown: string, spec: ArtworkImportFieldSpec): string | null {
  const children = spec.children
  if (!children) return suggestArtworkImportPath(unknown)
  if (children.has('wikiLink') && /wiki/i.test(unknown)) return 'wikiLink'
  const lower = unknown.toLowerCase()
  for (const child of children.values()) {
    if (child.name.toLowerCase() === lower) return child.name
  }
  return suggestArtworkImportPath(unknown)
}

function typeReason(path: string, expected: string): string {
  return `${path} must be ${expected}`
}

function checkSelect(spec: ArtworkImportFieldSpec, value: unknown, path: string): ArtworkImportFieldIssue[] {
  if (!spec.selectOptions) return []
  const allowed = spec.selectOptions
  const values = spec.hasMany ? (Array.isArray(value) ? value : [value]) : [value]
  const issues: ArtworkImportFieldIssue[] = []
  for (const item of values) {
    if (item == null || item === '') continue
    if (typeof item !== 'string' || !allowed.includes(item)) {
      issues.push({
        path,
        reason: `${path} value ${JSON.stringify(item)} is not allowed. Use one of: ${allowed.join(', ')}`,
      })
    }
  }
  return issues
}

function checkLeafValue(
  spec: ArtworkImportFieldSpec,
  value: unknown,
  path: string,
): ArtworkImportFieldIssue[] {
  if (value === undefined) return []
  if (value === null) return []

  if (spec.localized && isPlainObject(value) && ('en' in value || 'de' in value)) {
    return [
      {
        path,
        reason: `${path} is localized. Send a string for the default locale (en). German needs a second write with locale "de", or locale "all" with { en, de }.`,
      },
    ]
  }

  switch (spec.kind) {
    case 'text':
    case 'textarea':
    case 'email':
    case 'code':
    case 'date':
      if (typeof value !== 'string') {
        return [{ path, reason: typeReason(path, 'a string') }]
      }
      return []
    case 'number':
      if (typeof value !== 'number' && !(typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)))) {
        return [{ path, reason: typeReason(path, 'a number') }]
      }
      return []
    case 'checkbox':
      if (typeof value !== 'boolean') {
        return [{ path, reason: typeReason(path, 'true or false') }]
      }
      return []
    case 'select':
    case 'radio':
      return checkSelect(spec, value, path)
    case 'relationship':
    case 'upload':
      return []
    case 'richText':
      if (typeof value === 'string' || isPlainObject(value)) return []
      return [{ path, reason: typeReason(path, 'plain text or rich text') }]
    case 'json':
    case 'point':
    case 'other':
      return []
    default:
      return []
  }
}

function checkArrayRows(
  spec: ArtworkImportFieldSpec,
  value: unknown,
  path: string,
): ArtworkImportFieldIssue[] {
  if (!Array.isArray(value)) {
    return [{ path, reason: typeReason(path, 'an array') }]
  }
  const issues: ArtworkImportFieldIssue[] = []
  const children = spec.children ?? new Map()

  value.forEach((row, index) => {
    const rowPath = `${path}[${index}]`
    if (!isPlainObject(row)) {
      issues.push({ path: rowPath, reason: `${rowPath} must be an object` })
      return
    }
    for (const key of Object.keys(row)) {
      if (key === 'id') continue
      if (!children.has(key)) {
        issues.push({
          path: `${rowPath}.${key}`,
          reason: unknownFieldMessage(key, path, suggestRowKey(key, spec)),
        })
      }
    }
    for (const child of children.values()) {
      if (child.required && (row[child.name] === undefined || row[child.name] === null || row[child.name] === '')) {
        issues.push({
          path: `${rowPath}.${child.name}`,
          reason: `${child.path} is required on each ${path} row`,
        })
      }
      if (row[child.name] !== undefined) {
        issues.push(...checkValue(child, row[child.name], `${path}.${child.name}`))
      }
    }
  })

  return issues
}

function checkGroupValue(
  spec: ArtworkImportFieldSpec,
  value: unknown,
  path: string,
): ArtworkImportFieldIssue[] {
  if (!isPlainObject(value)) {
    return [{ path, reason: typeReason(path, 'an object') }]
  }
  const issues: ArtworkImportFieldIssue[] = []
  const children = spec.children ?? new Map()
  for (const [key, childValue] of Object.entries(value)) {
    const child = children.get(key)
    if (!child) {
      issues.push({
        path: `${path}.${key}`,
        reason: unknownFieldMessage(key, path),
      })
      continue
    }
    issues.push(...checkValue(child, childValue, child.path))
  }
  return issues
}

function checkValue(
  spec: ArtworkImportFieldSpec,
  value: unknown,
  path: string,
): ArtworkImportFieldIssue[] {
  if (spec.kind === 'group') return checkGroupValue(spec, value, path)
  if (spec.kind === 'array' || spec.kind === 'blocks') return checkArrayRows(spec, value, path)
  return checkLeafValue(spec, value, path)
}

function resolveDotted(
  key: string,
): { spec: ArtworkImportFieldSpec; parentPath: string | null } | { missing: string; parentPath: string | null } {
  const index = getArtworkImportSchemaIndex()
  if (!key.includes('.')) {
    const spec = index.roots.get(key)
    if (spec) return { spec, parentPath: null }
    return { missing: key, parentPath: null }
  }

  const segments = key.split('.').filter(Boolean)
  let currentMap = index.roots
  let parentPath: string | null = null
  let spec: ArtworkImportFieldSpec | undefined

  for (let i = 0; i < segments.length; i += 1) {
    const segment = segments[i]!
    spec = currentMap.get(segment)
    if (!spec) {
      return { missing: segment, parentPath }
    }
    parentPath = spec.path
    if (i < segments.length - 1) {
      if (!spec.children) {
        return { missing: segments[i + 1]!, parentPath }
      }
      currentMap = spec.children
    }
  }

  return spec ? { spec, parentPath: spec.path } : { missing: key, parentPath: null }
}

/**
 * Check every artwork import key against the live Artworks collection config.
 * Unknown names, bad row keys, wrong select values, and basic type errors fail.
 */
export function validateArtworkImportFields(
  fields: Record<string, unknown>,
): ArtworkImportFieldsCheck {
  const issues: ArtworkImportFieldIssue[] = []

  for (const [key, value] of Object.entries(fields)) {
    if (key === 'reasoningStatus') continue
    const resolved = resolveDotted(key)
    if ('missing' in resolved) {
      issues.push({
        path: key,
        reason: unknownFieldMessage(key, resolved.parentPath),
      })
      continue
    }
    issues.push(...checkValue(resolved.spec, value, key.includes('.') ? key : resolved.spec.path))
  }

  return { ok: issues.length === 0, issues }
}

export function artworkImportFieldsError(fields: Record<string, unknown>): string | null {
  const check = validateArtworkImportFields(fields)
  if (check.ok) return null
  return check.issues.map((issue) => issue.reason).join(' ')
}

export function artworkFieldExists(path: string): boolean {
  return Boolean(artworkImportFieldAt(path) || getArtworkImportSchemaIndex().roots.has(path))
}
