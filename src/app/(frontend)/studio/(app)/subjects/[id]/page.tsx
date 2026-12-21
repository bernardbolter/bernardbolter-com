import Link from 'next/link'
import { notFound } from 'next/navigation'

import { getStudioPayload } from '@/lib/studio/getStudioPayload'
import { sourcePhotoLinksFromAch } from '@/lib/sourcePhotos/links'
import { relationId } from '@/lib/sourcePhotos/fits'

type PageProps = { params: Promise<{ id: string }> }

export default async function StudioSubjectPage({ params }: PageProps) {
  const { id } = await params
  const subjectId = Number(id)
  if (!Number.isFinite(subjectId)) notFound()
  const { payload, user } = await getStudioPayload()
  let subject
  try {
    subject = await payload.findByID({
      collection: 'subjects',
      id: subjectId,
      depth: 0,
      locale: 'en',
      overrideAccess: false,
      user,
    })
  } catch {
    notFound()
  }

  const photos = await payload.find({
    collection: 'source-photos',
    where: { depicts: { equals: subjectId } },
    limit: 200,
    depth: 0,
    locale: 'en',
    overrideAccess: false,
    user,
  })

  const photoIds = photos.docs.map((photo) => photo.id)
  const paintings =
    photoIds.length === 0
      ? { docs: [] }
      : await payload.find({
          collection: 'artworks',
          where: { 'ach.sourcePhotoLinks.photo': { in: photoIds } },
          limit: 200,
          depth: 0,
          locale: 'en',
          overrideAccess: false,
          user,
        })

  const linkedPaintings = paintings.docs.filter((artwork) =>
    sourcePhotoLinksFromAch(artwork.ach).some((link) => {
      const photoId = relationId(link.photo)
      return photoId != null && photoIds.includes(photoId)
    }),
  )

  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>{typeof subject.label === 'string' ? subject.label : subject.wikidataId}</h2>
          <p className="studio-muted">
            {subject.wikidataId}
            {subject.lat != null && subject.lng != null ? ` · ${subject.lat}, ${subject.lng}` : ''}
          </p>
        </div>
      </header>
      <h3>Photographs</h3>
      {photos.docs.length === 0 ? (
        <p className="studio-muted">No photographs depict this subject.</p>
      ) : (
        <ul>
          {photos.docs.map((photo) => (
            <li key={photo.id}>
              <Link href={`/studio/photos/${photo.id}`}>
                {typeof photo.title === 'string' ? photo.title : `Photo ${photo.id}`}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <h3>Paintings</h3>
      {linkedPaintings.length === 0 ? (
        <p className="studio-muted">No paintings use a photograph of this subject.</p>
      ) : (
        <ul>
          {linkedPaintings.map((artwork) => (
            <li key={artwork.id}>
              <Link href={`/studio/paintings/${artwork.id}`}>
                {typeof artwork.title === 'string' ? artwork.title : `Painting ${artwork.id}`}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
