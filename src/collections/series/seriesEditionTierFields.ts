import type { Field, Validate } from 'payload'

import { privateFieldAccess } from '@/access/isArtistOrAdmin'
import {
  editionTierDimensionFields,
  editionTierPrintTechniqueField,
  editionTierSubstrateField,
} from '@/collections/artworks/editionTierSpecFields'

const editionSizeForEditionTypeValidate: Validate<number | null | undefined> = (
  value,
  { siblingData },
) => {
  const editionType = (siblingData as { editionType?: string } | undefined)?.editionType
  if (editionType === 'open') return true
  if (value == null) return 'Required for limited editions'
  return true
}

/** Embedded edition tier spec on a Series record (shared across artworks in that series). */
export const seriesEditionTiersArrayFields: Field[] = [
  {
    name: 'tierKey',
    type: 'text',
    required: true,
    admin: {
      description:
        'Stable key artworks reference (e.g. monumental, collectors-print, a0). Unique within this series.',
    },
  },
  {
    name: 'tierName',
    type: 'text',
    required: true,
  },
  {
    name: 'tierOrder',
    type: 'number',
    required: true,
    admin: {
      description: '1 = top tier. Display order only.',
    },
  },
  {
    name: 'isOriginalTier',
    type: 'checkbox',
    defaultValue: false,
    admin: {
      description:
        'True only for the tier that IS the artwork itself (DCS/Megacities "Monumental," the 3+1AP tier) — not a reproduction of it.',
    },
  },
  {
    name: 'editionType',
    type: 'select',
    required: true,
    defaultValue: 'limited',
    options: [
      { label: 'Limited', value: 'limited' },
      { label: 'Open', value: 'open' },
    ],
    admin: {
      description:
        'Open editions have no fixed edition size (running number only). Limited require editionSize.',
    },
  },
  {
    name: 'editionSize',
    type: 'number',
    validate: editionSizeForEditionTypeValidate,
    admin: {
      description: 'Numbered copies only — excludes AP count. Leave empty for open editions.',
      condition: (_, siblingData) => siblingData?.editionType !== 'open',
    },
  },
  {
    name: 'apCount',
    type: 'number',
    defaultValue: 0,
  },
  ...editionTierDimensionFields,
  editionTierSubstrateField,
  editionTierPrintTechniqueField,
  {
    name: 'vendureProductId',
    type: 'text',
    access: privateFieldAccess,
    admin: {
      description:
        'The ONE Vendure Product shared by every artwork using this tier. Price is set in Vendure — not duplicated here.',
    },
  },
  {
    name: 'notes',
    type: 'textarea',
  },
]

export const seriesEditionTiersField: Field = {
  name: 'editionTiers',
  type: 'array',
  labels: { singular: 'Edition tier', plural: 'Edition tiers' },
  admin: {
    description:
      'Series-wide tier definitions (size, dimensions, substrate, print technique, shared Vendure Product). Artworks link by tierKey and hold per-copy ownership in their edition tier rows.',
  },
  fields: seriesEditionTiersArrayFields,
}
