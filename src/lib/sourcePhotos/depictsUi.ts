export const WIKIDATA_EMPTY_MESSAGE = 'Nothing found on Wikidata'
export const WIKIDATA_ERROR_MESSAGE = "Wikidata didn't answer, try again"

export function depictsAlreadyLinked(
  depicts: Array<{ wikidataId?: string | null }>,
  wikidataId: string,
): boolean {
  return depicts.some((item) => item.wikidataId === wikidataId)
}

export function wikidataSearchMessage(args: {
  ok: boolean
  hitCount: number
}): string | null {
  if (!args.ok) return WIKIDATA_ERROR_MESSAGE
  if (args.hitCount === 0) return WIKIDATA_EMPTY_MESSAGE
  return null
}
