import { daysBetween, formatDay, formatDuration, weekStart } from '../domain/dates'
import type { Plan, Workout } from '../domain/types'
import type { AdaptResult } from '../engine/adapt'
import { SessionCard } from './SessionCard'
import { SpriteTile } from './SpriteTile'

const PHASE_LABEL = { base: 'Base', build: 'Build', peak: 'Peak', taper: 'Taper', recovery: 'Recovery' } as const

export function PlanView({
  plan,
  result,
  workouts,
  today,
  onEdit,
}: {
  plan: Plan
  result: AdaptResult
  workouts: Workout[]
  today: string
  onEdit: () => void
}) {
  const byId = new Map(workouts.map((w) => [w.id, w]))
  const thisWeek = weekStart(today)
  const currentIdx = Math.max(0, plan.weeks.findIndex((w) => w.start === thisWeek))
  const past = result.sessions.filter((s) => s.date < today && s.kind !== 'race')
  const done = past.filter((s) => s.status === 'done').length
  const event = plan.goal.eventDate
  const daysLeft = event ? daysBetween(today, event) : undefined

  return (
    <div>
      <h1 className="page-title">Plan</h1>
      <p className="page-sub">
        Week {currentIdx + 1} of {plan.weeks.length}
        {daysLeft !== undefined && daysLeft >= 0 ? ` · ${daysLeft} days to go` : ''}
      </p>

      <section className="card">
        <div className="goal-card">
          <SpriteTile name={plan.goal.kind === 'race' ? 'trophy' : plan.goal.sports[0] ?? 'other'} size={56} />
          <div className="grow">
            <h2>{plan.goal.title || (plan.goal.kind === 'race' ? 'Race plan' : 'Fitness plan')}</h2>
            <p className="muted" style={{ marginTop: 2 }}>
              {event ? formatDay(event, { weekday: 'short', month: 'long', day: 'numeric' }) : `${plan.weeks.length}-week block`}
              {past.length > 0 ? ` · ${done} of ${past.length} sessions done` : ''}
            </p>
          </div>
        </div>
        <div className="phase-bar" aria-label="Plan phases">
          {plan.weeks.map((w) => (
            <span key={w.index} className={`${w.phase} ${w.index === currentIdx ? 'now' : ''}`} title={PHASE_LABEL[w.phase]} />
          ))}
        </div>
        <button className="link-btn" onClick={onEdit}>
          Change goal
        </button>
      </section>

      <div className="section stack">
        {plan.weeks
          .filter((w) => w.start >= weekStart(plan.createdAt))
          .map((w) => {
            const sessions = result.sessions.filter((s) => w.sessions.some((x) => x.id === s.id))
            const doneInWeek = sessions.filter((s) => s.status === 'done').length
            return (
              <details key={w.index} open={w.start === thisWeek} className="week">
                <summary>
                  <span className="wk">Week {w.index + 1}</span>
                  <span className={`pill phase ${w.phase}`}>{PHASE_LABEL[w.phase]}</span>
                  <span className="when">
                    {formatDay(w.start, { month: 'short', day: 'numeric' })} · {formatDuration(w.targetMinutes)}
                    {doneInWeek > 0 ? ` · ${doneInWeek}/${sessions.length}` : ''}
                  </span>
                </summary>
                <div className="stack">
                  {sessions.map((s) => (
                    <SessionCard key={s.id} session={s} workout={byId.get(s.completedBy ?? '')} />
                  ))}
                </div>
              </details>
            )
          })}
      </div>
    </div>
  )
}
