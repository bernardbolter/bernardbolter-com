import { notFound } from 'next/navigation'

import { PaintingDetail } from '@/components/studio/PaintingDetail'
import { PaintingSourcePhotos } from '@/components/studio/PaintingSourcePhotos'
import { loadArtworkForStudioEdit } from '@/lib/studio/artworkEdit'
import { listArtworkProcessNotes } from '@/lib/studio/artworks'
import { colorfulFactColumnExists } from '@/lib/studio/colorfulFactColumn'
import { getStudioPayload } from '@/lib/studio/getStudioPayload'
import { paintingSourceView } from '@/lib/studio/paintingSources'

type PageProps = {
  params: Promise<{ id: string }>
}

export default async function PaintingDetailPage({ params }: PageProps) {
  const { id } = await params
  const artworkId = Number(id)
  if (!Number.isFinite(artworkId)) notFound()

  const { payload, user } = await getStudioPayload()
  const colorfulFactReady = await colorfulFactColumnExists(payload)
  let artwork
  try {
    artwork = await loadArtworkForStudioEdit(payload, user, artworkId)
  } catch {
    notFound()
  }

  const processNotes = await listArtworkProcessNotes(payload, user, artworkId)

  return (
    <section>
      <PaintingDetail artwork={artwork} processNotes={processNotes} />
      <PaintingSourcePhotos {...paintingSourceView(artwork, colorfulFactReady)} />
    </section>
  )
}
