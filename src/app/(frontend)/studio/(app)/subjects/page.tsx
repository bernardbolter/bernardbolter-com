import Link from 'next/link'

import { getStudioPayload } from '@/lib/studio/getStudioPayload'

export default async function StudioSubjectsPage() {
  const { payload, user } = await getStudioPayload()
  const { docs } = await payload.find({
    collection: 'subjects',
    sort: 'label',
    limit: 300,
    depth: 0,
    locale: 'en',
    overrideAccess: false,
    user,
  })

  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>Subjects</h2>
          <p className="studio-muted">Places and events depicted in photographs and paintings.</p>
        </div>
      </header>
      {docs.length === 0 ? (
        <p className="studio-muted">No subjects yet. Link one from a photo page.</p>
      ) : (
        <ul className="studio-plain-list">
          {docs.map((item) => (
            <li key={item.id}>
              <Link href={`/studio/subjects/${item.id}`}>
                {typeof item.label === 'string' ? item.label : item.wikidataId} · {item.wikidataId}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
