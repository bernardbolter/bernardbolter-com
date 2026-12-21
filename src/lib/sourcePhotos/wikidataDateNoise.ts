/**
 * Remove Commons QuickStatements remnants and Wikidata ids so year parsers
 * cannot read P1480, P585, Q5727902, or leftover "QS:" text as dates.
 */
export function stripWikidataDateNoise(input: string): string {
  return input
    .replace(/\bdate\s+QS:\S*/gi, ' ')
    .replace(/\bQS:\S*/gi, ' ')
    .replace(/\b[PQ]\d+\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
