/** Default studio-map centres. Berlin is Mitte. Zoom is ~14 when no pins are set. */

export const CITY_MAP_ZOOM = 14
export const PIN_MAP_ZOOM = 15

export const CITY_MAP_CENTERS: Record<string, { lat: number; lng: number }> = {
  berlin: { lat: 52.517, lng: 13.3888 },
  'san-francisco': { lat: 37.7749, lng: -122.4194 },
  hamburg: { lat: 53.5511, lng: 9.9937 },
  rotterdam: { lat: 51.9225, lng: 4.4792 },
  amsterdam: { lat: 52.3676, lng: 4.9041 },
  'new-york': { lat: 40.7128, lng: -74.006 },
  munich: { lat: 48.1351, lng: 11.582 },
  vienna: { lat: 48.2082, lng: 16.3738 },
}

export const BERLIN_MITTE = CITY_MAP_CENTERS.berlin

export function cityMapCenter(city: string | null | undefined): { lat: number; lng: number } {
  if (city && CITY_MAP_CENTERS[city]) return CITY_MAP_CENTERS[city]
  return BERLIN_MITTE
}
