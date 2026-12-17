import { useState } from 'react'
import { addDays, formatDay } from '../domain/dates'
import type { Profile, SleepEntry, Workout } from '../domain/types'
import type { AdaptResult } from '../engine/adapt'
import { PixelIcon } from '../pixel/PixelIcon'
import { SessionCard } from './SessionCard'

interface Props {
  today: string
  profile: Profile
  result: AdaptResult
  workouts: Workout[]
  onSleep: (entry: SleepEntry) => void
}

function readinessLabel(score: number): string {
  if (score >= 85) return 'Fully charged'
  if (score >= 70) return 'Good to go'
  if (score >= 50) return 'Take it steady'
  return 'Go easy today'
}

export function Today({ today, profile, result, workouts, onSleep }: Props) {
  const todays = result.sessions.filter((s) => s.date === today)
  const next = result.sessions.filter((s) => s.date > today).slice(0, 3)
  const byId = new Map(workouts.map((w) => [w.id, w]))
  const lastNight = result.sleep.lastNight
  const [hours, setHours] = useState(lastNight?.hours ?? profile.sleepTargetHours)
  const [quality, setQuality] = useState(lastNight?.quality ?? 3)
  const blocks = Math.round(result.readiness / 10)

  return (
    <div className="stack">
      <section className="card readiness">
        <h2>Readiness</h2>
        <div className="meter" aria-label={`Readiness ${result.readiness} out of 100`}>
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className={i < blocks ? (blocks <= 4 ? 'on low' : blocks <= 6 ? 'on mid' : 'on') : ''} />
          ))}
        </div>
        <p className="big-num">
          {result.readiness} <small>{readinessLabel(result.readiness)}</small>
        </p>
        <p className="muted">
          {result.load.ratio !== undefined
            ? `This week's load is ${Math.round(result.load.ratio * 100)}% of your 4-week average.`
            : 'Upload a few weeks of workouts to unlock load tracking.'}
        </p>
        {result.load.fitness > 0 && (
          <p className="muted fitness">
            Fitness {Math.round(result.load.fitness)} · Fatigue {Math.round(result.load.fatigue)} · Form{' '}
            {result.load.form > 0 ? '+' : ''}
            {Math.round(result.load.form)}
          </p>
        )}
        {result.hr?.estimated && (
          <p className="muted">Using {result.hr.max} bpm as max HR from your uploads. Set yours in settings for sharper analysis.</p>
        )}
      </section>

      <section className="stack">
        <h2 className="section-title">{formatDay(today, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
        {todays.length ? (
          todays.map((s) => <SessionCard key={s.id} session={s} workout={byId.get(s.completedBy ?? '')} big showDate={false} />)
        ) : (
          <article className="session big rest">
            <PixelIcon name="rest" size={96} />
            <div className="session-body">
              <h3>Rest day</h3>
              <p className="desc">Recovery is where the fitness is built. A walk or some stretching is fine.</p>
            </div>
          </article>
        )}
      </section>

      {result.adjustments.length > 0 && (
        <section className="card coach">
          <h2>Coach notes</h2>
          <ul>
            {result.adjustments.map((a, i) => (
              <li key={i} className={`adj ${a.rule}`}>
                {a.message}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card sleep">
        <h2>
          <PixelIcon name="sleep" size={24} /> Last night
        </h2>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            onSleep({ date: today, hours, quality })
          }}
        >
          <label>
            Hours
            <input
              type="number"
              min={0}
              max={14}
              step={0.25}
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
            />
          </label>
          <label>
            Rested (1-5)
            <input type="number" min={1} max={5} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
          </label>
          <button className="btn small" type="submit">
            {lastNight ? 'Update' : 'Save'}
          </button>
        </form>
        {!lastNight && <p className="muted">Log your sleep and today's session adapts to it.</p>}
      </section>

      {next.length > 0 && (
        <section className="stack">
          <h2 className="section-title">Coming up</h2>
          {next.map((s) => (
            <SessionCard key={s.id} session={s} />
          ))}
          {next[0].date > addDays(today, 3) && <p className="muted">Nothing else in the next few days.</p>}
        </section>
      )}
    </div>
  )
}
