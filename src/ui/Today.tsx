import { useState } from 'react'
import { addDays, formatDay, formatDuration, parseDay, weekStart } from '../domain/dates'
import { SPORTS } from '../domain/sports'
import type { AdaptedSession, Profile, SleepEntry, Workout } from '../domain/types'
import type { AdaptResult } from '../engine/adapt'
import { SessionCard } from './SessionCard'
import { SpriteTile } from './SpriteTile'
import { formatWorkoutStats } from './format'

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

function greeting(name: string): string {
  const h = new Date().getHours()
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return name ? `${part}, ${name}` : part
}

export function Today({ today, profile, result, workouts, onSleep }: Props) {
  const todays = result.sessions.filter((s) => s.date === today)
  const next = result.sessions.filter((s) => s.date > today).slice(0, 3)
  const byId = new Map(workouts.map((w) => [w.id, w]))
  const lastNight = result.sleep.lastNight
  const [hours, setHours] = useState(lastNight?.hours ?? profile.sleepTargetHours)
  const [quality, setQuality] = useState(lastNight?.quality ?? 3)
  const r = result.readiness
  const level = r >= 70 ? '' : r >= 50 ? 'mid' : 'low'

  return (
    <div>
      <h1 className="page-title">{greeting(profile.name)}</h1>
      <p className="page-sub">{formatDay(today, { weekday: 'long', month: 'long', day: 'numeric' })}</p>

      <WeekStrip today={today} sessions={result.sessions} />

      <div className="stack">
        {todays.length ? (
          todays.map((s) => <TodayCard key={s.id} session={s} workout={byId.get(s.completedBy ?? '')} />)
        ) : (
          <section className="card today-card">
            <div className="top">
              <SpriteTile name="rest" size={72} />
              <div>
                <div className="eyebrow">Today</div>
                <h3>Rest day</h3>
              </div>
            </div>
            <p className="desc">Recovery is where fitness is built. A walk or some stretching is fine.</p>
          </section>
        )}

        <div className="metrics">
          <section className="card metric">
            <div className="label">Readiness</div>
            <div className="num">
              {r}
              <small>/100</small>
            </div>
            <div className={`meter ${level}`}>
              <span style={{ width: `${r}%` }} />
            </div>
            <div className="fine">{readinessLabel(r)}</div>
          </section>
          <section className="card metric">
            <div className="label">Training load</div>
            {result.load.ratio !== undefined ? (
              <>
                <div className="num">
                  {Math.round(result.load.ratio * 100)}
                  <small>%</small>
                </div>
                <div className={`meter ${result.load.ratio > 1.5 ? 'low' : result.load.ratio > 1.3 ? 'mid' : ''}`}>
                  <span style={{ width: `${Math.min(100, (result.load.ratio / 2) * 100)}%` }} />
                </div>
                <div className="fine">of your 4-week average</div>
              </>
            ) : (
              <>
                <div className="num">–</div>
                <div className="fine">Unlocks after 3 weeks of uploads</div>
              </>
            )}
          </section>
        </div>

        {(result.load.fitness > 0 || result.hr?.estimated) && (
          <section className="card">
            {result.load.fitness > 0 && (
              <div className="stats">
                <span>
                  Fitness <b>{Math.round(result.load.fitness)}</b>
                </span>
                <span>
                  Fatigue <b>{Math.round(result.load.fatigue)}</b>
                </span>
                <span>
                  Form{' '}
                  <b>
                    {result.load.form > 0 ? '+' : ''}
                    {Math.round(result.load.form)}
                  </b>
                </span>
              </div>
            )}
            {result.hr?.estimated && (
              <p className="fine form-line">
                Using {result.hr.max} bpm as your max heart rate, taken from your uploads. Set yours in your profile for sharper analysis.
              </p>
            )}
          </section>
        )}

        {result.adjustments.length > 0 && (
          <section className="card coach">
            <h2>Coach notes</h2>
            <ul>
              {result.adjustments.map((a, i) => (
                <li key={i} className={a.rule}>
                  {a.message}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="card">
          <h2>Last night's sleep</h2>
          <form
            className="sleep-form"
            onSubmit={(e) => {
              e.preventDefault()
              onSleep({ date: today, hours, quality })
            }}
          >
            <label>
              Hours
              <input
                id="sleep-hours"
                type="number"
                inputMode="decimal"
                min={0}
                max={14}
                step={0.25}
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
              />
            </label>
            <label>
              How rested (1-5)
              <input
                id="sleep-quality"
                type="number"
                inputMode="numeric"
                min={1}
                max={5}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
              />
            </label>
            <button className="btn small" type="submit">
              {lastNight ? 'Update' : 'Save'}
            </button>
          </form>
          {!lastNight && <p className="fine" style={{ marginTop: 10 }}>Today's session adapts to how you slept.</p>}
        </section>
      </div>

      {next.length > 0 && (
        <div className="section">
          <div className="section-head">
            <h2>Coming up</h2>
          </div>
          <div className="stack">
            {next.map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function TodayCard({ session: s, workout }: { session: AdaptedSession; workout?: Workout }) {
  return (
    <section className="card today-card">
      <div className="top">
        <SpriteTile name={s.kind === 'race' ? 'trophy' : s.sport} size={72} title={s.sport} />
        <div>
          <div className="eyebrow">{s.status === 'done' ? 'Done today' : `Today · ${SPORTS[s.sport].label}`}</div>
          <h3>{s.title}</h3>
          <div className="stats">
            {s.durationMin > 0 && (
              <span>
                <b>{formatDuration(s.durationMin)}</b>
              </span>
            )}
            {s.kind !== 'race' && <span>Zone {s.zone}</span>}
          </div>
        </div>
      </div>
      {s.original && (
        <p className="was" style={{ marginTop: 12 }}>
          Planned: {s.original.title}, {formatDuration(s.original.durationMin)}
        </p>
      )}
      {s.notes.length > 0 && (
        <ul className="notes">
          {s.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <p className="desc">{workout ? `✓ ${formatWorkoutStats(workout)}` : s.description}</p>
    </section>
  )
}

function WeekStrip({ today, sessions }: { today: string; sessions: AdaptedSession[] }) {
  const monday = weekStart(today)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  return (
    <div className="week-strip" aria-label="This week">
      {days.map((d) => {
        const s = sessions.find((x) => x.date === d)
        return (
          <div key={d} className={`day ${d === today ? 'today' : ''}`}>
            <span>{parseDay(d).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
            <b>{parseDay(d).getDate()}</b>
            <span className={`dot ${s?.status ?? ''}`} />
          </div>
        )
      })}
    </div>
  )
}
