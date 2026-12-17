import { formatDay, formatDuration } from '../domain/dates'
import type { AdaptedSession, Workout } from '../domain/types'
import { SpriteTile } from './SpriteTile'
import { formatWorkoutStats } from './format'

const STATUS_LABEL = { done: 'Done', missed: 'Missed', today: 'Today', planned: '' } as const

/** One planned session as a compact row. */
export function SessionCard({
  session,
  workout,
  showDate = true,
}: {
  session: AdaptedSession
  workout?: Workout
  showDate?: boolean
}) {
  const s = session
  return (
    <article className={`session ${s.status} kind-${s.kind}`}>
      <SpriteTile name={s.kind === 'race' ? 'trophy' : s.sport} size={48} title={s.sport} />
      <div className="session-body">
        <div className="meta">
          {showDate && <span>{formatDay(s.date)}</span>}
          {STATUS_LABEL[s.status] && <span className={`pill ${s.status}`}>{STATUS_LABEL[s.status]}</span>}
          {s.kind !== 'race' && <span className={`pill z${s.zone}`}>Zone {s.zone}</span>}
        </div>
        <h3>
          {s.title}
          {s.durationMin > 0 && <span className="dur"> · {formatDuration(s.durationMin)}</span>}
        </h3>
        {s.original && (
          <p className="was">
            {s.original.title}, {formatDuration(s.original.durationMin)}
          </p>
        )}
        {s.status !== 'done' && <p className="desc">{s.description}</p>}
        {s.notes.length > 0 && (
          <ul className="notes">
            {s.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
        {workout && <p className="did">✓ {formatWorkoutStats(workout)}</p>}
      </div>
    </article>
  )
}
