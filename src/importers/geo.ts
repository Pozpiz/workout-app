const R = 6_371_000

/** Great-circle distance in metres. */
export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLon = (lon2 - lon1) * rad
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

/** Sum of climbs, ignoring wiggles under `threshold` metres from GPS noise. */
export function elevationGain(elevations: number[], threshold = 3): number {
  let gain = 0
  let ref = elevations[0]
  for (const e of elevations.slice(1)) {
    if (e - ref >= threshold) {
      gain += e - ref
      ref = e
    } else if (e < ref) {
      ref = e
    }
  }
  return Math.round(gain)
}

export function mean(xs: number[]): number | undefined {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined
}
