import Link from 'next/link'

import { NeighbourhoodBulkImport } from '@/components/studio/NeighbourhoodBulkImport'
import { NeighbourhoodEditor } from '@/components/studio/NeighbourhoodEditor'
import { getStudioPayload } from '@/lib/studio/getStudioPayload'
import { listStudioNeighbourhoods } from '@/lib/studio/neighbourhoods'

export default async function StudioNeighbourhoodsPage() {
  const { payload, user } = await getStudioPayload()
  const { docs } = await listStudioNeighbourhoods(payload, user)

  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>Neighbourhoods</h2>
          <p className="studio-muted">Boundaries used to place source photographs.</p>
        </div>
      </header>
      {docs.length === 0 ? (
        <p className="studio-muted">No neighbourhoods yet.</p>
      ) : (
        <ul className="studio-plain-list">
          {docs.map((item) => (
            <li key={item.id}>
              <Link href={`/studio/neighbourhoods/${item.id}`}>
                {typeof item.name === 'string' ? item.name : item.slug} · {item.city}
                {item.published ? '' : ' · unpublished'}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <NeighbourhoodBulkImport />
      <h3>Add a neighbourhood</h3>
      <NeighbourhoodEditor />
    </section>
  )
}
