import { addDays, daysBetween } from '../../domain/dates'
import { defaultRaceTitle, findDistance, RACE_TYPES } from '../../domain/races'
import type { Goal, Profile, RaceInfo, RaceType, Sport } from '../../domain/types'

/** Races closer than this leave too little room for a plan. */
export const MIN_DAYS_TO_RACE = 14

export const DEFAULT_DISTANCE: Record<RaceType, string> = {
  triathlon: 'tri-olympic',
  run: 'run-half',
  bike: 'bike-100k',
  swim: 'swim-1500',
  other: 'custom',
}

export function defaultProfile(name = ''): Profile {
  return {
    name,
    experience: 'intermediate',
    weeklyHours: 4,
    daysPerWeek: 4,
    longDay: 6,
    sleepTargetHours: 8,
    units: 'imperial',
    gender: 'unspecified',
  }
}

export function defaultGoal(today: string): Goal {
  const race: RaceInfo = { type: 'run', name: '', distanceId: DEFAULT_DISTANCE.run, source: 'manual' }
  return {
    kind: 'race',
    sports: ['run'],
    title: '',
    eventDate: addDays(today, 7 * 12),
    eventDistanceKm: findDistance('run', race.distanceId)!.km,
    race,
    weeks: 12,
    includeStrength: true,
  }
}

/** Fills in race details for goals saved before races had a type. */
export function withRace(goal: Goal): Goal {
  if (goal.kind !== 'race' || goal.race) return goal
  const has = (s: Sport) => goal.sports.includes(s)
  const type: RaceType =
    has('swim') && has('bike') && has('run')
      ? 'triathlon'
      : goal.sports.length === 1 && (['run', 'bike', 'swim'] as Sport[]).includes(goal.sports[0])
        ? (goal.sports[0] as RaceType)
        : 'other'
  return { ...goal, race: { type, name: goal.title, distanceId: 'custom', source: 'manual' } }
}

/** Switch the race type, bringing sports and a sensible distance along with it. */
export function setRaceType(goal: Goal, type: RaceType): Goal {
  const distanceId = DEFAULT_DISTANCE[type]
  const info = RACE_TYPES[type]
  return {
    ...goal,
    sports: info.sports.length ? info.sports : goal.sports.length ? goal.sports : ['run'],
    eventDistanceKm: findDistance(type, distanceId)?.km ?? goal.eventDistanceKm,
    race: { ...(goal.race ?? { name: '', source: 'manual' }), type, distanceId },
  }
}

export function setRaceDistance(goal: Goal, distanceId: string): Goal {
  if (!goal.race) return goal
  return {
    ...goal,
    eventDistanceKm: findDistance(goal.race.type, distanceId)?.km ?? goal.eventDistanceKm,
    race: { ...goal.race, distanceId },
  }
}

/** Tidy the goal before it goes into the planner: a title is always set. */
export function finalizeGoal(goal: Goal): Goal {
  if (goal.kind !== 'race' || !goal.race) return { ...goal, title: goal.title.trim() }
  const name = goal.race.name.trim()
  return {
    ...goal,
    race: { ...goal.race, name, location: goal.race.location?.trim() || undefined },
    title: name || defaultRaceTitle(goal.race.type, goal.race.distanceId),
  }
}

export function basicsValid(p: Profile): boolean {
  return (
    p.name.trim().length > 0 &&
    inRange(p.heightCm, 100, 250) &&
    inRange(p.weightKg, 25, 300) &&
    inRange(p.age, 10, 100)
  )
}

export function goalValid(g: Goal, today: string): boolean {
  if (g.sports.length === 0) return false
  if (g.kind === 'fitness') return true
  return !!g.eventDate && daysBetween(today, g.eventDate) >= MIN_DAYS_TO_RACE
}

const inRange = (v: number | undefined, lo: number, hi: number) => v !== undefined && v >= lo && v <= hi

// Unit helpers. Everything is stored metric.
const CM_PER_IN = 2.54
const KG_PER_LB = 0.45359237

export function cmToFtIn(cm: number): { ft: number; inch: number } {
  const total = Math.round(cm / CM_PER_IN)
  return { ft: Math.floor(total / 12), inch: total % 12 }
}
export const ftInToCm = (ft: number, inch: number) => (ft * 12 + inch) * CM_PER_IN
export const kgToLb = (kg: number) => Math.round((kg / KG_PER_LB) * 10) / 10
export const lbToKg = (lb: number) => lb * KG_PER_LB

/** The age today, from the age given at onboarding. */
export function currentAge(p: Profile, today: string): number | undefined {
  if (p.age === undefined) return undefined
  return p.ageAsOf ? p.age + Math.floor(daysBetween(p.ageAsOf, today) / 365.25) : p.age
}
