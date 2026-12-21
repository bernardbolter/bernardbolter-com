import Link from 'next/link'

import { getStudioPayload } from '@/lib/studio/getStudioPayload'

export default async function StudioPhotoCollectionsPage() {
  const { payload, user } = await getStudioPayload()
  const { docs } = await payload.find({
    collection: 'photo-collections',
    sort: 'title',
    limit: 200,
    depth: 0,
    locale: 'en',
    overrideAccess: false,
    user,
  })

  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>Photo collections</h2>
          <p className="studio-muted">Ordered sets of source photographs.</p>
        </div>
      </header>
      {docs.length === 0 ? (
        <p className="studio-muted">No collections yet.</p>
      ) : (
        <ul className="studio-plain-list">
          {docs.map((item) => (
            <li key={item.id}>
              <Link href={`/studio/photo-collections/${item.id}`}>
                {typeof item.title === 'string' ? item.title : item.slug}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
