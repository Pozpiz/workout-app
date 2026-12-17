import { formatDay, formatDuration } from '../domain/dates'
import type { AdaptedSession, Workout } from '../domain/types'
import { PixelIcon } from '../pixel/PixelIcon'
import { formatWorkoutStats } from './format'

const STATUS_LABEL = { done: 'Done', missed: 'Missed', today: 'Today', planned: '' } as const

export function SessionCard({
  session,
  workout,
  big = false,
  showDate = true,
}: {
  session: AdaptedSession
  workout?: Workout
  big?: boolean
  showDate?: boolean
}) {
  const s = session
  return (
    <article className={`session ${s.status} ${big ? 'big' : ''} kind-${s.kind}`}>
      <PixelIcon name={s.kind === 'race' ? 'trophy' : s.sport} size={big ? 96 : 40} title={s.sport} />
      <div className="session-body">
        <header>
          {showDate && <span className="date">{formatDay(s.date)}</span>}
          {STATUS_LABEL[s.status] && <span className={`badge ${s.status}`}>{STATUS_LABEL[s.status]}</span>}
          <span className={`badge zone z${s.zone}`}>Z{s.zone}</span>
        </header>
        <h3>
          {s.title}
          {s.durationMin > 0 && <span className="dur"> · {formatDuration(s.durationMin)}</span>}
        </h3>
        {s.original && (
          <p className="was">
            was: {s.original.title}, {formatDuration(s.original.durationMin)}
          </p>
        )}
        {(big || s.status !== 'done') && <p className="desc">{s.description}</p>}
        {s.notes.length > 0 && (
          <ul className="notes">
            {s.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
        {workout && <p className="did">Did: {formatWorkoutStats(workout)}</p>}
      </div>
    </article>
  )
}
