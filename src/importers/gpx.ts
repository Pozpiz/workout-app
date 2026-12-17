import { normalizeSport } from '../domain/sports'
import type { Workout } from '../domain/types'
import { elevationGain, haversine, mean } from './geo'
import { hrHistogram, type HrSample } from './hr'
import { all, first, num, parseXml, text } from './xml'

/** GPX from Strava, Garmin Connect, Apple Health exporters, Komoot and friends. */
export function parseGpx(xml: string, fileName: string): Omit<Workout, 'id'> {
  const doc = parseXml(xml)
  const trk = first(doc, 'trk')
  const points = all(doc, 'trkpt')
  if (points.length < 2) throw new Error('No track points found in this GPX file.')

  let distance = 0
  const elevations: number[] = []
  const hrs: number[] = []
  const samples: HrSample[] = []
  let prev: { lat: number; lon: number } | undefined
  for (const p of points) {
    const lat = Number(p.getAttribute('lat'))
    const lon = Number(p.getAttribute('lon'))
    if (prev) distance += haversine(prev.lat, prev.lon, lat, lon)
    prev = { lat, lon }
    const ele = num(first(p, 'ele'))
    if (ele !== undefined) elevations.push(ele)
    const hr = num(first(p, 'hr'))
    if (hr) {
      hrs.push(hr)
      const t = text(first(p, 'time'))
      if (t) samples.push({ t: Date.parse(t), hr })
    }
  }

  const times = points.map((p) => text(first(p, 'time'))).filter((t): t is string => !!t)
  const start = times[0] ?? text(first(first(doc, 'metadata') ?? doc.documentElement, 'time'))
  if (!start) throw new Error('This GPX file has no timestamps, so we cannot tell when or how long it was.')
  const durationSec = times.length >= 2 ? (Date.parse(times[times.length - 1]) - Date.parse(times[0])) / 1000 : 0

  const type = text(trk && first(trk, 'type'))
  const name = text(trk && first(trk, 'name')) ?? fileName.replace(/\.[^.]+$/, '')
  const avgHr = mean(hrs)

  return {
    sport: normalizeSport(type, name, fileName),
    name,
    start: new Date(start).toISOString(),
    durationSec: Math.round(durationSec),
    distanceM: Math.round(distance),
    elevationGainM: elevations.length > 1 ? elevationGain(elevations) : undefined,
    avgHr: avgHr ? Math.round(avgHr) : undefined,
    maxHr: hrs.length ? Math.max(...hrs) : undefined,
    hrSeconds: hrHistogram(samples),
    source: 'gpx',
    sourceSport: type,
  }
}
