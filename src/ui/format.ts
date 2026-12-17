import { formatDuration } from '../domain/dates'
import type { Workout } from '../domain/types'

export function formatWorkoutStats(w: Workout): string {
  const parts = [formatDuration(w.durationSec / 60)]
  if (w.distanceM) parts.push(w.sport === 'swim' ? `${Math.round(w.distanceM)} m` : `${(w.distanceM / 1000).toFixed(1)} km`)
  if (w.avgHr) parts.push(`${w.avgHr} bpm`)
  if (w.elevationGainM) parts.push(`↑${w.elevationGainM} m`)
  if (w.avgPowerW) parts.push(`${w.avgPowerW} W`)
  return parts.join(' · ')
}
