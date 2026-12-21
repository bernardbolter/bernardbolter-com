import { PhotoCreateForm } from '@/components/studio/PhotoCreateForm'
import { getStudioPayload } from '@/lib/studio/getStudioPayload'
import { listStudioCities, serializeCityOption } from '@/lib/studio/neighbourhoods'

export default async function StudioPhotoNewPage() {
  const { payload, user } = await getStudioPayload()
  const cities = await listStudioCities(payload, user)

  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>Add a photo</h2>
          <p className="studio-muted">Import from Commons, or upload an original and fill the form.</p>
        </div>
      </header>
      <PhotoCreateForm cities={cities.docs.map((doc) => serializeCityOption(doc))} />
    </section>
  )
}
