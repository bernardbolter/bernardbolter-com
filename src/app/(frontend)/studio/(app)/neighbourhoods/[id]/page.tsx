import { notFound } from 'next/navigation'

import { NeighbourhoodEditor } from '@/components/studio/NeighbourhoodEditor'
import { getStudioPayload } from '@/lib/studio/getStudioPayload'
import {
  getStudioNeighbourhood,
  listStudioCities,
  neighbourhoodStudioDetail,
  serializeCityOption,
} from '@/lib/studio/neighbourhoods'
import { relationId } from '@/lib/sourcePhotos/fits'

type PageProps = {
  params: Promise<{ id: string }>
}

export default async function StudioNeighbourhoodPage({ params }: PageProps) {
  const { id } = await params
  const neighbourhoodId = Number(id)
  if (!Number.isFinite(neighbourhoodId)) notFound()

  const { payload, user } = await getStudioPayload()
  let neighbourhood
  try {
    neighbourhood = await getStudioNeighbourhood(payload, user, neighbourhoodId)
  } catch {
    notFound()
  }
  const [detail, cities] = await Promise.all([
    neighbourhoodStudioDetail(payload, neighbourhoodId),
    listStudioCities(payload, user),
  ])

  const neighbours = Array.isArray(neighbourhood.neighbours)
    ? neighbourhood.neighbours
        .map((item) => {
          if (typeof item === 'number') return { id: item, name: `Neighbourhood ${item}` }
          if (item && typeof item === 'object') {
            return {
              id: item.id,
              name: typeof item.name === 'string' ? item.name : item.slug,
            }
          }
          return null
        })
        .filter((item): item is { id: number; name: string } => item != null)
    : []

  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>{typeof neighbourhood.name === 'string' ? neighbourhood.name : neighbourhood.slug}</h2>
          <p className="studio-muted">{neighbourhood.level ?? 'Neighbourhood'}</p>
        </div>
      </header>
      <NeighbourhoodEditor
        neighbourhood={{
          ...neighbourhood,
          city: relationId(neighbourhood.city),
        }}
        cities={cities.docs.map((doc) => serializeCityOption(doc))}
        counts={detail.counts}
        photos={detail.photos.map((photo) => ({
          id: photo.id,
          title: typeof photo.title === 'string' ? photo.title : null,
          status: photo.status,
          objectLat: photo.objectLat,
          objectLng: photo.objectLng,
        }))}
        photosByStatus={Object.fromEntries(
          Object.entries(detail.photosByStatus).map(([status, items]) => [
            status,
            items.map((photo) => ({
              id: photo.id,
              title: typeof photo.title === 'string' ? photo.title : null,
            })),
          ]),
        )}
        paintings={detail.paintings.map((painting) => ({
          id: painting.id,
          title: typeof painting.title === 'string' ? painting.title : null,
        }))}
        neighbours={neighbours}
      />
    </section>
  )
}
