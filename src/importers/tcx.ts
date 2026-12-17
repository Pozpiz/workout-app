import { normalizeSport } from '../domain/sports'
import type { Workout } from '../domain/types'
import { elevationGain } from './geo'
import { all, first, num, parseXml, text } from './xml'

/** TCX (Garmin Training Center), still exported by Garmin Connect, Polar and Wahoo. */
export function parseTcx(xml: string, fileName: string): Omit<Workout, 'id'> {
  const doc = parseXml(xml)
  const activity = first(doc, 'Activity')
  if (!activity) throw new Error('No activity found in this TCX file.')
  const laps = all(activity, 'Lap')
  if (laps.length === 0) throw new Error('This TCX file has no laps.')

  let durationSec = 0
  let distanceM = 0
  let hrWeighted = 0
  let hrTime = 0
  let maxHr = 0
  for (const lap of laps) {
    const t = num(first(lap, 'TotalTimeSeconds')) ?? 0
    durationSec += t
    distanceM += num(first(lap, 'DistanceMeters')) ?? 0
    const avgEl = first(lap, 'AverageHeartRateBpm')
    const avg = avgEl && num(first(avgEl, 'Value'))
    if (avg) {
      hrWeighted += avg * t
      hrTime += t
    }
    const maxEl = first(lap, 'MaximumHeartRateBpm')
    const max = maxEl && num(first(maxEl, 'Value'))
    if (max) maxHr = Math.max(maxHr, max)
  }

  const elevations = all(activity, 'AltitudeMeters')
    .map((e) => num(e))
    .filter((n): n is number => n !== undefined)

  const sportAttr = activity.getAttribute('Sport') ?? undefined
  const start = text(first(activity, 'Id')) ?? laps[0].getAttribute('StartTime')
  if (!start) throw new Error('This TCX file has no start time.')
  const notes = text(first(activity, 'Notes'))

  return {
    sport: normalizeSport(sportAttr === 'Other' ? undefined : sportAttr, notes, fileName),
    name: notes ?? `${sportAttr ?? 'Workout'}`,
    start: new Date(start).toISOString(),
    durationSec: Math.round(durationSec),
    distanceM: distanceM ? Math.round(distanceM) : undefined,
    avgHr: hrTime ? Math.round(hrWeighted / hrTime) : undefined,
    maxHr: maxHr || undefined,
    elevationGainM: elevations.length > 1 ? elevationGain(elevations) : undefined,
    source: 'tcx',
    sourceSport: sportAttr,
  }
}
