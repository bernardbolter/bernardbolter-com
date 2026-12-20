import { buildSourceCredit } from '@/hooks/artworkAch'

function localizedText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (value && typeof value === 'object') {
    const en = (value as Record<string, unknown>).en
    if (typeof en === 'string') return en.trim()
  }
  return ''
}

/** Map source-photos field names onto the ACH sourceCredit assembler. */
export function buildSourcePhotoCredit(doc: Record<string, unknown> | null | undefined): string | null {
  if (!doc) return null
  return buildSourceCredit({
    sourceCreator: doc.creator,
    sourceTitle: localizedText(doc.title) || doc.title,
    approximateDate: doc.approximateDate,
    sourceInstitution: doc.institution,
    sourceLicense: doc.licence,
  })
}
