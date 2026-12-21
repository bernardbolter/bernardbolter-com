import { notFound } from 'next/navigation'

import { PhotoCollectionEditor } from '@/components/studio/PhotoCollectionEditor'
import { getStudioPayload } from '@/lib/studio/getStudioPayload'
import type { SourcePhoto } from '@/payload-types'

type PageProps = { params: Promise<{ id: string }> }

export default async function StudioPhotoCollectionPage({ params }: PageProps) {
  const { id } = await params
  const collectionId = Number(id)
  if (!Number.isFinite(collectionId)) notFound()
  const { payload, user } = await getStudioPayload()
  let collection
  try {
    collection = await payload.findByID({
      collection: 'photo-collections',
      id: collectionId,
      depth: 1,
      locale: 'en',
      overrideAccess: false,
      user,
    })
  } catch {
    notFound()
  }
  const catalog = await payload.find({
    collection: 'source-photos',
    limit: 300,
    depth: 0,
    locale: 'en',
    overrideAccess: false,
    user,
  })

  const photos = Array.isArray(collection.photos)
    ? collection.photos
        .map((item) => {
          if (typeof item === 'number') return { id: item, title: `Photo ${item}` }
          const photo = item as SourcePhoto
          return {
            id: photo.id,
            title: typeof photo.title === 'string' ? photo.title : `Photo ${photo.id}`,
          }
        })
    : []

  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>{typeof collection.title === 'string' ? collection.title : collection.slug}</h2>
          <p className="studio-muted">Photo collection</p>
        </div>
      </header>
      <PhotoCollectionEditor
        collectionId={collection.id}
        photos={photos}
        catalog={catalog.docs.map((photo) => ({
          id: photo.id,
          title: typeof photo.title === 'string' ? photo.title : `Photo ${photo.id}`,
        }))}
      />
    </section>
  )
}
