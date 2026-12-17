import { useState } from 'react'
import { formatDay, toDay } from '../domain/dates'
import { ALL_SPORTS, SPORTS } from '../domain/sports'
import type { SleepEntry, Sport, Workout } from '../domain/types'
import { ACCEPTED_FILES, importFile, workoutId } from '../importers'
import { PixelIcon } from '../pixel/PixelIcon'
import type { AnalyzedWorkout } from '../engine/adapt'
import { SpriteTile } from './SpriteTile'
import { LogIcon } from './TabIcons'
import { formatAnalysis, formatWorkoutStats } from './format'

interface Props {
  workouts: Workout[]
  analyses: Record<string, AnalyzedWorkout>
  sleep: SleepEntry[]
  onAdd: (w: Workout[]) => number
  onDelete: (id: string) => void
}

export function LogView({ workouts, analyses, sleep, onAdd, onDelete }: Props) {
  const [status, setStatus] = useState<{ ok: string[]; errors: string[] } | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    const ok: string[] = []
    const errors: string[] = []
    const parsed: Workout[] = []
    for (const f of Array.from(files)) {
      try {
        const ws = await importFile(f)
        parsed.push(...ws)
        ok.push(`${f.name}: ${ws.map((w) => SPORTS[w.sport].label).join(', ')}`)
      } catch (e) {
        errors.push(`${f.name}: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
    const added = onAdd(parsed)
    if (parsed.length > added) ok.push(`${parsed.length - added} already uploaded, skipped.`)
    setStatus({ ok, errors })
    setBusy(false)
  }

  return (
    <div>
      <h1 className="page-title">Log</h1>
      <p className="page-sub">Upload workouts and see your history.</p>
    <div className="stack">
      <section className="card upload">
        <h2>Upload workouts</h2>
        <p className="muted" style={{ marginTop: -4 }}>
          .fit, .gpx or .tcx from Garmin, Strava, Apple Watch exporters, Wahoo, Coros, Zwift and more. Pick several at once.
        </p>
        <label className={`dropzone ${busy ? 'busy' : ''}`}>
          <LogIcon />
          <span>{busy ? 'Reading…' : 'Choose files'}</span>
          <input
            type="file"
            accept={ACCEPTED_FILES}
            multiple
            onChange={(e) => {
              void handleFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
        {status && (
          <ul className="import-status">
            {status.ok.map((m) => (
              <li key={m} className="ok">
                {m}
              </li>
            ))}
            {status.errors.map((m) => (
              <li key={m} className="err">
                {m}
              </li>
            ))}
          </ul>
        )}
        <details className="help">
          <summary>Where do I get these files?</summary>
          <ul>
            <li>
              <b>Garmin Connect:</b> open an activity, ⚙ menu, Export Original (.fit) or Export to GPX/TCX.
            </li>
            <li>
              <b>Strava:</b> open an activity on the web, ⋯ menu, Export Original or Export GPX.
            </li>
            <li>
              <b>Apple Watch:</b> use an exporter app such as HealthFit or RunGap to save workouts as .fit.
            </li>
          </ul>
        </details>
      </section>

      <ManualEntry onAdd={(w) => onAdd([w])} />

      <section className="section stack">
        <div className="section-head">
          <h2>History</h2>
          <span className="fine">
            {workouts.length} {workouts.length === 1 ? 'workout' : 'workouts'}
          </span>
        </div>
        {workouts.length === 0 && <p className="muted">No workouts yet.</p>}
        {workouts.map((w) => (
          <article key={w.id} className="workout">
            <SpriteTile name={w.sport} size={48} title={w.sport} />
            <div>
              <h3>{w.name}</h3>
              <p className="muted">
                {formatDay(toDay(new Date(w.start)))} · {formatWorkoutStats(w)}
              </p>
              {analyses[w.id] && (
                <p className="analysis">
                  {analyses[w.id].unplanned && <span className="pill extra">Not in plan</span>}
                  {analyses[w.id].zone && <span className={`pill z${analyses[w.id].zone}`}>Zone {analyses[w.id].zone}</span>}{' '}
                  {formatAnalysis(analyses[w.id])}
                </p>
              )}
            </div>
            <button className="icon-btn" aria-label={`Delete ${w.name}`} onClick={() => onDelete(w.id)}>
              ✕
            </button>
          </article>
        ))}
      </section>

      {sleep.length > 0 && (
        <section className="card">
          <h2>
            <PixelIcon name="sleep" size={24} /> Sleep
          </h2>
          <ul className="sleep-list">
            {sleep.slice(0, 14).map((s) => (
              <li key={s.date}>
                <span>{formatDay(s.date)}</span>
                <span className="track">
                  <span className={`bar ${s.hours < 6.5 ? 'short' : ''}`} style={{ width: `${Math.min(100, (s.hours / 10) * 100)}%` }} />
                </span>
                <span>{s.hours}h</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
    </div>
  )
}

function ManualEntry({ onAdd }: { onAdd: (w: Workout) => void }) {
  const [open, setOpen] = useState(false)
  const [sport, setSport] = useState<Sport>('run')
  const [date, setDate] = useState(() => toDay(new Date()))
  const [minutes, setMinutes] = useState(45)
  const [km, setKm] = useState('')
  const [rpe, setRpe] = useState(5)

  if (!open)
    return (
      <button className="btn ghost" onClick={() => setOpen(true)}>
        + Log a workout by hand
      </button>
    )

  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault()
        const base = {
          sport,
          name: `${SPORTS[sport].label} (manual)`,
          start: new Date(`${date}T12:00:00`).toISOString(),
          durationSec: minutes * 60,
          distanceM: km ? Number(km) * 1000 : undefined,
          rpe,
          source: 'manual' as const,
        }
        onAdd({ ...base, id: workoutId(base) })
        setOpen(false)
      }}
    >
      <h2>Log a workout</h2>
      <div className="sport-picker">
        {ALL_SPORTS.map((s) => (
          <button key={s} type="button" className={sport === s ? 'on' : ''} onClick={() => setSport(s)}>
            <PixelIcon name={s} size={36} />
            {SPORTS[s].label}
          </button>
        ))}
      </div>
      <div className="row">
        <label>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Minutes
          <input type="number" min={1} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
        </label>
        <label>
          km
          <input type="number" step="0.1" min={0} value={km} placeholder="optional" onChange={(e) => setKm(e.target.value)} />
        </label>
      </div>
      <label>
        Effort: {rpe}/10
        <input type="range" min={1} max={10} value={rpe} onChange={(e) => setRpe(Number(e.target.value))} />
      </label>
      <div className="row">
        <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <button className="btn" type="submit">
          Save
        </button>
      </div>
    </form>
  )
}
