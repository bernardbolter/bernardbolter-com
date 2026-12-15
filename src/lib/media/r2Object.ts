import {
  CopyObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3'

import { R2_PUBLIC_CACHE_CONTROL } from '@/lib/media/r2CacheControl'
import { getR2Bucket, getS3Client } from '@/lib/studio/r2'

export function getR2PublicBase(): string {
  const domain = process.env.NEXT_PUBLIC_IMAGE_DOMAIN?.replace(/\/$/, '')
  if (!domain) {
    throw new Error('NEXT_PUBLIC_IMAGE_DOMAIN is not configured')
  }
  return domain
}

/** Strip cache-bust query params from a media URL. */
export function stripMediaUrlVersion(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) return trimmed
  try {
    const parsed = new URL(trimmed)
    parsed.searchParams.delete('v')
    const search = parsed.searchParams.toString()
    return `${parsed.origin}${parsed.pathname}${search ? `?${search}` : ''}`
  } catch {
    return trimmed.split('?')[0] ?? trimmed
  }
}

/** Resolve the R2 object key from a public CDN URL. */
export function objectKeyFromPublicUrl(url: string): string {
  const normalized = stripMediaUrlVersion(url)

  try {
    const pathname = new URL(normalized).pathname.replace(/^\//, '')
    return decodeURIComponent(pathname)
  } catch {
    const base = getR2PublicBase()
    const rawKey = normalized.startsWith(`${base}/`)
      ? normalized.slice(base.length + 1)
      : normalized.replace(/^\//, '')
    return decodeURIComponent(rawKey)
  }
}

export function publicUrlForObjectKey(objectKey: string): string {
  return `${getR2PublicBase()}/${objectKey.replace(/^\//, '')}`
}

export async function r2ObjectExists(objectKey: string): Promise<boolean> {
  try {
    await getS3Client().send(
      new HeadObjectCommand({
        Bucket: getR2Bucket(),
        Key: objectKey,
      }),
    )
    return true
  } catch {
    return false
  }
}

export async function fetchR2ObjectBuffer(objectKey: string): Promise<Buffer> {
  const response = await getS3Client().send(
    new GetObjectCommand({
      Bucket: getR2Bucket(),
      Key: objectKey,
    }),
  )

  const body = response.Body
  if (!body) {
    throw new Error(`Empty R2 object body for key ${objectKey}`)
  }

  if (body instanceof Uint8Array) {
    return Buffer.from(body)
  }

  const chunks: Uint8Array[] = []
  for await (const chunk of body as AsyncIterable<Uint8Array>) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

export async function uploadR2Jpeg(objectKey: string, body: Buffer): Promise<void> {
  await getS3Client().send(
    new PutObjectCommand({
      Bucket: getR2Bucket(),
      Key: objectKey,
      Body: body,
      ContentType: 'image/jpeg',
      CacheControl: R2_PUBLIC_CACHE_CONTROL,
    }),
  )
}

/**
 * Set Cache-Control on an existing object via in-place copy (preserves body).
 * Used after Payload s3Storage uploads (plugin has no CacheControl option) and
 * for the one-off bulk metadata pass.
 */
export function guessContentTypeFromKey(key: string): string {
  const lower = key.toLowerCase()
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.mp4')) return 'video/mp4'
  if (lower.endsWith('.webm')) return 'video/webm'
  if (lower.endsWith('.json')) return 'application/json'
  if (lower.endsWith('.txt')) return 'text/plain'
  return 'application/octet-stream'
}

export type SetR2CacheControlResult = {
  contentType: string
  /** True when Head had no ContentType and the extension guess was used. */
  contentTypeGuessed: boolean
}

export async function setR2ObjectCacheControl(
  objectKey: string,
  cacheControl: string = R2_PUBLIC_CACHE_CONTROL,
): Promise<SetR2CacheControlResult> {
  const bucket = getR2Bucket()
  const key = objectKey.replace(/^\//, '')
  if (!key) throw new Error('setR2ObjectCacheControl requires a non-empty key')

  const head = await getS3Client().send(
    new HeadObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  )

  const contentTypeGuessed = !head.ContentType?.trim()
  const contentType = head.ContentType?.trim() || guessContentTypeFromKey(key)

  // REPLACE drops any system metadata we omit — always re-set Content-Type
  // (from Head, else extension guess) and only pass other fields when present.
  await getS3Client().send(
    new CopyObjectCommand({
      Bucket: bucket,
      CopySource: `/${bucket}/${encodeURIComponent(key).replace(/%2F/g, '/')}`,
      Key: key,
      MetadataDirective: 'REPLACE',
      CacheControl: cacheControl,
      ContentType: contentType,
      ...(head.Metadata && Object.keys(head.Metadata).length > 0
        ? { Metadata: head.Metadata }
        : {}),
      ...(head.ContentDisposition ? { ContentDisposition: head.ContentDisposition } : {}),
      ...(head.ContentEncoding ? { ContentEncoding: head.ContentEncoding } : {}),
      ...(head.ContentLanguage ? { ContentLanguage: head.ContentLanguage } : {}),
    }),
  )

  return { contentType, contentTypeGuessed }
}

/** Server-side copy within the public media bucket. Does not delete the source key. */
export async function copyR2Object(sourceKey: string, destinationKey: string): Promise<void> {
  const bucket = getR2Bucket()
  const from = sourceKey.replace(/^\//, '')
  const to = destinationKey.replace(/^\//, '')
  if (!from || !to) {
    throw new Error('copyR2Object requires non-empty source and destination keys')
  }
  if (from === to) return

  await getS3Client().send(
    new CopyObjectCommand({
      Bucket: bucket,
      CopySource: `/${bucket}/${encodeURIComponent(from).replace(/%2F/g, '/')}`,
      Key: to,
      MetadataDirective: 'COPY',
    }),
  )
}

export async function fetchR2ObjectBufferFromUrl(imageUrl: string): Promise<Buffer> {
  const objectKey = objectKeyFromPublicUrl(imageUrl)
  return fetchR2ObjectBuffer(objectKey)
}
