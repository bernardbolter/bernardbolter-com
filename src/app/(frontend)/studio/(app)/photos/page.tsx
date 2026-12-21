import Link from 'next/link'

import { StudioButton } from '@/components/studio/StudioButton'

import {
  SOURCE_PHOTO_SKY_ROOM_OPTIONS,
  SOURCE_PHOTO_SOURCE_TYPE_OPTIONS,
  SOURCE_PHOTO_STATUS_OPTIONS,
  SOURCE_PHOTO_USE_OPTIONS,
} from '@/fields/sourcePhotoShared'
import { getStudioPayload } from '@/lib/studio/getStudioPayload'
import { listStudioCities, listStudioNeighbourhoods, serializeCityOption } from '@/lib/studio/neighbourhoods'
import { listStudioSourcePhotos, webImageUrl } from '@/lib/studio/sourcePhotos'

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function StudioPhotosPage({ searchParams }: PageProps) {
  const params = await searchParams
  const { payload, user } = await getStudioPayload()
  const filters = {
    city: first(params.city),
    neighbourhood: first(params.neighbourhood),
    use: first(params.use),
    status: first(params.status),
    sourceType: first(params.sourceType),
    skyRoom: first(params.skyRoom),
    subject: first(params.subject),
    fitsA4: first(params.fitsA4),
    fitsA3: first(params.fitsA3),
    sharpEnough: first(params.sharpEnough),
    published: first(params.published),
    q: first(params.q),
  }
  const [{ docs }, neighbourhoods, cities, subjects] = await Promise.all([
    listStudioSourcePhotos(payload, user, filters),
    listStudioNeighbourhoods(payload, user),
    listStudioCities(payload, user),
    payload.find({
      collection: 'subjects',
      sort: 'label',
      limit: 300,
      depth: 0,
      locale: 'en',
      overrideAccess: false,
      user,
    }),
  ])

  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>Source photos</h2>
          <p className="studio-muted">Central source-photo archive.</p>
        </div>
        <div className="studio-page-header__actions">
          <Link href="/studio/neighbourhoods" className="studio-page-header__action">
            Neighbourhoods
          </Link>
          <Link href="/studio/photo-collections" className="studio-page-header__action">
            Collections
          </Link>
          <Link href="/studio/photos/new" className="studio-page-header__action">
            Add a photo
          </Link>
          <form action="/api/studio/photos/recompute-status" method="post">
            <StudioButton type="submit" variant="secondary">
              Recompute all statuses
            </StudioButton>
          </form>
        </div>
      </header>

      <form className="studio-photo-filters" method="get">
        <input name="q" defaultValue={filters.q ?? ''} placeholder="Search title or creator" />
        <select name="city" defaultValue={filters.city ?? ''}>
          <option value="">City</option>
          {cities.docs.map((doc) => {
            const city = serializeCityOption(doc)
            return (
              <option key={city.id} value={city.slug || String(city.id)}>
                {city.name}
              </option>
            )
          })}
        </select>
        <select name="neighbourhood" defaultValue={filters.neighbourhood ?? ''}>
          <option value="">Neighbourhood</option>
          {neighbourhoods.docs.map((item) => (
            <option key={item.id} value={item.id}>
              {typeof item.name === 'string' ? item.name : `Neighbourhood ${item.id}`}
            </option>
          ))}
        </select>
        <select name="use" defaultValue={filters.use ?? ''}>
          <option value="">Use</option>
          {SOURCE_PHOTO_USE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={filters.status ?? ''}>
          <option value="">Status</option>
          {SOURCE_PHOTO_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select name="sourceType" defaultValue={filters.sourceType ?? ''}>
          <option value="">Source type</option>
          {SOURCE_PHOTO_SOURCE_TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select name="skyRoom" defaultValue={filters.skyRoom ?? ''}>
          <option value="">Sky room</option>
          {SOURCE_PHOTO_SKY_ROOM_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select name="subject" defaultValue={filters.subject ?? ''}>
          <option value="">Subject</option>
          {subjects.docs.map((item) => (
            <option key={item.id} value={item.id}>
              {typeof item.label === 'string' ? item.label : item.wikidataId}
            </option>
          ))}
        </select>
        <select name="fitsA4" defaultValue={filters.fitsA4 ?? ''}>
          <option value="">A4</option>
          <option value="true">Fits A4</option>
          <option value="false">Not A4</option>
        </select>
        <select name="fitsA3" defaultValue={filters.fitsA3 ?? ''}>
          <option value="">A3</option>
          <option value="true">Fits A3</option>
          <option value="false">Not A3</option>
        </select>
        <select name="sharpEnough" defaultValue={filters.sharpEnough ?? ''}>
          <option value="">Sharp</option>
          <option value="true">Sharp enough</option>
          <option value="false">Not marked sharp</option>
        </select>
        <select name="published" defaultValue={filters.published ?? ''}>
          <option value="">Published</option>
          <option value="true">Published</option>
          <option value="false">Unpublished</option>
        </select>
        <StudioButton type="submit" variant="secondary">
          Filter
        </StudioButton>
      </form>

      {docs.length === 0 ? (
        <p className="studio-muted">No photos match these filters.</p>
      ) : (
        <ul className="studio-card-grid">
          {docs.map((photo) => {
            const thumb = webImageUrl(photo)
            return (
              <li key={photo.id}>
                <Link href={`/studio/photos/${photo.id}`} className="studio-photo-card">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" />
                  ) : (
                    <div className="studio-photo-card__empty">No web image</div>
                  )}
                  <strong>{typeof photo.title === 'string' ? photo.title : `Photo ${photo.id}`}</strong>
                  <span>{photo.approximateDateYear ?? 'Year unknown'}</span>
                  <span>
                    {photo.pixelWidth && photo.pixelHeight
                      ? `${photo.pixelWidth} × ${photo.pixelHeight}`
                      : 'Size unknown'}
                  </span>
                  <span>
                    {photo.fitsA4 ? 'A4 ' : ''}
                    {photo.fitsA3 ? 'A3' : ''}
                  </span>
                  <span>
                    {photo.use ?? 'use unset'} · {photo.status ?? 'status unset'}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
