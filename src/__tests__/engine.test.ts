import { describe, expect, it } from 'vitest'
import { addDays, dayOfWeek, weekStart } from '../domain/dates'
import type { Goal, Profile, SleepEntry, Workout } from '../domain/types'
import { adaptPlan } from '../engine/adapt'
import { generatePlan, phasesFor, trainingDays, weeklyMinutes } from '../engine/planner'

const TODAY = '2026-12-14' // a Monday

const profile: Profile = {
  name: 'Test',
  experience: 'intermediate',
  weeklyHours: 4,
  daysPerWeek: 4,
  longDay: 6,
  sleepTargetHours: 8,
  maxHr: 190,
  restingHr: 55,
}

const halfMarathon: Goal = {
  kind: 'race',
  sports: ['run'],
  title: 'Half marathon',
  eventDate: addDays(TODAY, 7 * 12 - 2), // a Saturday, 12 weeks out
  eventDistanceKm: 21.1,
  includeStrength: true,
}

const workout = (day: string, sport: Workout['sport'], minutes: number, extra: Partial<Workout> = {}): Workout => ({
  id: `${day}-${sport}-${minutes}`,
  sport,
  name: sport,
  start: `${day}T08:00:00`,
  durationSec: minutes * 60,
  source: 'manual',
  ...extra,
})

describe('planner', () => {
  it('builds base → build → peak → taper for a race', () => {
    const phases = phasesFor(halfMarathon, weekStart(TODAY))
    expect(phases).toHaveLength(12)
    expect(phases[0]).toBe('base')
    expect(phases.slice(-2)).toEqual(['taper', 'taper'])
    expect(phases).toContain('build')
    expect(phases).toContain('peak')
    expect(phases).toContain('recovery')
  })

  it('grows volume gently, never past the cap, and tapers', () => {
    const phases = phasesFor(halfMarathon, weekStart(TODAY))
    const mins = weeklyMinutes(profile, phases)
    expect(mins[0]).toBe(240)
    expect(Math.max(...mins)).toBeLessThanOrEqual(240 * 1.75)
    expect(mins[mins.length - 1]).toBeLessThan(mins[mins.length - 3])
    for (let i = 1; i < mins.length; i++) if ((phases[i] === 'base' || phases[i] === 'build') && phases[i - 1] !== 'recovery') expect(mins[i] / mins[i - 1]).toBeLessThan(1.5)
  })

  it('spreads training days and keeps the long day', () => {
    const days = trainingDays(4, 6)
    expect(days).toHaveLength(4)
    expect(days).toContain(6)
    expect(new Set(days).size).toBe(4)
  })

  it('creates sessions on the right days with one long session per week', () => {
    const plan = generatePlan(profile, halfMarathon, TODAY)
    for (const week of plan.weeks.slice(0, -1)) {
      expect(week.sessions.filter((s) => s.kind === 'long')).toHaveLength(1)
      expect(week.sessions.find((s) => s.kind === 'long')!.date).toSatisfy((d: string) => dayOfWeek(d) === 6)
      expect(week.sessions.filter((s) => s.kind === 'strength')).toHaveLength(1)
    }
    const race = plan.weeks.at(-1)!.sessions.find((s) => s.kind === 'race')
    expect(race?.date).toBe(halfMarathon.eventDate)
    expect(plan.weeks.at(-1)!.sessions.some((s) => s.date > halfMarathon.eventDate!)).toBe(false)
  })

  it('rotates sports for a triathlon and gives the long day to the bike', () => {
    const plan = generatePlan({ ...profile, daysPerWeek: 6 }, { ...halfMarathon, sports: ['swim', 'bike', 'run'] }, TODAY)
    const sports = new Set(plan.weeks[1].sessions.map((s) => s.sport))
    expect(sports).toEqual(new Set(['swim', 'bike', 'run', 'strength']))
    expect(plan.weeks[1].sessions.find((s) => s.kind === 'long')!.sport).toBe('bike')
  })
})

describe('adaptation', () => {
  const plan = generatePlan(profile, halfMarathon, TODAY)
  const sessions = plan.weeks.flatMap((w) => w.sessions)

  it('marks sessions done when a matching workout is uploaded, missed otherwise', () => {
    const later = addDays(TODAY, 8)
    const past = sessions.filter((s) => s.date < later)
    const first = past[0]
    const r = adaptPlan(plan, [workout(first.date, first.sport, first.durationMin)], [], profile, later)
    const byId = new Map(r.sessions.map((s) => [s.id, s]))
    expect(byId.get(first.id)!.status).toBe('done')
    expect(byId.get(past[1].id)!.status).toBe('missed')
  })

  it('tones down today after a short night', () => {
    const hardDay = sessions.find((s) => s.kind === 'long')!
    const sleep: SleepEntry[] = [{ date: hardDay.date, hours: 5 }]
    const r = adaptPlan(plan, [], sleep, profile, hardDay.date)
    const s = r.sessions.find((x) => x.id === hardDay.id)!
    expect(s.kind).toBe('easy')
    expect(s.durationMin).toBeLessThan(hardDay.durationMin)
    expect(s.original?.kind).toBe('long')
    expect(r.adjustments.some((a) => a.rule === 'sleep')).toBe(true)
    expect(r.readiness).toBeLessThan(60)
  })

  it('swaps hard sessions for easy ones after several short nights', () => {
    const q = sessions.find((s) => s.kind === 'tempo' || s.kind === 'intervals')!
    const day = addDays(q.date, -1)
    const sleep: SleepEntry[] = [0, 1, 2].map((i) => ({ date: addDays(day, -i), hours: 6 }))
    const r = adaptPlan(plan, [], sleep, profile, day)
    expect(r.sessions.find((x) => x.id === q.id)!.kind).toBe('easy')
  })

  it('backs off after a big jump in training load', () => {
    const day = addDays(TODAY, 30)
    const history: Workout[] = []
    for (let i = 28; i >= 7; i -= 2) history.push(workout(addDays(day, -i), 'run', 40))
    for (let i = 6; i >= 0; i--) history.push(workout(addDays(day, -i), 'run', 90))
    const r = adaptPlan(plan, history, [], profile, day)
    expect(r.load.ratio).toBeGreaterThan(1.5)
    const load = r.adjustments.find((a) => a.rule === 'load')
    expect(load).toBeDefined()
    for (const id of load!.sessionIds) {
      const s = r.sessions.find((x) => x.id === id)!
      expect(['tempo', 'intervals']).not.toContain(s.kind)
    }
  })

  it('eases back in after missing most sessions', () => {
    const r = adaptPlan(plan, [], [], profile, addDays(TODAY, 15))
    expect(r.compliance).toBe(0)
    expect(r.adjustments.some((a) => a.rule === 'compliance')).toBe(true)
  })

  it('adds a little volume when consistently doing more than planned', () => {
    const day = addDays(TODAY, 15)
    const past = sessions.filter((s) => s.date < day && s.date >= addDays(day, -14))
    const done = past.map((s) => workout(s.date, s.sport, Math.round(s.durationMin * 1.3) + 5))
    const r = adaptPlan(plan, done, [], profile, day)
    expect(r.adjustments.some((a) => a.rule === 'progress')).toBe(true)
  })

  it('flags easy days run too hard when max HR is known', () => {
    const day = addDays(TODAY, 10)
    const easy = sessions.filter((s) => s.date < day && (s.kind === 'easy' || s.kind === 'long' || s.kind === 'recovery'))
    const done = easy.map((s) => workout(s.date, s.sport, s.durationMin, { avgHr: 172 }))
    const r = adaptPlan(plan, done, [], profile, day)
    expect(r.adjustments.some((a) => a.rule === 'effort')).toBe(true)
  })

  it('never mutates the base plan', () => {
    const before = JSON.stringify(plan)
    adaptPlan(plan, [], [{ date: TODAY, hours: 4 }], profile, TODAY)
    expect(JSON.stringify(plan)).toBe(before)
  })
})
