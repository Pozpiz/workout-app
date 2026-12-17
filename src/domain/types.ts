/** Sports the app knows how to plan for and draw. Anything else lands on `other`. */
export type Sport =
  | 'run'
  | 'bike'
  | 'swim'
  | 'strength'
  | 'hike'
  | 'walk'
  | 'row'
  | 'yoga'
  | 'ski'
  | 'other'

/** A finished workout, imported from a file or logged by hand. */
export interface Workout {
  id: string
  sport: Sport
  /** Free-form name from the source, such as "Morning Run". */
  name: string
  /** ISO timestamp of the start. */
  start: string
  durationSec: number
  distanceM?: number
  avgHr?: number
  maxHr?: number
  elevationGainM?: number
  avgPowerW?: number
  /**
   * Seconds spent in each 5-bpm heart-rate band, keyed by the band's lower
   * bound ("140" = 140-144 bpm). Built from the second-by-second HR in the file,
   * so training load and zones can be worked out later with whatever max and
   * resting HR the user has then.
   */
  hrSeconds?: Record<string, number>
  /** Perceived effort 1-10, when the user gives one. */
  rpe?: number
  source: 'fit' | 'gpx' | 'tcx' | 'manual'
  /** Original sport label from the file, kept for display and debugging. */
  sourceSport?: string
}

export interface SleepEntry {
  /** The date you woke up, yyyy-mm-dd. */
  date: string
  hours: number
  /** Optional 1-5 rating of how rested you feel. */
  quality?: number
}

export type Experience = 'beginner' | 'intermediate' | 'advanced'

export type Gender = 'female' | 'male' | 'nonbinary' | 'unspecified'
export type Units = 'metric' | 'imperial'

export interface Profile {
  name: string
  /** Body basics from onboarding. Stored metric; `units` only changes how they are shown. */
  heightCm?: number
  weightKg?: number
  age?: number
  /** yyyy-mm-dd the age was given, so it can be aged forward. */
  ageAsOf?: string
  gender?: Gender
  units?: Units
  experience: Experience
  /** Hours per week you train today, roughly. */
  weeklyHours: number
  /** How many days a week you can train, 2-7. */
  daysPerWeek: number
  /** 0 = Sunday ... 6 = Saturday. */
  longDay: number
  maxHr?: number
  restingHr?: number
  sleepTargetHours: number
}

export type GoalKind = 'race' | 'fitness'

export type RaceType = 'triathlon' | 'run' | 'bike' | 'swim' | 'other'

/**
 * The race behind a `race` goal. Entered by hand today; `source` and
 * `externalId` leave room for picking it from a race search later.
 */
export interface RaceInfo {
  type: RaceType
  name: string
  /** Preset id from domain/races.ts, or `custom`. */
  distanceId: string
  location?: string
  source: 'manual'
  externalId?: string
}

export interface Goal {
  kind: GoalKind
  /** Main sports. A race with run, bike and swim is a triathlon. */
  sports: Sport[]
  /** Free text such as "Half marathon under 1:45". */
  title: string
  /** Race date (yyyy-mm-dd), only for `race`. */
  eventDate?: string
  eventDistanceKm?: number
  /** Details of the race, for `race` goals set up through onboarding. */
  race?: RaceInfo
  /** Plan length for `fitness` goals. */
  weeks?: number
  /** Whether to add a weekly strength session. */
  includeStrength: boolean
}

export type SessionKind =
  | 'easy'
  | 'long'
  | 'tempo'
  | 'intervals'
  | 'recovery'
  | 'strength'
  | 'race'

export type Phase = 'base' | 'build' | 'peak' | 'taper' | 'recovery'

export interface PlannedSession {
  id: string
  /** yyyy-mm-dd */
  date: string
  sport: Sport
  kind: SessionKind
  durationMin: number
  /** Heart-rate zone 1-5 the session should mostly sit in. */
  zone: 1 | 2 | 3 | 4 | 5
  title: string
  description: string
}

export interface PlanWeek {
  index: number
  /** yyyy-mm-dd of the Monday. */
  start: string
  phase: Phase
  targetMinutes: number
  sessions: PlannedSession[]
}

export interface Plan {
  createdAt: string
  goal: Goal
  weeks: PlanWeek[]
}

export type SessionStatus = 'planned' | 'done' | 'missed' | 'today'

/** A planned session after the adaptation engine has looked at it. */
export interface AdaptedSession extends PlannedSession {
  status: SessionStatus
  completedBy?: string
  /** Set when the engine changed this session; the original stays for display. */
  original?: Pick<PlannedSession, 'kind' | 'durationMin' | 'zone' | 'title'>
  notes: string[]
}

export interface Adjustment {
  rule: 'sleep' | 'load' | 'compliance' | 'progress' | 'effort' | 'unplanned' | 'budget'
  message: string
  sessionIds: string[]
}
