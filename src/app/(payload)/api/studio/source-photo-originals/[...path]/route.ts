import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'

import { isArtistOrAdmin } from '@/access/isArtistOrAdmin'
import { requireStudio } from '@/lib/studio/requireStudio'
import { getSourcePhotosRoot, resolveAbsolutePathUnderRoot } from '@/lib/sourcePhotos/paths'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function mimeTypeFromPath(relativePath: string): string {
  switch (path.extname(relativePath).toLowerCase()) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg'
    case '.png':
      return 'image/png'
    case '.webp':
      return 'image/webp'
    case '.tif':
    case '.tiff':
      return 'image/tiff'
    case '.gif':
      return 'image/gif'
    default:
      return 'application/octet-stream'
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { ok, user } = await requireStudio(request)
  if (!ok || !isArtistOrAdmin(user)) {
    return new Response('Unauthorized', { status: 401 })
  }

  const { path: segments } = await context.params
  const relativePath = segments.map((segment) => decodeURIComponent(segment)).join('/')
  if (!relativePath || relativePath.includes('..')) {
    return new Response('Not found', { status: 404 })
  }

  try {
    const absolute = resolveAbsolutePathUnderRoot(getSourcePhotosRoot(), relativePath)
    const fileStat = await stat(absolute)
    const nodeStream = createReadStream(absolute)
    return new Response(Readable.toWeb(nodeStream) as ReadableStream, {
      status: 200,
      headers: {
        'Content-Type': mimeTypeFromPath(relativePath),
        'Content-Length': String(fileStat.size),
        'Cache-Control': 'private, no-store',
      },
    })
  } catch {
    return new Response('Not found', { status: 404 })
  }
}
