export type CaptureSuggestion = {
  slug: 'daguerreotype' | 'wet-plate-collodion' | 'dry-plate'
  name: string
}

/** Year-band suggestion only. The studio user confirms it; import does not save it. */
export function suggestCaptureTechnology(year: number | null | undefined): CaptureSuggestion | null {
  if (typeof year !== 'number' || !Number.isFinite(year)) return null
  if (year >= 1839 && year <= 1850) return { slug: 'daguerreotype', name: 'Daguerreotype' }
  if (year >= 1851 && year <= 1870) return { slug: 'wet-plate-collodion', name: 'Wet plate collodion' }
  if (year >= 1871 && year <= 1925) return { slug: 'dry-plate', name: 'Dry plate' }
  return null
}
