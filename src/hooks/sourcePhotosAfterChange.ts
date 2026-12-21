import fs from 'node:fs/promises'

import type { CollectionAfterChangeHook } from 'payload'
import sharp from 'sharp'

import { fitsFromDimensions, originalRelationChanged, relationId } from '@/lib/sourcePhotos/fits'
import { getSourcePhotosRoot, resolveAbsolutePathUnderRoot } from '@/lib/sourcePhotos/paths'
import { dHashFromBytes } from '@/lib/sourcePhotos/phash'
import { recomputeSourcePhotoStatus } from '@/lib/sourcePhotos/recomputeStatus'
import {
  generateSourcePhotoWebDerivatives,
  sourcePhotoWebImageUrl,
} from '@/lib/sourcePhotos/webDerivatives'

const WEB_LONG_SIDE = 2000
const WEB_JPEG_QUALITY = 82

function localizedTitle(value: unknown): string {
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (value && typeof value === 'object') {
    const en = (value as Record<string, unknown>).en
    if (typeof en === 'string' && en.trim()) return en.trim()
  }
  return 'Source photograph'
}

export const sourcePhotosAfterChange: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  operation,
  req,
  context,
}) => {
  if (context?.skipSourcePhotoDerivatives) return doc

  if (!context?.skipSourcePhotoStatus) {
    try {
      await recomputeSourcePhotoStatus(req.payload, Number(doc.id), req)
    } catch (error) {
      console.error('[source-photo-status] failed', { id: doc.id, error })
    }
  }

  const originalId = relationId(doc.original)
  if (originalId == null) return doc

  const originalChanged =
    operation === 'create' || originalRelationChanged(previousDoc?.original, doc.original)
  const needsWeb = originalChanged || relationId(doc.webImage) == null
  const needsDims = originalChanged || doc.pixelWidth == null || doc.pixelHeight == null
  const needsPhash = originalChanged || !doc.phash

  if (!needsWeb && !needsDims && !needsPhash) return doc

  const original = await req.payload.findByID({
    collection: 'source-photo-originals',
    id: originalId,
    depth: 0,
    overrideAccess: true,
    req,
  })

  const filename = typeof original.filename === 'string' ? original.filename : null
  if (!filename) return doc

  const absolute = resolveAbsolutePathUnderRoot(getSourcePhotosRoot(), filename)
  const bytes = await fs.readFile(absolute)

  const image = sharp(bytes, { failOn: 'none' }).rotate()
  const metadata = await image.metadata()
  const pixelWidth = metadata.width ?? null
  const pixelHeight = metadata.height ?? null

  const patch: Record<string, unknown> = {}

  if (needsPhash) {
    try {
      patch.phash = await dHashFromBytes(bytes)
    } catch (error) {
      console.error('[source-photo-phash] failed', { id: doc.id, error })
    }
  }

  if (pixelWidth != null && pixelHeight != null) {
    patch.pixelWidth = pixelWidth
    patch.pixelHeight = pixelHeight
    if (originalChanged) {
      const fits = fitsFromDimensions(pixelWidth, pixelHeight)
      patch.fitsA4 = fits.fitsA4
      patch.fitsA3 = fits.fitsA3
    }
  }

  if (needsWeb) {
    const webBuffer = await sharp(bytes, { failOn: 'none' })
      .rotate()
      .resize({
        width: WEB_LONG_SIDE,
        height: WEB_LONG_SIDE,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .toColourspace('srgb')
      .jpeg({ quality: WEB_JPEG_QUALITY })
      .toBuffer()

    const alt = localizedTitle(doc.altText) || localizedTitle(doc.title)
    const media = await req.payload.create({
      collection: 'media',
      data: { alt },
      file: {
        data: webBuffer,
        mimetype: 'image/jpeg',
        name: `source-photo-${doc.id}-web.jpg`,
        size: webBuffer.length,
      },
      overrideAccess: true,
      req,
    })
    patch.webImage = media.id

    const webUrl = sourcePhotoWebImageUrl(media)
    if (webUrl) {
      try {
        await generateSourcePhotoWebDerivatives(Number(doc.id), webUrl, { force: true })
      } catch (error) {
        console.error('[source-photo-derivatives] failed', { id: doc.id, error })
      }
    }
  }

  if (Object.keys(patch).length === 0) return doc

  return req.payload.update({
    collection: 'source-photos',
    id: doc.id,
    data: patch,
    overrideAccess: true,
    req,
    context: { ...context, skipSourcePhotoDerivatives: true },
  })
}
