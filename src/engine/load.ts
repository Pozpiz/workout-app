import { addDays, toDay } from '../domain/dates'
import { SPORTS } from '../domain/sports'
import type { PlannedSession, Profile, Workout } from '../domain/types'

/**
 * Training load.
 *
 * Every workout, planned or not, gets a load score from heart rate
 * (Banister TRIMP), so a surprise ride with friends counts just like the
 * planned long run. Without heart rate we fall back to perceived effort,
 * then to duration with a middle-of-the-road guess.
 */

export type Zone = 1 | 2 | 3 | 4 | 5
export type Intensity = 'easy' | 'moderate' | 'hard'

/**
 * Heart-rate zones as share of heart-rate reserve (Karvonen): zone 1 below 60%,
 * zone 2 60-70%, zone 3 70-80%, zone 4 80-90%, zone 5 above 90%.
 */
const ZONE_FLOOR = [0, 0.6, 0.7, 0.8, 0.9]
/** Middle of each zone, used to cost a planned session. */
const ZONE_HRR = { 1: 0.55, 2: 0.65, 3: 0.75, 4: 0.85, 5: 0.93 } as const

/** Banister TRIMP weighting: harder minutes count for much more than easy ones. */
function trimpFactor(hrr: number): number {
  const x = Math.min(Math.max(hrr, 0), 1)
  return 0.64 * Math.exp(1.92 * x)
}

export function zoneOf(hrr: number): Zone {
  let z = 1
  for (let i = 1; i < ZONE_FLOOR.length; i++) if (hrr >= ZONE_FLOOR[i]) z = i + 1
  return z as Zone
}

export interface HrProfile {
  max: number
  rest: number
  /** True when max HR was taken from uploads because the profile has none. */
  estimated: boolean
}

/**
 * Max and resting HR to analyse with. Uses the profile when set; otherwise the
 * highest HR seen across at least 3 uploads, which is close enough to start
 * and gets better as harder sessions come in.
 */
export function hrProfile(profile: Pick<Profile, 'maxHr' | 'restingHr'>, workouts: Workout[]): HrProfile | undefined {
  const rest = profile.restingHr ?? 60
  if (profile.maxHr && profile.maxHr > rest + 40) return { max: profile.maxHr, rest, estimated: false }
  const seen = workouts.map((w) => w.maxHr ?? 0).filter((h) => h > 0)
  const max = Math.max(0, ...seen)
  if (seen.length < 3 || max < rest + 60) return undefined
  return { max, rest, estimated: true }
}

export interface WorkoutAnalysis {
  workoutId: string
  load: number
  /** What the load is based on, best first. */
  method: 'hr-stream' | 'hr-avg' | 'rpe' | 'duration'
  /** Minutes in zones 1-5 (index 0 = zone 1). Only from a heart-rate stream. */
  zoneMinutes?: number[]
  /** The zone the workout mostly sat in. */
  zone?: Zone
  intensity?: Intensity
}

const hrr = (hr: number, p: HrProfile) => (hr - p.rest) / (p.max - p.rest)

export function analyzeWorkout(w: Workout, hr: HrProfile | undefined): WorkoutAnalysis {
  const min = w.durationSec / 60
  const base = { workoutId: w.id }

  const bands = w.hrSeconds ? Object.entries(w.hrSeconds) : []
  const streamSec = bands.reduce((a, [, s]) => a + s, 0)
  // Use the stream when it covers most of the workout (a dropped strap shouldn't erase a ride).
  if (hr && streamSec >= Math.min(w.durationSec * 0.5, 600)) {
    const zoneMinutes = [0, 0, 0, 0, 0]
    let load = 0
    for (const [band, sec] of bands) {
      const x = hrr(Number(band) + 2.5, hr)
      load += (sec / 60) * trimpFactor(x)
      zoneMinutes[zoneOf(x) - 1] += sec / 60
    }
    // Scale up for any part of the workout the stream missed.
    load *= Math.max(1, w.durationSec / streamSec)
    const total = zoneMinutes.reduce((a, b) => a + b, 0)
    const z3up = zoneMinutes[2] + zoneMinutes[3] + zoneMinutes[4]
    const z4up = zoneMinutes[3] + zoneMinutes[4]
    const intensity: Intensity = z4up >= 10 || z3up / total >= 0.4 ? 'hard' : z3up / total >= 0.2 ? 'moderate' : 'easy'
    const zone = (zoneMinutes.indexOf(Math.max(...zoneMinutes)) + 1) as Zone
    return { ...base, load, method: 'hr-stream', zoneMinutes: zoneMinutes.map((m) => Math.round(m)), zone, intensity }
  }

  if (hr && w.avgHr) {
    const x = hrr(w.avgHr, hr)
    const zone = zoneOf(x)
    return { ...base, load: min * trimpFactor(x), method: 'hr-avg', zone, intensity: zone >= 4 ? 'hard' : zone === 3 ? 'moderate' : 'easy' }
  }

  if (w.rpe) {
    const x = 0.35 + w.rpe * 0.06
    return { ...base, load: min * trimpFactor(x), method: 'rpe', zone: zoneOf(x), intensity: w.rpe >= 7 ? 'hard' : w.rpe >= 5 ? 'moderate' : 'easy' }
  }

  // No HR, no effort: guess zone 2-3 for endurance, a bit less for yoga and the like.
  const guess = SPORTS[w.sport].endurance || w.sport === 'strength' ? 0.65 : 0.5
  return { ...base, load: min * trimpFactor(guess), method: 'duration' }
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
  /** Long-term fitness: 42-day weighted average of daily load. */
  fitness: number
  /** Short-term fatigue: 7-day weighted average of daily load. */
  fatigue: number
  /** fitness - fatigue. Negative means tired, positive means fresh. */
  form: number
}

export function loadSummary(
  workouts: Workout[],
  loadOf: (w: Workout) => number,
  today: string,
): LoadSummary {
  const tomorrow = addDays(today, 1)
  const weekAgo = addDays(today, -6)
  const monthAgo = addDays(today, -27)
  let acute = 0
  let month = 0
  let earliest = tomorrow
  const daily = new Map<string, number>()
  for (const w of workouts) {
    const day = toDay(new Date(w.start))
    if (day >= tomorrow) continue
    if (day < earliest) earliest = day
    const l = loadOf(w)
    daily.set(day, (daily.get(day) ?? 0) + l)
    if (day < monthAgo) continue
    month += l
    if (day >= weekAgo) acute += l
  }
  const chronic = month / 4
  const enoughHistory = earliest <= addDays(today, -21)

  // Fitness/fatigue model (exponentially weighted daily load), from the first workout to today.
  let fitness = 0
  let fatigue = 0
  for (let d = earliest; d <= today; d = addDays(d, 1)) {
    const l = daily.get(d) ?? 0
    fitness += (l - fitness) / 42
    fatigue += (l - fatigue) / 7
  }
  return {
    acute,
    chronic,
    ratio: chronic > 0 && enoughHistory ? acute / chronic : undefined,
    fitness,
    fatigue,
    form: fitness - fatigue,
  }
}
