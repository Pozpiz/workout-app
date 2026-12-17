import { addDays, toDay } from '../domain/dates'
import type { PlannedSession, Profile, Workout } from '../domain/types'

/** Rough share of heart-rate reserve each zone sits at. */
const ZONE_HRR = { 1: 0.5, 2: 0.62, 3: 0.72, 4: 0.82, 5: 0.92 } as const

/** Banister TRIMP weighting: harder minutes count for much more than easy ones. */
function trimpFactor(hrr: number): number {
  const x = Math.min(Math.max(hrr, 0), 1)
  return 0.64 * Math.exp(1.92 * x)
}

/**
 * Training load of a finished workout, in "easy-minute" units.
 * Uses heart rate when we have it and know your max and resting HR,
 * then perceived effort, then a middle-of-the-road guess.
 */
export function workoutLoad(w: Workout, profile: Pick<Profile, 'maxHr' | 'restingHr'>): number {
  const min = w.durationSec / 60
  const max = profile.maxHr
  const rest = profile.restingHr ?? 60
  if (w.avgHr && max && max > rest) return min * trimpFactor((w.avgHr - rest) / (max - rest))
  if (w.rpe) return min * trimpFactor(0.35 + w.rpe * 0.06)
  return min * trimpFactor(0.65)
}

export function plannedLoad(s: Pick<PlannedSession, 'durationMin' | 'zone'>): number {
  return s.durationMin * trimpFactor(ZONE_HRR[s.zone])
}

export interface LoadSummary {
  /** Load over the last 7 days. */
  acute: number
  /** Average weekly load over the last 28 days. */
  chronic: number
  /** acute / chronic. Above ~1.5 is a classic injury-risk zone. Unset until there are 3+ weeks of history. */
  ratio: number | undefined
}

export function loadSummary(workouts: Workout[], profile: Profile, today: string): LoadSummary {
  const tomorrow = addDays(today, 1)
  const weekAgo = addDays(today, -6)
  const monthAgo = addDays(today, -27)
  let acute = 0
  let month = 0
  let earliest = tomorrow
  for (const w of workouts) {
    const day = toDay(new Date(w.start))
    if (day < earliest) earliest = day
    if (day >= tomorrow || day < monthAgo) continue
    const l = workoutLoad(w, profile)
    month += l
    if (day >= weekAgo) acute += l
  }
  const chronic = month / 4
  const enoughHistory = earliest <= addDays(today, -21)
  return { acute, chronic, ratio: chronic > 0 && enoughHistory ? acute / chronic : undefined }
}
