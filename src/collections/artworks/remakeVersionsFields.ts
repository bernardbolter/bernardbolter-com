import type { Field } from 'payload'

import { privateFieldAccess, publicReadStaffWriteAccess } from '@/access/isArtistOrAdmin'
import { REMAKE_LOCAL_ID_RE } from '@/lib/artwork/remakeVersions'

/**
 * Slim per-remake ownership (not the full artwork ownershipHistory tree).
 * dbName prefixes keep Postgres identifiers under 63 chars.
 */
const remakeOwnershipHistoryFields: Field[] = [
  {
    name: 'eventType',
    type: 'select',
    required: true,
    defaultValue: 'acquisition',
    options: [
      { label: 'Acquisition', value: 'acquisition' },
      { label: 'Transfer', value: 'transfer' },
      { label: 'Consignment', value: 'consignment' },
    ],
  },
  {
    name: 'actor',
    type: 'relationship',
    relationTo: 'people',
  },
  {
    name: 'ownerPrivate',
    type: 'text',
    admin: { description: 'Internal owner name — never public.' },
  },
  {
    name: 'displayName',
    type: 'text',
    defaultValue: 'Private collection',
  },
  {
    name: 'collectorVisible',
    type: 'checkbox',
    defaultValue: false,
  },
  { name: 'dateAcquired', type: 'text' },
  { name: 'dateRelinquished', type: 'text' },
  {
    name: 'place',
    type: 'group',
    fields: [
      { name: 'city', type: 'text' },
      { name: 'country', type: 'text' },
    ],
  },
  {
    name: 'notes',
    type: 'textarea',
    admin: { description: 'Staff-only notes on this event.' },
  },
  {
    name: 'sale',
    type: 'group',
    admin: { description: 'Optional sale on this transfer.' },
    fields: [
      { name: 'saleDate', type: 'date' },
      { name: 'salePrice', type: 'number' },
      {
        name: 'saleCurrency',
        type: 'text',
        defaultValue: 'EUR',
        admin: { description: 'ISO currency code (text — avoids overlong enum names).' },
      },
      { name: 'buyerPrivate', type: 'text' },
      { name: 'channel', type: 'text' },
      { name: 'notes', type: 'textarea' },
    ],
  },
]

/**
 * Remakes of the same work on one artwork record.
 * Current hero image = max localId (vN); synced to primaryImage in beforeChange.
 */
export const remakeVersionsField: Field = {
  name: 'remakeVersions',
  type: 'array',
  dbName: 'rmk_vers',
  labels: { singular: 'Remake version', plural: 'Remake versions' },
  access: publicReadStaffWriteAccess,
  admin: {
    initCollapsed: true,
    description:
      'Same physical work remade over time. Use localId v1, v2, v3… Current image is always the highest vN (writes primaryImage). Different paintings stay separate artworks.',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'localId',
          type: 'text',
          required: true,
          admin: {
            width: '25%',
            description: 'v1, v2, v3… — max vN is current.',
          },
          validate: (value: unknown) => {
            if (typeof value !== 'string' || !REMAKE_LOCAL_ID_RE.test(value.trim())) {
              return 'localId must be v1, v2, v3… (no zero-pad, no v0)'
            }
            return true
          },
        },
        {
          name: 'yearCompleted',
          type: 'number',
          admin: { width: '25%', description: 'Year this remake was finished.' },
        },
        {
          name: 'catalogueNumber',
          type: 'text',
          admin: {
            width: '50%',
            description: 'Prior catalogue number if this remake once had its own record.',
          },
        },
      ],
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      required: true,
      admin: { description: 'Photograph of this remake.' },
    },
    {
      name: 'medium',
      type: 'text',
      admin: { description: 'Override only when this remake’s medium differs from the work.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'widthWhole',
          type: 'number',
          admin: { width: '25%', description: 'Optional; when this remake’s size differs.' },
        },
        {
          name: 'widthFraction',
          type: 'text',
          admin: { width: '25%' },
        },
        {
          name: 'heightWhole',
          type: 'number',
          admin: { width: '25%' },
        },
        {
          name: 'heightFraction',
          type: 'text',
          admin: { width: '25%' },
        },
      ],
    },
    {
      name: 'currentLocation',
      type: 'group',
      access: privateFieldAccess,
      admin: { description: 'Where this remake sits (may differ from other versions).' },
      fields: [
        {
          name: 'category',
          type: 'select',
          options: [
            { label: "Artist's studio", value: 'artists-studio' },
            { label: 'Private collection', value: 'private-collection' },
            { label: 'Institution', value: 'institution' },
            { label: 'On loan', value: 'on-loan' },
            { label: 'Unknown / unlocated', value: 'unknown' },
          ],
        },
        {
          name: 'locationDetail',
          type: 'textarea',
          admin: { description: 'Address or holder detail (private).' },
        },
      ],
    },
    {
      name: 'ownershipHistory',
      type: 'array',
      dbName: 'rmk_own',
      access: privateFieldAccess,
      labels: { singular: 'Ownership event', plural: 'Ownership history' },
      admin: {
        description: 'Provenance chain for this remake only.',
        initCollapsed: true,
      },
      fields: remakeOwnershipHistoryFields,
    },
    {
      name: 'notes',
      type: 'textarea',
      admin: { description: 'Notes specific to this remake.' },
    },
  ],
}
