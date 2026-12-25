import type { CollectionConfig } from 'payload'
import { APIError } from 'payload'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'
import { normalizeProtocolText } from '@/lib/artOfficial/protocol/fillProtocolVersion'

export const PROTOCOL_VERSION_STATUSES = ['draft', 'live', 'old'] as const

export const ProtocolVersions: CollectionConfig = {
  slug: 'protocol-versions',
  labels: { singular: 'Protocol version', plural: 'Protocol versions' },
  admin: {
    useAsTitle: 'version',
    defaultColumns: ['version', 'status', 'publishedAt', 'updatedAt'],
    description:
      'Cataloguing protocol. One live, one draft. Live and old versions cannot be edited.',
  },
  access: {
    read: ({ req: { user } }) => {
      if (user) return true
      return { status: { equals: 'live' } }
    },
    create: ({ req: { user } }) => isArtistOrAdmin(user),
    update: ({ req: { user } }) => isArtistOrAdmin(user),
    delete: ({ req: { user } }) => isArtistOrAdmin(user),
  },
  hooks: {
    beforeValidate: [
      async ({ data, originalDoc, operation, req, context }) => {
        if (context?.protocolPublish) return data
        const nextStatus = (data?.status ?? originalDoc?.status) as string | undefined
        const prevStatus = originalDoc?.status as string | undefined

        if (operation === 'update' && (prevStatus === 'live' || prevStatus === 'old')) {
          throw new APIError('A live or old protocol version cannot be edited.', 400)
        }

        if (nextStatus === 'draft') {
          const existing = await req.payload.find({
            collection: 'protocol-versions',
            where: {
              and: [
                { status: { equals: 'draft' } },
                ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : []),
              ],
            },
            limit: 1,
            depth: 0,
            overrideAccess: true,
            req,
          })
          if (existing.docs.length > 0) {
            throw new APIError('A draft already exists. Finish or publish it first.', 400)
          }
        }

        if (nextStatus === 'live' && !context?.protocolPublish) {
          throw new APIError('Publish from the Protocol tab. A live version is not set by hand.', 400)
        }

        if (nextStatus === 'draft' && typeof data?.text === 'string') {
          data.text = normalizeProtocolText(data.text)
        }

        return data
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        const doc = await req.payload.findByID({
          collection: 'protocol-versions',
          id,
          depth: 0,
          overrideAccess: true,
          req,
        })
        if (doc.status === 'live' || doc.status === 'old') {
          throw new APIError('A live or old protocol version cannot be deleted.', 400)
        }
      },
    ],
  },
  fields: [
    {
      name: 'version',
      type: 'text',
      required: true,
      unique: true,
      admin: { description: 'For example 1.2.0. The text uses {version} wherever this number appears.' },
    },
    {
      name: 'text',
      type: 'textarea',
      required: true,
      admin: {
        description: 'Markdown. Write {version} wherever the version number should appear.',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Live', value: 'live' },
        { label: 'Old', value: 'old' },
      ],
    },
    {
      name: 'changeNote',
      type: 'textarea',
      admin: { description: 'What changed and why, one or two lines.' },
    },
    {
      name: 'publishedAt',
      type: 'date',
      admin: { date: { pickerAppearance: 'dayAndTime' } },
    },
  ],
}
