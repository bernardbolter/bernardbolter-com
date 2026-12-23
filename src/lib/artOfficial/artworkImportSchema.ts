import type { Field } from 'payload'

import { Artworks } from '@/collections/Artworks'

export type ArtworkImportFieldKind =
  | 'text'
  | 'textarea'
  | 'email'
  | 'code'
  | 'number'
  | 'checkbox'
  | 'date'
  | 'select'
  | 'radio'
  | 'relationship'
  | 'upload'
  | 'richText'
  | 'json'
  | 'point'
  | 'group'
  | 'array'
  | 'blocks'
  | 'other'

export type ArtworkImportFieldSpec = {
  path: string
  name: string
  kind: ArtworkImportFieldKind
  required: boolean
  localized: boolean
  hasMany: boolean
  selectOptions: string[] | null
  children: Map<string, ArtworkImportFieldSpec> | null
}

export type ArtworkImportSchemaIndex = {
  roots: Map<string, ArtworkImportFieldSpec>
  byPath: Map<string, ArtworkImportFieldSpec>
  leafNames: Map<string, string[]>
}

const KIND_BY_TYPE: Record<string, ArtworkImportFieldKind> = {
  text: 'text',
  textarea: 'textarea',
  email: 'email',
  code: 'code',
  number: 'number',
  checkbox: 'checkbox',
  date: 'date',
  select: 'select',
  radio: 'radio',
  relationship: 'relationship',
  upload: 'upload',
  richText: 'richText',
  json: 'json',
  point: 'point',
  group: 'group',
  array: 'array',
  blocks: 'blocks',
}

function selectValues(field: Field): string[] | null {
  if (field.type !== 'select' && field.type !== 'radio') return null
  const options = 'options' in field ? field.options : undefined
  if (!Array.isArray(options)) return []
  return options.map((option) =>
    typeof option === 'string' ? option : String(option.value),
  )
}

function addLeafName(index: ArtworkImportSchemaIndex, name: string, path: string) {
  const existing = index.leafNames.get(name) ?? []
  if (!existing.includes(path)) existing.push(path)
  index.leafNames.set(name, existing)
}

function walkFields(
  fields: Field[],
  prefix: string,
  index: ArtworkImportSchemaIndex,
  into: Map<string, ArtworkImportFieldSpec>,
) {
  for (const field of fields) {
    if (field.type === 'tabs') {
      for (const tab of field.tabs) {
        const named = 'name' in tab && typeof tab.name === 'string' && tab.name
        if (named) {
          const path = prefix ? `${prefix}.${tab.name}` : tab.name
          const spec: ArtworkImportFieldSpec = {
            path,
            name: tab.name,
            kind: 'group',
            required: false,
            localized: Boolean(tab.localized),
            hasMany: false,
            selectOptions: null,
            children: new Map(),
          }
          into.set(tab.name, spec)
          index.byPath.set(path, spec)
          addLeafName(index, tab.name, path)
          walkFields(tab.fields, path, index, spec.children!)
        } else {
          walkFields(tab.fields, prefix, index, into)
        }
      }
      continue
    }

    if (field.type === 'row' || field.type === 'collapsible') {
      walkFields(field.fields, prefix, index, into)
      continue
    }

    if (field.type === 'group' && !('name' in field && field.name)) {
      walkFields(field.fields, prefix, index, into)
      continue
    }

    if (!('name' in field) || !field.name) continue
    if (field.type === 'ui' || field.type === 'join') continue

    const path = prefix ? `${prefix}.${field.name}` : field.name
    const kind = KIND_BY_TYPE[field.type] ?? 'other'
    const children =
      field.type === 'group' || field.type === 'array' || field.type === 'blocks'
        ? new Map<string, ArtworkImportFieldSpec>()
        : null

    const spec: ArtworkImportFieldSpec = {
      path,
      name: field.name,
      kind,
      required: Boolean('required' in field && field.required),
      localized: Boolean('localized' in field && field.localized),
      hasMany: Boolean('hasMany' in field && field.hasMany),
      selectOptions: selectValues(field),
      children,
    }

    into.set(field.name, spec)
    index.byPath.set(path, spec)
    addLeafName(index, field.name, path)

    if (children && 'fields' in field && Array.isArray(field.fields)) {
      walkFields(field.fields, path, index, children)
    }
  }
}

let cached: ArtworkImportSchemaIndex | null = null

/** Live Artworks collection config — not a hand-written field list. */
export function getArtworkImportSchemaIndex(): ArtworkImportSchemaIndex {
  if (cached) return cached
  const index: ArtworkImportSchemaIndex = {
    roots: new Map(),
    byPath: new Map(),
    leafNames: new Map(),
  }
  walkFields(Artworks.fields ?? [], '', index, index.roots)
  cached = index
  return index
}

export function artworkImportFieldAt(
  path: string,
): ArtworkImportFieldSpec | undefined {
  return getArtworkImportSchemaIndex().byPath.get(path)
}

export function suggestArtworkImportPath(unknown: string): string | null {
  const index = getArtworkImportSchemaIndex()
  const trimmed = unknown.trim()
  if (!trimmed) return null

  const leaf = trimmed.includes('.') ? trimmed.slice(trimmed.lastIndexOf('.') + 1) : trimmed
  const matches = index.leafNames.get(leaf) ?? []
  if (matches.length === 1) return matches[0]!
  if (matches.length > 1) {
    const nested = matches.filter((path) => path.endsWith(`.${leaf}`) || path === leaf)
    if (nested.length === 1) return nested[0]!
    const ach = nested.find((path) => path.startsWith('ach.'))
    if (ach) return ach
    return nested[0] ?? matches[0] ?? null
  }

  const lower = leaf.toLowerCase()
  for (const [name, paths] of index.leafNames) {
    if (name.toLowerCase() === lower && paths.length > 0) return paths[0]!
  }
  return null
}

export function listArtworkImportSelect(
  path: string,
): { path: string; options: string[] } | null {
  const spec = artworkImportFieldAt(path)
  if (!spec?.selectOptions) return null
  return { path, options: spec.selectOptions }
}
