import { addDays, toDay, weekStart } from '../domain/dates'
import { SPORTS } from '../domain/sports'
import type { AdaptedSession, Adjustment, Plan, Profile, SessionKind, SleepEntry, Workout } from '../domain/types'
import { analyzeWorkout, hrProfile, loadSummary, plannedLoad, type HrProfile, type LoadSummary, type WorkoutAnalysis } from './load'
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

export interface AnalyzedWorkout extends WorkoutAnalysis {
  /** The planned session this workout completed, if any. */
  sessionId?: string
  /** True when the workout wasn't in the plan. It still counts toward load. */
  unplanned: boolean
}

export interface AdaptResult {
  sessions: AdaptedSession[]
  /** Analysis of every workout, planned or not, by workout id. */
  analyses: Record<string, AnalyzedWorkout>
  /** Max and resting HR used for the analysis, if known or estimated. */
  hr?: HrProfile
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

  // 1. Match uploaded workouts to planned sessions: same day first, then a day
  //    either side so a session moved by a day still counts as done.
  const used = new Set<string>()
  const byDay = new Map<string, Workout[]>()
  for (const w of workouts) {
    const d = toDay(new Date(w.start))
    byDay.set(d, [...(byDay.get(d) ?? []), w])
  }
  const take = (s: AdaptedSession, day: string) => {
    const match = (byDay.get(day) ?? []).find((w) => !used.has(w.id) && SAME_FAMILY(s, w))
    if (!match) return false
    used.add(match.id)
    s.status = 'done'
    s.completedBy = match.id
    return true
  }
  for (const s of sessions) if (s.date <= today) take(s, s.date)
  for (const s of sessions) {
    if (s.status === 'done' || s.date > today) continue
    if (take(s, addDays(s.date, -1))) s.notes.push('Done a day early')
    else if (s.date < today && take(s, addDays(s.date, 1))) s.notes.push('Done a day late')
  }
  for (const s of sessions) if (s.status === 'planned' && s.date <= today) s.status = s.date === today ? 'today' : 'missed'

  // 2. Analyse every workout, planned or not, from heart rate when there is any.
  const hr = hrProfile(profile, workouts)
  const analyses: Record<string, AnalyzedWorkout> = {}
  // Workouts from before the plan existed count toward load but aren't "unplanned".
  const planStart = sessions.reduce((min, s) => (s.date < min ? s.date : min), plan.createdAt.slice(0, 10))
  const dayOf = (w: Workout) => toDay(new Date(w.start))
  for (const w of workouts) analyses[w.id] = { ...analyzeWorkout(w, hr), unplanned: !used.has(w.id) && dayOf(w) >= planStart }
  for (const s of sessions) if (s.completedBy) analyses[s.completedBy].sessionId = s.id

  const load = loadSummary(workouts, (w) => analyses[w.id].load, today)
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

  // 3. Compliance over the last two weeks.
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

  // 4. Training load spike (acute:chronic ratio).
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

  // 5. Unplanned hard or big workouts in the last two days: protect the next 48 hours.
  const BIG = plannedLoad({ durationMin: 75, zone: 2 })
  const recentUnplanned = workouts
    .filter((w) => analyses[w.id].unplanned && dayOf(w) >= addDays(today, -1) && dayOf(w) <= today)
    .filter((w) => analyses[w.id].intensity === 'hard' || analyses[w.id].load >= BIG)
  for (const w of recentUnplanned) {
    const a = analyses[w.id]
    const until = addDays(dayOf(w), 2)
    const affected = sessions.filter(
      (s) => s.date >= today && s.date <= until && s.status !== 'done' && HARD.includes(s.kind) && !s.notes.some((n) => n.startsWith('Extra')),
    )
    for (const s of affected)
      change(s, s.kind === 'long' ? { factor: 0.75 } : { kind: 'easy', factor: 0.8 }, `Extra ${SPORTS[w.sport].label.toLowerCase()} not in plan: eased`)
    if (affected.length)
      adjustments.push({
        rule: 'unplanned',
        message: `Your ${SPORTS[w.sport].label.toLowerCase()} ${
          dayOf(w) === today ? 'today' : 'yesterday'
        } wasn't in the plan and was ${
          a.intensity === 'hard' ? 'hard' : 'a big one'
        } (load ${Math.round(a.load)}${describeZones(a)}). ${affected.length === 1 ? 'The next hard session is' : 'The next hard sessions are'} eased so you recover from it.`,
        sessionIds: affected.map((s) => s.id),
      })
  }

  // 6. Weekly load budget: if this week's load (planned and unplanned) is already
  //    well ahead of plan, trim what's left so the week lands near plan.
  // A plan that starts mid-week only budgets from its first day.
  const monday = weekStart(today) > planStart ? weekStart(today) : planStart
  const sunday = addDays(weekStart(today), 6)
  const weekSessions = sessions.filter((s) => s.date >= monday && s.date <= sunday && s.kind !== 'race')
  const costOf = (s: AdaptedSession) => plannedLoad(s.original ? { durationMin: s.original.durationMin, zone: s.original.zone } : s)
  const weekPlanned = weekSessions.reduce((a, s) => a + costOf(s), 0)
  const weekWorkouts = workouts.filter((w) => dayOf(w) >= monday && dayOf(w) <= today)
  const weekActual = weekWorkouts.reduce((a, w) => a + analyses[w.id].load, 0)
  const plannedToDate = weekSessions.filter((s) => s.date < today || s.status === 'done').reduce((a, s) => a + costOf(s), 0)
  const remaining = weekSessions.filter((s) => s.date >= today && s.status !== 'done')
  const remainingLoad = remaining.reduce((a, s) => a + plannedLoad(s), 0)
  const overshoot = weekActual - plannedToDate
  if (weekPlanned > 0 && remainingLoad > 0 && overshoot > Math.max(weekPlanned * 0.15, BIG * 0.5)) {
    const factor = Math.min(1, Math.max(0.5, (weekPlanned * 1.1 - weekActual) / remainingLoad))
    if (factor < 0.92) {
      const pct = Math.round((1 - factor) * 100)
      for (const s of remaining)
        change(s, { factor: s.kind === 'tempo' || s.kind === 'intervals' ? Math.max(factor, 0.8) : factor }, `Week already full: ${pct}% shorter`)
      const extras = weekWorkouts.filter((w) => analyses[w.id].unplanned)
      adjustments.push({
        rule: 'budget',
        message: `You've already done ${Math.round((weekActual / weekPlanned) * 100)}% of this week's planned training load${
          extras.length ? `, including ${extras.length === 1 ? "1 workout that wasn't" : `${extras.length} workouts that weren't`} in the plan` : ''
        }. The rest of the week is ${pct}% shorter so it lands near plan instead of piling on.`,
        sessionIds: remaining.map((s) => s.id),
      })
    }
  }

  // 7. Sleep.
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

  // 8. Progress: consistently doing more than planned while recovering well.
  const doneRecent = recentPast.filter((s) => s.status === 'done' && s.durationMin > 0)
  const over = doneRecent.filter((s) => analyses[s.completedBy!].load > costOf(s) * 1.15)
  const recovering = (load.ratio ?? 1) < 1.3 && (sleep.recentAvg === undefined || sleep.recentAvg >= target - 0.5)
  if (over.length >= 3 && (compliance ?? 0) >= 0.8 && recovering) {
    const affected = upcoming(7).filter((s) => s.kind === 'easy' || s.kind === 'long')
    for (const s of affected) change(s, { factor: 1.1 }, 'Progressing: a little longer')
    if (affected.length)
      adjustments.push({
        rule: 'progress',
        message: `You did more than planned ${over.length} times recently and are recovering well, so easy and long sessions this week are 10% longer.`,
        sessionIds: affected.map((s) => s.id),
      })
  }

  // 9. Effort check: easy days drifting too hard, judged from heart rate.
  if (hr) {
    const cap = Math.round(hr.rest + 0.7 * (hr.max - hr.rest))
    const hot = doneRecent.filter((s) => {
      const a = analyses[s.completedBy!]
      return (s.kind === 'easy' || s.kind === 'recovery' || s.kind === 'long') && a.method.startsWith('hr') && a.intensity !== 'easy'
    })
    if (hot.length >= 2) {
      const affected = upcoming(7).filter((s) => s.kind === 'easy' || s.kind === 'recovery' || s.kind === 'long')
      for (const s of affected) s.notes.push(`Keep heart rate under ${cap}`)
      adjustments.push({
        rule: 'effort',
        message: `${hot.length} recent easy sessions spent too long above zone 2 (${cap} bpm). Slow down on easy days so the hard days can be hard.`,
        sessionIds: affected.map((s) => s.id),
      })
    }
  }

  return { sessions, analyses, hr, adjustments, load, sleep, compliance, readiness: readinessScore(load, sleep, target) }
}

function describeZones(a: WorkoutAnalysis): string {
  if (!a.zoneMinutes) return a.zone ? `, mostly zone ${a.zone}` : ''
  const hard = a.zoneMinutes[3] + a.zoneMinutes[4]
  return hard >= 5 ? `, ${hard} min in zone 4-5` : `, mostly zone ${a.zone}`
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
