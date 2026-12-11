import type { Artwork } from '@/payload-types'

import {
  allNumberedClaimed,
  asEditionTiers,
  buildPublicEditionTiers,
  type OwnershipRegistryTier,
} from '@/lib/artwork/ownershipRegistryPublic'

/**
 * schema.org Offer nodes from the same edition registry the HTML renders.
 * No prices — commerce fields stay private; availability is the public signal.
 */
export function buildJsonLdEditionOffers(
  artwork: Artwork,
  baseUrl: string,
): Record<string, unknown>[] | undefined {
  // Match HTML: only untracked (`open`) skips Offer nodes.
  if (artwork.hasEditions === 'open') {
    return undefined
  }

  const publicTiers = buildPublicEditionTiers(artwork)
  if (publicTiers.length === 0) return undefined

  const registryByLabel = new Map(
    asEditionTiers(artwork)
      .filter((tier) => tier.tierLabel?.trim())
      .map((tier) => [tier.tierLabel!.trim(), tier]),
  )

  return publicTiers.map((tier) => {
    const registry: OwnershipRegistryTier | undefined = registryByLabel.get(tier.tierLabel)
    const soldOut = registry ? allNumberedClaimed(registry) : tier.claimedRows.length >= tier.editionSize
    const offer: Record<string, unknown> = {
      '@type': 'Offer',
      name: tier.tierLabel,
      description: tier.headerSummary,
      availability: soldOut
        ? 'https://schema.org/SoldOut'
        : 'https://schema.org/InStock',
      url: `${baseUrl}${tier.claimHref.startsWith('/') ? tier.claimHref : `/${tier.claimHref}`}`,
    }
    if (tier.specLine) offer.category = tier.specLine
    if (tier.editionSize > 0) {
      offer.eligibleQuantity = {
        '@type': 'QuantitativeValue',
        value: tier.editionSize,
        unitText: 'edition size',
      }
    }
    return offer
  })
}
