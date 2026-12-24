/**
 * Replace private owner names in public artwork fields with "private collection".
 * Dry-run by default. Does not print names, prices, or addresses.
 *
 *   npx tsx src/scripts/anonymize-private-owner-artwork-fields.ts
 *   npx tsx src/scripts/anonymize-private-owner-artwork-fields.ts --apply
 */
import { getPayload } from 'payload'

import config from '../payload.config'

const APPLY = process.argv.includes('--apply')
const PUBLIC_LABEL = 'private collection'
const GENERIC_LABELS = new Set([
  '',
  'private collection',
  'private collector',
  'artist',
  "artist's studio",
  'artists studio',
])

const PUBLIC_TEXT_FIELDS = [
  'descriptionShort',
  'descriptionLong',
  'description',
  'intent',
  'intentVsOutcome',
  'makingNote',
  'directInspiration',
  'encounterNote',
  'workContext',
  'processNotes',
  'sourceMaterials',
  'artHistoricalContext',
  'title',
] as const

type LexicalNode = {
  text?: unknown
  children?: unknown
  root?: unknown
  [key: string]: unknown
}

function isGenericLabel(value: string): boolean {
  return GENERIC_LABELS.has(value.trim().toLowerCase())
}

function looksLikePersonalName(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed || isGenericLabel(trimmed)) return false
  if (/^private collection\b/i.test(trimmed)) return false
  return /[A-Za-z]/.test(trimmed)
}

function replaceInValue(value: unknown, names: string[]): { next: unknown; changed: boolean } {
  if (typeof value === 'string') {
    let next = value
    for (const name of names) {
      if (name && next.includes(name)) next = next.split(name).join(PUBLIC_LABEL)
    }
    return { next, changed: next !== value }
  }
  if (Array.isArray(value)) {
    let changed = false
    const next = value.map((entry) => {
      const result = replaceInValue(entry, names)
      if (result.changed) changed = true
      return result.next
    })
    return { next, changed }
  }
  if (value && typeof value === 'object') {
    let changed = false
    const record = value as LexicalNode
    const next: LexicalNode = { ...record }
    for (const [key, child] of Object.entries(record)) {
      const result = replaceInValue(child, names)
      next[key] = result.next
      if (result.changed) changed = true
    }
    return { next, changed }
  }
  return { next: value, changed: false }
}

function valueContainsName(value: unknown, names: string[]): boolean {
  if (typeof value === 'string') return names.some((name) => name && value.includes(name))
  if (Array.isArray(value)) return value.some((entry) => valueContainsName(entry, names))
  if (value && typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).some((child) =>
      valueContainsName(child, names),
    )
  }
  return false
}

function lexicalPlain(value: unknown): string {
  if (typeof value === 'string') return value
  const parts: string[] = []
  const walk = (node: unknown) => {
    if (!node) return
    if (typeof node === 'string') {
      parts.push(node)
      return
    }
    if (Array.isArray(node)) {
      for (const entry of node) walk(entry)
      return
    }
    if (typeof node === 'object') {
      const record = node as LexicalNode
      if (typeof record.text === 'string') parts.push(record.text)
      if (record.children !== undefined) walk(record.children)
      if (record.root !== undefined) walk(record.root)
      if (record.en !== undefined) walk(record.en)
      if (record.de !== undefined) walk(record.de)
    }
  }
  walk(value)
  return parts.join(' ')
}

function buyerNameFromDescription(text: string): string | null {
  const match = text.match(/purchased by ([^.]+?) after/i)
  if (!match) return null
  const phrase = match[1]?.trim() ?? ''
  const nameMatch = phrase.match(/([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)$/)
  return nameMatch?.[1] ?? null
}

function localeEntries(value: unknown): Array<{ locale: string | null; value: unknown }> {
  if (value && typeof value === 'object' && !Array.isArray(value) && ('en' in value || 'de' in value)) {
    const record = value as Record<string, unknown>
    return Object.entries(record).map(([locale, localeValue]) => ({ locale, value: localeValue }))
  }
  return [{ locale: null, value }]
}

async function loadPublished(payload: Awaited<ReturnType<typeof getPayload>>) {
  const docs: Record<string, unknown>[] = []
  let page = 1
  let hasNext = true
  while (hasNext) {
    const result = await payload.find({
      collection: 'artworks',
      where: { status: { equals: 'published' } },
      limit: 50,
      page,
      depth: 0,
      locale: 'all',
      overrideAccess: true,
    })
    docs.push(...(result.docs as unknown as Record<string, unknown>[]))
    hasNext = Boolean(result.hasNextPage)
    page += 1
  }
  return docs
}

function collectPrivateOwnerNames(
  docs: Record<string, unknown>[],
  artistNames: Set<string>,
): string[] {
  const publicNames = new Set<string>()
  const privateCandidates = new Set<string>()

  for (const doc of docs) {
    const ownership = Array.isArray(doc.ownershipHistory) ? doc.ownershipHistory : []
    for (const row of ownership) {
      if (!row || typeof row !== 'object') continue
      const record = row as Record<string, unknown>
      const display = typeof record.displayName === 'string' ? record.displayName.trim() : ''
      if (record.collectorVisible === true && looksLikePersonalName(display)) {
        publicNames.add(display)
      }
      const ownerPrivate = typeof record.ownerPrivate === 'string' ? record.ownerPrivate.trim() : ''
      if (looksLikePersonalName(ownerPrivate)) privateCandidates.add(ownerPrivate)
      const sale =
        record.sale && typeof record.sale === 'object'
          ? (record.sale as Record<string, unknown>)
          : null
      const buyerPrivate = typeof sale?.buyerPrivate === 'string' ? sale.buyerPrivate.trim() : ''
      if (looksLikePersonalName(buyerPrivate)) privateCandidates.add(buyerPrivate)
    }

    for (const field of PUBLIC_TEXT_FIELDS) {
      const extracted = buyerNameFromDescription(lexicalPlain(doc[field]))
      if (extracted && looksLikePersonalName(extracted)) publicNames.add(extracted)
    }
  }

  for (const candidate of privateCandidates) {
    const appearsPublicly = docs.some((doc) =>
      PUBLIC_TEXT_FIELDS.some((field) => valueContainsName(doc[field], [candidate])) ||
      valueContainsName(doc.provenanceConfidenceLayer, [candidate]) ||
      valueContainsName(
        Array.isArray(doc.ownershipHistory)
          ? doc.ownershipHistory.map((row) =>
              row && typeof row === 'object'
                ? (row as Record<string, unknown>).displayName
                : null,
            )
          : null,
        [candidate],
      ),
    )
    if (appearsPublicly) publicNames.add(candidate)
  }

  return [...publicNames]
    .filter((name) => !artistNames.has(name.toLowerCase()))
    .sort((a, b) => b.length - a.length)
}

async function main() {
  const payload = await getPayload({ config })
  const docs = await loadPublished(payload)
  const artists = await payload.find({
    collection: 'artists',
    limit: 5,
    depth: 0,
    overrideAccess: true,
  })
  const artistNames = new Set(
    artists.docs
      .flatMap((artist) => [artist.name, artist.nameLegal])
      .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      .map((value) => value.trim().toLowerCase()),
  )
  const names = collectPrivateOwnerNames(docs, artistNames)
  console.log(`private_owner_name_count ${names.length}`)

  const changes: string[] = []

  for (const doc of docs) {
    const slug = typeof doc.slug === 'string' ? doc.slug : String(doc.id)
    const data: Record<string, unknown> = {}
    const localeWrites: Array<{ locale: 'en' | 'de'; data: Record<string, unknown> }> = []

    for (const field of PUBLIC_TEXT_FIELDS) {
      for (const entry of localeEntries(doc[field])) {
        if (!valueContainsName(entry.value, names)) continue
        const replaced = replaceInValue(entry.value, names)
        if (!replaced.changed) continue
        const label = entry.locale ? `${field}.${entry.locale}` : field
        changes.push(`${slug} ${label}`)
        if (entry.locale === 'en' || entry.locale === 'de') {
          localeWrites.push({ locale: entry.locale, data: { [field]: replaced.next } })
        } else {
          data[field] = replaced.next
        }
      }
    }

    const ownership = Array.isArray(doc.ownershipHistory)
      ? doc.ownershipHistory.map((row) =>
          row && typeof row === 'object' ? { ...(row as Record<string, unknown>) } : row,
        )
      : []
    let ownershipChanged = false
    for (const row of ownership) {
      if (!row || typeof row !== 'object') continue
      const record = row as Record<string, unknown>
      const display = typeof record.displayName === 'string' ? record.displayName.trim() : ''
      if (record.collectorVisible === true && looksLikePersonalName(display)) {
        record.displayName = PUBLIC_LABEL
        ownershipChanged = true
      } else if (typeof record.displayName === 'string' && valueContainsName(record.displayName, names)) {
        const replaced = replaceInValue(record.displayName, names)
        record.displayName = replaced.next
        ownershipChanged = true
      }
    }
    if (ownershipChanged) {
      changes.push(`${slug} ownershipHistory.displayName`)
      data.ownershipHistory = ownership
    }

    const claims = Array.isArray(doc.provenanceConfidenceLayer)
      ? doc.provenanceConfidenceLayer.map((row) =>
          row && typeof row === 'object' ? { ...(row as Record<string, unknown>) } : row,
        )
      : []
    let claimsChanged = false
    claims.forEach((row, index) => {
      if (!row || typeof row !== 'object') return
      const record = row as Record<string, unknown>
      for (const key of ['claim', 'evidenceBasis'] as const) {
        if (!valueContainsName(record[key], names)) continue
        const replaced = replaceInValue(record[key], names)
        if (!replaced.changed) continue
        record[key] = replaced.next
        claimsChanged = true
        changes.push(`${slug} provenanceConfidenceLayer[${index}].${key}`)
      }
    })
    if (claimsChanged) data.provenanceConfidenceLayer = claims

    const registry = Array.isArray(doc.ownershipRegistry)
      ? doc.ownershipRegistry.map((tier) =>
          tier && typeof tier === 'object' ? { ...(tier as Record<string, unknown>) } : tier,
        )
      : []
    let registryChanged = false
    registry.forEach((tier, tierIndex) => {
      if (!tier || typeof tier !== 'object') return
      const tierRecord = tier as Record<string, unknown>
      const copies = Array.isArray(tierRecord.copies)
        ? tierRecord.copies.map((copy) =>
            copy && typeof copy === 'object' ? { ...(copy as Record<string, unknown>) } : copy,
          )
        : []
      copies.forEach((copy, copyIndex) => {
        if (!copy || typeof copy !== 'object') return
        const copyRecord = copy as Record<string, unknown>
        if (copyRecord.collectorVisible !== true) return
        const owner = typeof copyRecord.owner === 'string' ? copyRecord.owner.trim() : ''
        if (looksLikePersonalName(owner) && names.includes(owner)) {
          copyRecord.owner = PUBLIC_LABEL
          registryChanged = true
          changes.push(`${slug} ownershipRegistry[${tierIndex}].copies[${copyIndex}].owner`)
        }
      })
      tierRecord.copies = copies
    })
    if (registryChanged) data.ownershipRegistry = registry

    if (!APPLY) continue
    if (Object.keys(data).length > 0) {
      await payload.update({
        collection: 'artworks',
        id: doc.id as number,
        data,
        overrideAccess: true,
      })
    }
    for (const write of localeWrites) {
      await payload.update({
        collection: 'artworks',
        id: doc.id as number,
        data: write.data,
        locale: write.locale,
        overrideAccess: true,
      })
    }
  }

  for (const change of changes) {
    console.log(`${APPLY ? 'updated' : 'would-update'} ${change}`)
  }
  console.log(`${APPLY ? 'applied' : 'dry-run'} changes=${changes.length}`)
}

main()
  .then(() => {
    process.exit(0)
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
