export type MapPlace = {
  label: string
  lat: number
  lng: number
}

/** API stores coords with max 6 decimal places (GPS click can produce more). */
export function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000
}

export function coordForApi(value: number): string {
  return roundCoord(value).toFixed(6)
}

export function normalizePlace(
  label: string,
  lat: number | string,
  lng: number | string,
): MapPlace {
  return {
    label,
    lat: roundCoord(Number(lat)),
    lng: roundCoord(Number(lng)),
  }
}

export function mapsDirectionsUrl(from: MapPlace | null, to: MapPlace | null) {
  if (!from?.lat || !to?.lat) return null
  const origin = `${from.lat},${from.lng}`
  const dest = `${to.lat},${to.lng}`
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest)}`
}

export function openStreetMapUrl(from: MapPlace | null, to: MapPlace | null) {
  if (from && to) {
    return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${from.lat}%2C${from.lng}%3B${to.lat}%2C${to.lng}`
  }
  const p = from || to
  if (!p) return null
  return `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=15/${p.lat}/${p.lng}`
}
