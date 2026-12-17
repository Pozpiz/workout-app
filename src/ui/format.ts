import { formatDuration } from '../domain/dates'
import type { Workout } from '../domain/types'
import type { WorkoutAnalysis } from '../engine/load'

export function formatWorkoutStats(w: Workout): string {
  const parts = [formatDuration(w.durationSec / 60)]
  if (w.distanceM) parts.push(w.sport === 'swim' ? `${Math.round(w.distanceM)} m` : `${(w.distanceM / 1000).toFixed(1)} km`)
  if (w.avgHr) parts.push(`${w.avgHr} bpm`)
  if (w.elevationGainM) parts.push(`↑${w.elevationGainM} m`)
  if (w.avgPowerW) parts.push(`${w.avgPowerW} W`)
  return parts.join(' · ')
}

const METHOD = { 'hr-stream': 'from heart rate', 'hr-avg': 'from average HR', rpe: 'from effort', duration: 'estimated' } as const

/** "Load 142 (from heart rate) · hard · Z2 30m, Z4 12m" */
export function formatAnalysis(a: WorkoutAnalysis): string {
  const parts = [`Load ${Math.round(a.load)} (${METHOD[a.method]})`]
  if (a.intensity) parts.push(a.intensity)
  if (a.zoneMinutes)
    parts.push(
      a.zoneMinutes
        .map((m, i) => (m >= 1 ? `Z${i + 1} ${m}m` : ''))
        .filter(Boolean)
        .join(', '),
    )
  return parts.join(' · ')
}
