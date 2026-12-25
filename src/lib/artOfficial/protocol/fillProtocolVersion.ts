/** Fill `{version}` in stored protocol markdown. */
export function fillProtocolVersion(template: string, version: string): string {
  return template.split('{version}').join(version)
}

/** Trim blank lines at the end and keep exactly one newline. */
export function normalizeProtocolText(text: string): string {
  return `${text.replace(/(?:[ \t]*\r?\n)+$/u, '')}\n`
}

/** Same text, ignoring only blank lines at the very end. */
export function protocolTextsMatch(left: string, right: string): boolean {
  return normalizeProtocolText(left) === normalizeProtocolText(right)
}

export function protocolTitle(version: string): string {
  return `Art/Official: Artwork Cataloguing Session Protocol (v${version})`
}

export function parseVersionFromProtocolText(text: string): string | null {
  const match = text.match(/\(v([0-9]+\.[0-9]+\.[0-9]+)\)/)
  return match?.[1] ?? null
}

export function templateFromFilledProtocol(filled: string, version: string): string {
  return filled.split(version).join('{version}')
}

const VERSION_RE = /^(\d+)\.(\d+)\.(\d+)$/

export function parseSemver(version: string): { major: number; minor: number; patch: number } | null {
  const match = version.trim().match(VERSION_RE)
  if (!match) return null
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) }
}

export function suggestNextProtocolVersions(current: string): { patch: string; minor: string } {
  const parsed = parseSemver(current) ?? { major: 1, minor: 2, patch: 0 }
  return {
    patch: `${parsed.major}.${parsed.minor}.${parsed.patch + 1}`,
    minor: `${parsed.major}.${parsed.minor + 1}.0`,
  }
}

export function extractSessionProtocolVersion(sessionNotes: unknown): string | null {
  if (typeof sessionNotes !== 'string') return null
  const match = sessionNotes.match(/protocol\s+([0-9]+\.[0-9]+\.[0-9]+)/i)
  return match?.[1] ?? null
}
