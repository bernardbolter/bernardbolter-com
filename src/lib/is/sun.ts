/**
 * Sunrise / sunset from the NOAA solar calculator, no outside service.
 * Light means the sun is above the horizon at the painting pin.
 */

function toJulian(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5
}

function fromJulian(julian: number): Date {
  return new Date((julian - 2440587.5) * 86400000)
}

function solarDeclination(julian: number): { declination: number; equation: number } {
  const t = (julian - 2451545) / 36525
  const l0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t)
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
  const mRad = (m * Math.PI) / 180
  const c =
    Math.sin(mRad) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * mRad) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * mRad) * 0.000289
  const trueLong = l0 + c
  const omega = 125.04 - 1934.136 * t
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin((omega * Math.PI) / 180)
  const epsilon0 =
    23 +
    (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60
  const epsilon = epsilon0 + 0.00256 * Math.cos((omega * Math.PI) / 180)
  const declination =
    (Math.asin(
      Math.sin((epsilon * Math.PI) / 180) * Math.sin((lambda * Math.PI) / 180),
    ) *
      180) /
    Math.PI
  const y = Math.tan((epsilon * Math.PI) / 360) ** 2
  const l0Rad = (l0 * Math.PI) / 180
  const equation =
    4 *
    ((y * Math.sin(2 * l0Rad) -
      2 * e * Math.sin(mRad) +
      4 * e * y * Math.sin(mRad) * Math.cos(2 * l0Rad) -
      0.5 * y * y * Math.sin(4 * l0Rad) -
      1.25 * e * e * Math.sin(2 * mRad)) *
      (180 / Math.PI))
  return { declination, equation }
}

function hourAngle(lat: number, declination: number): number | null {
  const latRad = (lat * Math.PI) / 180
  const decRad = (declination * Math.PI) / 180
  const cosH =
    (Math.cos((90.833 * Math.PI) / 180) - Math.sin(latRad) * Math.sin(decRad)) /
    (Math.cos(latRad) * Math.cos(decRad))
  if (cosH > 1 || cosH < -1) return null
  return (Math.acos(cosH) * 180) / Math.PI
}

export function sunTimesUtc(
  date: string,
  lat: number,
  lng: number,
): { sunrise: Date | null; sunset: Date | null } {
  const noon = new Date(`${date}T12:00:00Z`)
  const julian = toJulian(noon)
  const { declination, equation } = solarDeclination(julian)
  const ha = hourAngle(lat, declination)
  if (ha == null) return { sunrise: null, sunset: null }
  const solarNoonMinutes = 720 - 4 * lng - equation
  const sunrise = fromJulian(julian + (solarNoonMinutes - ha * 4) / 1440 - 0.5)
  const sunset = fromJulian(julian + (solarNoonMinutes + ha * 4) / 1440 - 0.5)
  return { sunrise, sunset }
}

export function lightAtPin(instant: Date, lat: number | null | undefined, lng: number | null | undefined, date: string): 'light' | 'dark' {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return 'light'
  }
  const { sunrise, sunset } = sunTimesUtc(date, lat, lng)
  if (!sunrise || !sunset) {
    return instant.getUTCMonth() > 2 && instant.getUTCMonth() < 9 ? 'light' : 'dark'
  }
  return instant >= sunrise && instant < sunset ? 'light' : 'dark'
}
