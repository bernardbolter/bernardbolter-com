import { notFound } from 'next/navigation'

import { PhotoEditor } from '@/components/studio/PhotoEditor'
import { PhotoRecordV2Panel } from '@/components/studio/PhotoRecordV2Panel'
import { getStudioPayload } from '@/lib/studio/getStudioPayload'
import { listStudioNeighbourhoods } from '@/lib/studio/neighbourhoods'
import {
  findNearDuplicatePhotos,
  getStudioSourcePhoto,
  listStudioCaptureTechnologies,
  originalDownloadPath,
  serializePhoto,
} from '@/lib/studio/sourcePhotos'

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ reason?: string }>
}

export default async function StudioPhotoPage({ params, searchParams }: PageProps) {
  const { id } = await params
  const photoId = Number(id)
  if (!Number.isFinite(photoId)) notFound()

  const { payload, user } = await getStudioPayload()
  let photo
  try {
    photo = await getStudioSourcePhoto(payload, user, photoId)
  } catch {
    notFound()
  }

  const [downloadPath, neighbourhoods, captureTechnologies, query, duplicates] = await Promise.all([
    originalDownloadPath(payload, photo.original),
    listStudioNeighbourhoods(payload, user),
    listStudioCaptureTechnologies(payload, user),
    searchParams,
    findNearDuplicatePhotos(payload, photo),
  ])

  const embedKey = process.env.GOOGLE_MAPS_EMBED_KEY?.trim() || null
  const serialized = serializePhoto(photo)

  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>{typeof photo.title === 'string' ? photo.title : `Photo ${photo.id}`}</h2>
          <p className="studio-muted">Source photograph</p>
        </div>
      </header>
      <PhotoEditor
        photo={serialized}
        downloadPath={downloadPath}
        embedKey={embedKey}
        useReason={query.reason ?? (typeof photo.notes === 'string' && photo.notes.includes('Use is set') ? photo.notes : null)}
        neighbourhoods={neighbourhoods.docs.map((item) => ({
          id: item.id,
          name: typeof item.name === 'string' ? item.name : `Neighbourhood ${item.id}`,
          slug: typeof item.slug === 'string' ? item.slug : undefined,
          boundary: item.boundary,
        }))}
        captureTechnologies={captureTechnologies.docs.map((item) => ({
          id: item.id,
          slug: item.slug,
          name: typeof item.name === 'string' ? item.name : `Technology ${item.id}`,
        }))}
      />
      <PhotoRecordV2Panel
        photoId={photo.id}
        webImageUrl={serialized.webImageUrl}
        sourceType={photo.sourceType}
        clientPermission={photo.clientPermission}
        clientPermissionNote={photo.clientPermissionNote}
        copies={photo.copies}
        dateFrom={photo.dateFrom}
        dateTo={photo.dateTo}
        datePrecision={photo.datePrecision}
        depicts={photo.depicts as never}
        skyRoom={photo.skyRoom}
        conditionNotes={photo.conditionNotes}
        crops={photo.crops as never}
        hold={photo.hold}
        usedIn={photo.usedIn as never}
        status={photo.status}
        statusReason={typeof photo.statusReason === 'string' ? photo.statusReason : null}
        duplicates={duplicates}
      />
    </section>
  )
}
