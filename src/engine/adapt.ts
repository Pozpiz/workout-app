import { addDays, toDay } from '../domain/dates'
import { SPORTS } from '../domain/sports'
import type { AdaptedSession, Adjustment, Plan, Profile, SessionKind, SleepEntry, Workout } from '../domain/types'
import { loadSummary, type LoadSummary } from './load'
import { describeSession } from './workouts'

/**
 * The adaptation engine.
 *
 * It is a pure function of the base plan plus everything that has happened
 * (workouts, sleep). Nothing is written back to the plan, so changes never
 * compound and editing or deleting a workout simply re-runs it.
 */

export interface SleepSummary {
  lastNight?: SleepEntry
  /** Average hours over the last 3 nights that have entries. */
  recentAvg?: number
}

export interface AdaptResult {
  sessions: AdaptedSession[]
  adjustments: Adjustment[]
  load: LoadSummary
  sleep: SleepSummary
  /** Share of past planned sessions (last 14 days) that were done. */
  compliance?: number
  /** 0-100, how ready you look to train today. */
  readiness: number
}

const HARD: SessionKind[] = ['tempo', 'intervals', 'long']

const SAME_FAMILY = (planned: AdaptedSession, w: Workout) => {
  if (planned.sport === w.sport) return true
  if (planned.sport === 'other') return true
  // A planned strength day is satisfied by any non-endurance session (gym, yoga, HIIT).
  if (planned.sport === 'strength') return !SPORTS[w.sport].endurance
  // Walk and hike are close enough to stand in for each other.
  return (planned.sport === 'walk' && w.sport === 'hike') || (planned.sport === 'hike' && w.sport === 'walk')
}

export function summarizeSleep(sleep: SleepEntry[], today: string): SleepSummary {
  const recent = sleep
    .filter((s) => s.date <= today && s.date > addDays(today, -7))
    .sort((a, b) => b.date.localeCompare(a.date))
  const lastNight = recent.find((s) => s.date === today)
  const three = recent.slice(0, 3)
  return {
    lastNight,
    recentAvg: three.length >= 2 ? three.reduce((a, s) => a + s.hours, 0) / three.length : undefined,
  }
}

export function adaptPlan(
  plan: Plan,
  workouts: Workout[],
  sleepLog: SleepEntry[],
  profile: Profile,
  today: string,
): AdaptResult {
  const sessions: AdaptedSession[] = plan.weeks.flatMap((w) =>
    w.sessions.map((s) => ({ ...s, status: 'planned' as const, notes: [] })),
  )

  // 1. Match uploaded workouts to planned sessions on the same day.
  const used = new Set<string>()
  const byDay = new Map<string, Workout[]>()
  for (const w of workouts) {
    const d = toDay(new Date(w.start))
    byDay.set(d, [...(byDay.get(d) ?? []), w])
  }
  for (const s of sessions) {
    if (s.date > today) continue
    const match = (byDay.get(s.date) ?? []).find((w) => !used.has(w.id) && SAME_FAMILY(s, w))
    if (match) {
      used.add(match.id)
      s.status = 'done'
      s.completedBy = match.id
    } else {
      s.status = s.date === today ? 'today' : 'missed'
    }
  }

  const load = loadSummary(workouts, profile, today)
  const sleep = summarizeSleep(sleepLog, today)
  const adjustments: Adjustment[] = []
  const upcoming = (days: number) =>
    sessions.filter((s) => s.date >= today && s.date < addDays(today, days) && s.status !== 'done' && s.kind !== 'race')

  const change = (s: AdaptedSession, patch: { kind?: SessionKind; factor?: number }, note: string) => {
    s.original ??= { kind: s.kind, durationMin: s.durationMin, zone: s.zone, title: s.title }
    if (patch.kind && patch.kind !== s.kind) {
      s.kind = patch.kind
      s.zone = patch.kind === 'recovery' ? 1 : 2
    }
    if (patch.factor) s.durationMin = Math.max(15, Math.round((s.durationMin * patch.factor) / 5) * 5)
    Object.assign(s, describeSession(s.sport, s.kind, s.durationMin, 'base'))
    s.notes.push(note)
  }

  // 2. Compliance over the last two weeks.
  const recentPast = sessions.filter((s) => s.date < today && s.date >= addDays(today, -14))
  const done = recentPast.filter((s) => s.status === 'done').length
  const compliance = recentPast.length >= 3 ? done / recentPast.length : undefined
  if (compliance !== undefined && compliance < 0.6) {
    const affected = upcoming(7)
    for (const s of affected) change(s, { factor: 0.85 }, 'Eased back after missed sessions')
    if (affected.length)
      adjustments.push({
        rule: 'compliance',
        message: `You did ${done} of ${recentPast.length} sessions in the last two weeks, so this week is 15% lighter to ease back in. Life happens!`,
        sessionIds: affected.map((s) => s.id),
      })
  }

  // 3. Training load spike (acute:chronic ratio).
  if (load.ratio !== undefined && load.ratio > 1.5) {
    const affected = upcoming(3)
    for (const s of affected)
      change(s, { kind: HARD.includes(s.kind) && s.kind !== 'long' ? 'easy' : undefined, factor: 0.8 }, 'Load spike: kept easy')
    if (affected.length)
      adjustments.push({
        rule: 'load',
        message: `Your last 7 days were ${Math.round(load.ratio * 100)}% of your usual week. The next 3 days are shorter and easy so your body can catch up.`,
        sessionIds: affected.map((s) => s.id),
      })
  }

  // 4. Sleep.
  const target = profile.sleepTargetHours
  const ln = sleep.lastNight
  if (ln && (ln.hours < Math.max(5.5, target - 1.5) || (ln.quality !== undefined && ln.quality <= 2))) {
    const todays = upcoming(1)
    for (const s of todays)
      change(s, HARD.includes(s.kind) ? { kind: 'easy', factor: 0.75 } : { factor: 0.8 }, 'Short sleep: toned down')
    if (todays.length)
      adjustments.push({
        rule: 'sleep',
        message: `Only ${ln.hours}h of sleep last night, so today is easier. Hard work on a short night mostly adds fatigue.`,
        sessionIds: todays.map((s) => s.id),
      })
  }
  if (sleep.recentAvg !== undefined && sleep.recentAvg < target - 1) {
    const affected = upcoming(3).filter((s) => s.kind === 'tempo' || s.kind === 'intervals')
    for (const s of affected) change(s, { kind: 'easy' }, 'Sleep debt: swapped to easy')
    if (affected.length)
      adjustments.push({
        rule: 'sleep',
        message: `You've averaged ${sleep.recentAvg.toFixed(1)}h of sleep lately (target ${target}h). Hard sessions in the next 3 days are swapped for easy ones.`,
        sessionIds: affected.map((s) => s.id),
      })
  }

  // 5. Progress: consistently doing more than planned while recovering well.
  const doneRecent = recentPast.filter((s) => s.status === 'done' && s.durationMin > 0)
  const workoutById = new Map(workouts.map((w) => [w.id, w]))
  const over = doneRecent.filter((s) => {
    const w = workoutById.get(s.completedBy!)
    return w && w.durationSec / 60 > s.durationMin * 1.15
  })
  const recovering = (load.ratio ?? 1) < 1.3 && (sleep.recentAvg === undefined || sleep.recentAvg >= target - 0.5)
  if (over.length >= 3 && (compliance ?? 0) >= 0.8 && recovering) {
    const affected = upcoming(7).filter((s) => s.kind === 'easy' || s.kind === 'long')
    for (const s of affected) change(s, { factor: 1.1 }, 'Progressing: a little longer')
    if (affected.length)
      adjustments.push({
        rule: 'progress',
        message: `You went longer than planned ${over.length} times recently and are recovering well, so easy and long sessions this week are 10% longer.`,
        sessionIds: affected.map((s) => s.id),
      })
  }

  // 6. Effort check: easy days drifting too hard (needs max HR).
  if (profile.maxHr) {
    const cap = Math.round(profile.maxHr * 0.8)
    const hot = doneRecent.filter((s) => {
      const w = workoutById.get(s.completedBy!)
      return (s.kind === 'easy' || s.kind === 'recovery' || s.kind === 'long') && w?.avgHr && w.avgHr > cap
    })
    if (hot.length >= 2) {
      const affected = upcoming(7).filter((s) => s.kind === 'easy' || s.kind === 'recovery' || s.kind === 'long')
      for (const s of affected) s.notes.push(`Keep heart rate under ${cap}`)
      adjustments.push({
        rule: 'effort',
        message: `${hot.length} recent easy sessions averaged above ${cap} bpm. Slow down on easy days so the hard days can be hard.`,
        sessionIds: affected.map((s) => s.id),
      })
    }
  }

  return { sessions, adjustments, load, sleep, compliance, readiness: readinessScore(load, sleep, target) }
}

export function readinessScore(load: LoadSummary, sleep: SleepSummary, target: number): number {
  let score = 75
  if (sleep.lastNight) {
    score += Math.max(-25, Math.min(10, (sleep.lastNight.hours - target) * 10))
    if (sleep.lastNight.quality) score += (sleep.lastNight.quality - 3) * 5
  }
  if (sleep.recentAvg !== undefined && sleep.recentAvg < target - 1) score -= 10
  if (load.ratio !== undefined) {
    if (load.ratio > 1.5) score -= 25
    else if (load.ratio > 1.3) score -= 10
    else if (load.ratio < 0.8) score += 5
  }
  return Math.max(0, Math.min(100, Math.round(score)))
}
