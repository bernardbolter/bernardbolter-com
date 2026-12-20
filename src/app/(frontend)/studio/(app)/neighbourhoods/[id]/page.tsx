import { notFound } from 'next/navigation'

import { NeighbourhoodEditor } from '@/components/studio/NeighbourhoodEditor'
import { getStudioPayload } from '@/lib/studio/getStudioPayload'
import { countInsideBoundary, getStudioNeighbourhood } from '@/lib/studio/neighbourhoods'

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
  const counts = await countInsideBoundary(payload, neighbourhood.boundary)

  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>{typeof neighbourhood.name === 'string' ? neighbourhood.name : neighbourhood.slug}</h2>
          <p className="studio-muted">Neighbourhood</p>
        </div>
      </header>
      <NeighbourhoodEditor neighbourhood={neighbourhood} counts={counts} />
    </section>
  )
}
