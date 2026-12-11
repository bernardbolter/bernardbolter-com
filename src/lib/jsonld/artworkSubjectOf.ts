import type { Event } from '@/payload-types'

import { countryNameToIsoCode } from '@/utilities/countryNameToIsoCode'
import { schemaOrgEventType } from '@/lib/jsonld/eventSchemaType'

function isoDateOnly(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed) return undefined
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/)
  return match?.[1] ?? undefined
}

/**
 * Compact Event nodes for VisualArtwork.subjectOf — name, dates, location.
 * Full event JSON-LD lives on /events/{slug}.
 */
export function buildArtworkSubjectOfEvents(
  events: (number | Event)[] | null | undefined,
  baseUrl: string,
): Record<string, unknown>[] {
  if (!Array.isArray(events)) return []

  return events
    .filter((event): event is Event => typeof event === 'object' && event !== null)
    .filter((event) => event.hasPage && event.slug?.trim())
    .map((event) => {
      const slug = event.slug!.trim()
      const url = `${baseUrl}/events/${slug}`
      const countryIso = countryNameToIsoCode(event.venueCountry)
      const locationName =
        event.venueName?.trim() ||
        [event.venueCity, event.venueCountry].filter(Boolean).join(', ') ||
        null

      const node: Record<string, unknown> = {
        '@type': schemaOrgEventType(event.eventType),
        '@id': url,
        name: event.title,
        url,
      }

      const start = isoDateOnly(event.startDate)
      if (start) node.startDate = start
      const end = isoDateOnly(event.endDate)
      if (end) node.endDate = end

      if (locationName) {
        node.location = {
          '@type': 'Place',
          name: locationName,
          ...(event.venueCity?.trim() || countryIso || event.venueCountry?.trim()
            ? {
                address: {
                  '@type': 'PostalAddress',
                  ...(event.venueCity?.trim()
                    ? { addressLocality: event.venueCity.trim() }
                    : {}),
                  ...(countryIso
                    ? { addressCountry: countryIso }
                    : event.venueCountry?.trim()
                      ? { addressCountry: event.venueCountry.trim() }
                      : {}),
                },
              }
            : {}),
        }
      }

      return node
    })
}
