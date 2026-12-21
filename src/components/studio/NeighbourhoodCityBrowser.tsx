'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import { NeighbourhoodBulkImport } from '@/components/studio/NeighbourhoodBulkImport'
import { StudioButton } from '@/components/studio/StudioButton'
import { NeighbourhoodCoverageMap } from '@/components/studio/NeighbourhoodCoverageMap'
import { NeighbourhoodEditor } from '@/components/studio/NeighbourhoodEditor'

export type CityOption = {
  id: number
  name: string
  slug: string
  centreLat: number | null
  centreLng: number | null
  defaultZoom: number | null
  attribution: string | null
}

export type CoverageRow = {
  id: number
  name: string
  slug: string
  level?: string | null
  parentId: number | null
  releaseState: string
  published: boolean
  boundary: unknown
  photoCount: number
  paintingCount: number
  statusCounts: Record<string, number>
  aliases?: string[]
}

export function NeighbourhoodCityBrowser({
  cities,
  initialCityId,
  rowsByCity,
}: {
  cities: CityOption[]
  initialCityId: number | null
  rowsByCity: Record<string, CoverageRow[]>
}) {
  const [cityId, setCityId] = useState(initialCityId ?? cities[0]?.id ?? 0)
  const [importOpen, setImportOpen] = useState(false)
  const [query, setQuery] = useState('')
  const city = cities.find((item) => item.id === cityId) ?? cities[0]
  const rows = rowsByCity[String(cityId)] ?? []
  const needle = query.trim().toLowerCase()
  const matches = (row: CoverageRow) => {
    if (!needle) return true
    return [row.name, row.slug, ...(row.aliases ?? [])].some((value) => value.toLowerCase().includes(needle))
  }

  const districts = useMemo(() => rows.filter((row) => row.level === 'district'), [rows])
  const neighbourhoods = useMemo(() => rows.filter((row) => row.level === 'neighbourhood'), [rows])
  const nested = districts.map((district) => ({
    district,
    children: neighbourhoods.filter((item) => item.parentId === district.id && (matches(item) || matches(district))),
  }))
  const orphanNeighbourhoods = neighbourhoods.filter(
    (item) =>
      (!item.parentId || !districts.some((district) => district.id === item.parentId)) && matches(item),
  )

  function statusLine(row: CoverageRow) {
    const parts = Object.entries(row.statusCounts).map(([status, count]) => `${status} ${count}`)
    return parts.length ? parts.join(', ') : 'no photos'
  }

  return (
    <section>
      <div className="studio-photo-form">
        <label>
          City
          <select value={cityId} onChange={(event) => setCityId(Number(event.target.value))}>
            {cities.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Search
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name, slug, or alias"
          />
        </label>
      </div>

      {city ? (
        <NeighbourhoodCoverageMap
          features={rows
            .filter((row) => row.level !== 'city')
            .map((row) => ({
              id: row.id,
              name: row.name,
              photoCount: row.photoCount,
              boundary: row.boundary,
            }))}
          centre={{
            lat: city.centreLat ?? 52.52,
            lng: city.centreLng ?? 13.405,
          }}
          zoom={city.defaultZoom ?? 11}
          attribution={city.attribution}
        />
      ) : null}

      {nested
        .filter(({ district, children }) => matches(district) || children.length > 0)
        .map(({ district, children }) => (
        <div key={district.id} className="studio-photo-section">
          <h3>
            <Link href={`/studio/neighbourhoods/${district.id}`}>{district.name}</Link>
            {` · ${district.releaseState} · photos ${district.photoCount} · paintings ${district.paintingCount}`}
          </h3>
          <p className="studio-muted">{statusLine(district)}</p>
          <ul className="studio-plain-list">
            {children.map((item) => (
              <li key={item.id}>
                <Link href={`/studio/neighbourhoods/${item.id}`}>
                  {item.name} · {item.releaseState} · photos {item.photoCount} ({statusLine(item)}) · paintings{' '}
                  {item.paintingCount}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {orphanNeighbourhoods.length > 0 ? (
        <div className="studio-photo-section">
          <h3>Neighbourhoods</h3>
          <ul className="studio-plain-list">
            {orphanNeighbourhoods.map((item) => (
              <li key={item.id}>
                <Link href={`/studio/neighbourhoods/${item.id}`}>
                  {item.name} · {item.releaseState} · photos {item.photoCount} ({statusLine(item)}) · paintings{' '}
                  {item.paintingCount}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p>
        <StudioButton type="button" variant="secondary" onClick={() => setImportOpen((open) => !open)}>
          Import boundaries
        </StudioButton>
      </p>
      {importOpen ? (
        <div>
          <NeighbourhoodBulkImport cities={cities} defaultCityId={cityId} />
          <h3>Add a neighbourhood</h3>
          <NeighbourhoodEditor cities={cities} defaultCityId={cityId} />
        </div>
      ) : null}
    </section>
  )
}
