import type { Artist } from '@/payload-types'

function trimUri(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed || null
}

/** schema.org Person for `creator` / layout identity — identifiers + sameAs. */
export function artistAsSchemaPerson(artist: Artist | null | undefined): Record<string, unknown> {
  if (!artist?.name) {
    return { '@type': 'Person', name: 'Artist' }
  }

  const identifiers: Record<string, unknown>[] = []
  const sameAs: string[] = []

  const ulanUri = trimUri(artist.ulanUri)
  if (ulanUri) {
    identifiers.push({
      '@type': 'PropertyValue',
      propertyID: 'ULAN',
      value: ulanUri,
    })
    sameAs.push(ulanUri)
  }

  const wikidataUri = trimUri(artist.wikidataUri)
  if (wikidataUri) {
    identifiers.push({
      '@type': 'PropertyValue',
      propertyID: 'Wikidata',
      value: wikidataUri,
    })
    sameAs.push(wikidataUri)
  }

  const instagramRaw = trimUri(artist.socialChannels?.instagram)
  if (instagramRaw) {
    if (/^https?:\/\//i.test(instagramRaw)) {
      sameAs.push(instagramRaw)
    } else {
      const handle = instagramRaw.replace(/^@/, '')
      sameAs.push(`https://www.instagram.com/${handle}/`)
    }
  }

  const legal =
    typeof artist.nameLegal === 'string' && artist.nameLegal.trim()
      ? artist.nameLegal.trim()
      : null

  return {
    '@type': 'Person',
    name: artist.name,
    ...(legal && legal !== artist.name ? { alternateName: legal } : {}),
    ...(identifiers.length ? { identifier: identifiers } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  }
}
