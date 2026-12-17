import { addDays, dayOfWeek, daysBetween, weekStart } from '../domain/dates'
import { SPORTS } from '../domain/sports'
import type { Goal, Phase, Plan, PlannedSession, PlanWeek, Profile, SessionKind, Sport } from '../domain/types'
import { describeSession } from './workouts'

const GROWTH_PER_WEEK = 0.06
const MAX_GROWTH = { beginner: 1.5, intermediate: 1.75, advanced: 2 } as const
const LONG_CAP_MIN: Partial<Record<Sport, number>> = { run: 150, swim: 90, walk: 180, row: 120 }

/** How many weeks the plan runs, and which phase each week is in. */
export function phasesFor(goal: Goal, start: string): Phase[] {
  let n: number
  if (goal.kind === 'race' && goal.eventDate) {
    n = Math.floor(daysBetween(start, goal.eventDate) / 7) + 1
  } else {
    n = goal.weeks ?? 12
  }
  n = Math.min(Math.max(n, 2), 30)

  const taper = goal.kind === 'race' ? (n >= 8 ? 2 : 1) : 0
  const rest = n - taper
  const peak = goal.kind === 'race' ? Math.max(1, Math.round(rest * 0.15)) : 0
  const build = Math.round((rest - peak) * (goal.kind === 'race' ? 0.4 : 0.5))
  const base = rest - peak - build

  const phases: Phase[] = [
    ...Array<Phase>(base).fill('base'),
    ...Array<Phase>(build).fill('build'),
    ...Array<Phase>(peak).fill('peak'),
    ...Array<Phase>(taper).fill('taper'),
  ]
  // Every fourth week before the taper is an easier week to absorb the work.
  return phases.map((p, i) => (p !== 'taper' && i % 4 === 3 && i < n - taper - 1 ? 'recovery' : p))
}

/** Weekly minutes, growing gently and dipping on recovery and taper weeks. */
export function weeklyMinutes(profile: Profile, phases: Phase[]): number[] {
  const start = Math.max(profile.weeklyHours * 60, 90)
  const cap = start * MAX_GROWTH[profile.experience]
  let level = start
  let taperStep = 0
  return phases.map((phase, i) => {
    if (phase === 'recovery') return Math.round(level * 0.7)
    if (phase === 'taper') {
      taperStep++
      const remaining = phases.length - i
      return Math.round(level * (remaining === 1 ? 0.45 : taperStep === 1 ? 0.7 : 0.6))
    }
    if (i > 0 && phase !== 'peak') level = Math.min(level * (1 + GROWTH_PER_WEEK), cap)
    return Math.round(level)
  })
}

/** Spread training days across the week, anchored on the long day. */
export function trainingDays(daysPerWeek: number, longDay: number): number[] {
  const n = Math.min(Math.max(daysPerWeek, 2), 7)
  const days = new Set<number>()
  for (let i = 0; i < n; i++) days.add((longDay + Math.round((i * 7) / n)) % 7)
  return [...days]
}

/** What kind of session each training day gets, in order after the long day. */
function kindsForWeek(phase: Phase, n: number, strength: boolean): SessionKind[] {
  const quality =
    phase === 'build' || phase === 'peak' ? (n >= 5 ? 2 : n >= 3 ? 1 : 0) : phase === 'taper' ? (n >= 3 ? 1 : 0) : 0
  const qualityKinds: SessionKind[] = phase === 'peak' ? ['intervals', 'tempo'] : ['tempo', 'intervals']
  if (phase === 'taper') qualityKinds[0] = 'intervals'
  // Base weeks with enough days get one steady tempo so the engine has a pace check.
  if (phase === 'base' && n >= 4) qualityKinds.unshift('tempo')
  const qCount = phase === 'base' && n >= 4 ? 1 : quality

  // Slots after the long day: day after long is gentle, quality days are kept apart.
  const others: SessionKind[] = Array(n - 1).fill('easy')
  if (n - 1 >= 1 && n >= 4) others[0] = 'recovery'
  const qSlots = [1, 3, 2].filter((i) => i < others.length)
  for (let q = 0; q < qCount && q < qSlots.length; q++) others[qSlots[q]] = qualityKinds[q]
  if (strength && n >= 3) {
    const easyIdx = others.lastIndexOf('easy')
    if (easyIdx >= 0) others[easyIdx] = 'strength'
    else others.push('strength')
  }
  return ['long', ...others]
}

const SHARE: Record<SessionKind, number> = {
  long: 0.3,
  tempo: 0.15,
  intervals: 0.14,
  easy: 0.12,
  recovery: 0.08,
  strength: 0.1,
  race: 0,
}

const ZONE: Record<SessionKind, PlannedSession['zone']> = {
  long: 2,
  tempo: 3,
  intervals: 4,
  easy: 2,
  recovery: 1,
  strength: 3,
  race: 4,
}

/** Which sport each session uses, rotating through the goal's endurance sports. */
function sportFor(kind: SessionKind, sports: Sport[], rotation: { i: number }): Sport {
  if (kind === 'strength') return 'strength'
  const endurance = sports.filter((s) => SPORTS[s].endurance)
  const pool = endurance.length ? endurance : sports.length ? sports : (['run'] as Sport[])
  if (kind === 'long' && pool.includes('bike')) return 'bike'
  const s = pool[rotation.i % pool.length]
  rotation.i++
  return s
}

function round5(min: number): number {
  return Math.max(10, Math.round(min / 5) * 5)
}

export function generatePlan(profile: Profile, goal: Goal, today: string): Plan {
  const firstMonday = weekStart(today)
  const phases = phasesFor(goal, firstMonday)
  const minutes = weeklyMinutes(profile, phases)
  const days = trainingDays(profile.daysPerWeek, profile.longDay)
  const sports = goal.sports.length ? goal.sports : (['run'] as Sport[])
  const rotation = { i: 0 }

  const weeks: PlanWeek[] = phases.map((phase, index) => {
    const start = addDays(firstMonday, index * 7)
    const kinds = kindsForWeek(phase, days.length, goal.includeStrength)
    // Pair kinds with days in order starting from the long day, then sort by date.
    const longIdx = days.indexOf(profile.longDay % 7)
    const ordered = [...days.slice(longIdx), ...days.slice(0, longIdx)]
    const shareSum = kinds.reduce((a, k) => a + SHARE[k], 0)

    const sessions: PlannedSession[] = ordered.map((dow, i) => {
      const kind = kinds[i]
      const sport = sportFor(kind, sports, rotation)
      const date = addDays(start, (dow + 6) % 7)
      let durationMin = kind === 'strength' ? 40 : (minutes[index] * SHARE[kind]) / shareSum
      if (kind === 'long') durationMin = Math.min(durationMin, LONG_CAP_MIN[sport] ?? 300)
      durationMin = round5(durationMin)
      return {
        id: `${date}-${i}`,
        date,
        sport,
        kind,
        durationMin,
        zone: ZONE[kind],
        ...describeSession(sport, kind, durationMin, phase),
      }
    })
    sessions.sort((a, b) => a.date.localeCompare(b.date))
    return { index, start, phase, targetMinutes: minutes[index], sessions }
  })

  if (goal.kind === 'race' && goal.eventDate) addRaceDay(weeks, goal, sports)

  // Drop days that are already behind us in the first week.
  weeks[0].sessions = weeks[0].sessions.filter((s) => s.date >= today)

  return { createdAt: today, goal, weeks }
}

function addRaceDay(weeks: PlanWeek[], goal: Goal, sports: Sport[]) {
  const last = weeks[weeks.length - 1]
  const raceDate = goal.eventDate!
  // Nothing after the race, and a rest day right before it.
  last.sessions = last.sessions.filter((s) => s.date < addDays(raceDate, -1))
  const sport = sports.length === 1 ? sports[0] : 'other'
  last.sessions.push({
    id: `${raceDate}-race`,
    date: raceDate,
    sport,
    kind: 'race',
    durationMin: 0,
    zone: 4,
    title: `Race day: ${goal.title || 'your event'}`,
    description: 'Warm up easy, start controlled, and finish strong. Upload it afterwards!',
  })
  // Keep a couple of short openers in race week.
  for (const s of last.sessions) {
    if (s.kind === 'race' || dayOfWeek(s.date) === dayOfWeek(raceDate)) continue
    s.durationMin = Math.min(s.durationMin, 45)
    Object.assign(s, describeSession(s.sport, s.kind, s.durationMin, 'taper'))
  }
}
