import { plainToLexical } from '@/lib/artOfficial/plainToLexical'

export function lexicalToPlain(value: unknown): string {
  if (!value || typeof value !== 'object') return ''
  const root = (value as { root?: { children?: unknown[] } }).root
  if (!root || !Array.isArray(root.children)) return ''

  const paragraphs: string[] = []
  for (const child of root.children) {
    if (!child || typeof child !== 'object') continue
    const node = child as { children?: Array<{ text?: unknown }> }
    if (!Array.isArray(node.children)) continue
    const text = node.children
      .map((piece) => (typeof piece?.text === 'string' ? piece.text : ''))
      .join('')
      .trim()
    if (text) paragraphs.push(text)
  }
  return paragraphs.join('\n\n')
}

export function plainToStoryNotes(text: string) {
  return plainToLexical(text)
}
