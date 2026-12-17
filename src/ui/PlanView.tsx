import { formatDay, formatDuration, weekStart } from '../domain/dates'
import type { Plan, Workout } from '../domain/types'
import type { AdaptResult } from '../engine/adapt'
import { SessionCard } from './SessionCard'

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
  return (
    <div className="stack">
      <section className="card">
        <h2>{plan.goal.title || (plan.goal.kind === 'race' ? 'Race plan' : 'Fitness plan')}</h2>
        <p className="muted">
          {plan.weeks.length} weeks
          {plan.goal.eventDate ? `, event on ${formatDay(plan.goal.eventDate)}` : ''}.
        </p>
        <button className="btn ghost small" onClick={onEdit}>
          Change goal
        </button>
      </section>
      {plan.weeks
        .filter((w) => w.start >= weekStart(plan.createdAt))
        .map((w) => {
          const sessions = result.sessions.filter((s) => w.sessions.some((x) => x.id === s.id))
          const done = sessions.filter((s) => s.status === 'done').length
          return (
            <details key={w.index} open={w.start === thisWeek} className={`week phase-${w.phase}`}>
              <summary>
                <span className="wk">W{w.index + 1}</span>
                <span className={`badge phase ${w.phase}`}>{PHASE_LABEL[w.phase]}</span>
                <span>{formatDay(w.start, { month: 'short', day: 'numeric' })}</span>
                <span className="muted">
                  {formatDuration(w.targetMinutes)}
                  {done > 0 ? ` · ${done}/${sessions.length} done` : ''}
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
  )
}
