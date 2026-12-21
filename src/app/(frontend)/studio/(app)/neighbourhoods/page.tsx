import { NeighbourhoodCityBrowser } from '@/components/studio/NeighbourhoodCityBrowser'
import { getStudioPayload } from '@/lib/studio/getStudioPayload'
import {
  cityCoverage,
  listStudioCities,
  serializeCityOption,
} from '@/lib/studio/neighbourhoods'

export default async function StudioNeighbourhoodsPage() {
  const { payload, user } = await getStudioPayload()
  const cities = await listStudioCities(payload, user)
  const cityOptions = cities.docs.map((doc) => serializeCityOption(doc))
  const rowsByCity: Record<string, Awaited<ReturnType<typeof cityCoverage>>> = {}
  for (const city of cityOptions) {
    rowsByCity[String(city.id)] = await cityCoverage(payload, city.id)
  }

  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>Neighbourhoods</h2>
          <p className="studio-muted">Boundaries used to place source photographs.</p>
        </div>
      </header>
      {cityOptions.length === 0 ? (
        <p className="studio-muted">No city records yet. Run the neighbourhoods v2 schema script after go.</p>
      ) : (
        <NeighbourhoodCityBrowser
          cities={cityOptions}
          initialCityId={cityOptions[0]?.id ?? null}
          rowsByCity={rowsByCity}
        />
      )}
    </section>
  )
}
