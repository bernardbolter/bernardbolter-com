import type { GlobalConfig } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'
import { DEFAULT_IS_SENTENCES, unknownBlanks, type IsSentenceKey } from '@/lib/is/sentences'

function sentenceField(name: IsSentenceKey, label: string) {
  return {
    name,
    type: 'text' as const,
    localized: true,
    defaultValue: DEFAULT_IS_SENTENCES[name].en,
    label,
    validate: (value: unknown) => {
      if (typeof value !== 'string' || !value.trim()) return true
      const unknown = unknownBlanks(name, value)
      if (unknown.length === 0) return true
      return `Unknown blank${unknown.length > 1 ? 's' : ''}: ${unknown.map((item) => `{${item}}`).join(', ')}`
    },
  }
}

export const IsSentences: GlobalConfig = {
  slug: 'is-sentences',
  label: 'Is sentences',
  access: {
    read: ({ req: { user } }) => Boolean(user),
    update: ({ req: { user } }) => isArtistOrAdmin(user),
  },
  fields: [
    sentenceField('openingLight', 'Opening when light'),
    sentenceField('openingDark', 'Opening when dark'),
    sentenceField('yearsSince', 'Years since the photograph'),
    sentenceField('yearsSinceExact', 'Years, months and days since the photograph'),
    sentenceField('statusAvailable', 'Available'),
    sentenceField('statusSold', 'Sold'),
    sentenceField('statusSoldAgain', 'Sold, and can be painted again'),
  ],
}
