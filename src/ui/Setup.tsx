import { useState } from 'react'
import { addDays, toDay } from '../domain/dates'
import { SPORTS } from '../domain/sports'
import type { Experience, Goal, Profile, Sport } from '../domain/types'
import { PixelIcon } from '../pixel/PixelIcon'

const GOAL_SPORTS: Sport[] = ['run', 'bike', 'swim', 'row', 'hike', 'walk', 'ski']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

interface Props {
  profile?: Profile
  goal?: Goal
  onSave: (profile: Profile, goal: Goal) => void
  onCancel?: () => void
}

/** Profile and goal form. Saving it (re)generates the plan. */
export function Setup({ profile, goal, onSave, onCancel }: Props) {
  const [today] = useState(() => toDay(new Date()))
  const [p, setP] = useState<Profile>(
    profile ?? {
      name: '',
      experience: 'intermediate',
      weeklyHours: 4,
      daysPerWeek: 4,
      longDay: 6,
      sleepTargetHours: 8,
    },
  )
  const [g, setG] = useState<Goal>(
    goal ?? {
      kind: 'race',
      sports: ['run'],
      title: '',
      eventDate: addDays(today, 7 * 12),
      eventDistanceKm: 21.1,
      weeks: 12,
      includeStrength: true,
    },
  )

  const toggleSport = (s: Sport) =>
    setG((g) => ({ ...g, sports: g.sports.includes(s) ? g.sports.filter((x) => x !== s) : [...g.sports, s] }))

  const valid = g.sports.length > 0 && (g.kind === 'fitness' || (g.eventDate && g.eventDate > today))

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSave(p, g)
      }}
    >
      <section className="card">
        <h2>Your goal</h2>
        <div className="segmented">
          <button type="button" className={g.kind === 'race' ? 'on' : ''} onClick={() => setG({ ...g, kind: 'race' })}>
            <PixelIcon name="trophy" size={24} /> An event
          </button>
          <button
            type="button"
            className={g.kind === 'fitness' ? 'on' : ''}
            onClick={() => setG({ ...g, kind: 'fitness' })}
          >
            <PixelIcon name="other" size={24} /> Get fitter
          </button>
        </div>

        <label>
          What is it?
          <input
            value={g.title}
            placeholder={g.kind === 'race' ? 'Half marathon under 1:45' : 'Ride 100 km by summer'}
            onChange={(e) => setG({ ...g, title: e.target.value })}
          />
        </label>

        <fieldset>
          <legend>Sports to train</legend>
          <div className="sport-picker">
            {GOAL_SPORTS.map((s) => (
              <button
                key={s}
                type="button"
                className={g.sports.includes(s) ? 'on' : ''}
                aria-pressed={g.sports.includes(s)}
                onClick={() => toggleSport(s)}
              >
                <PixelIcon name={s} size={40} />
                {SPORTS[s].label}
              </button>
            ))}
          </div>
        </fieldset>

        {g.kind === 'race' ? (
          <div className="row">
            <label>
              Event date
              <input
                type="date"
                min={addDays(today, 14)}
                value={g.eventDate ?? ''}
                onChange={(e) => setG({ ...g, eventDate: e.target.value })}
              />
            </label>
            <label>
              Distance (km)
              <input
                type="number"
                min={0}
                step="0.1"
                value={g.eventDistanceKm ?? ''}
                onChange={(e) => setG({ ...g, eventDistanceKm: e.target.value ? Number(e.target.value) : undefined })}
              />
            </label>
          </div>
        ) : (
          <label>
            Plan length <span className="value">{g.weeks} weeks</span>
            <input
              type="range"
              min={4}
              max={24}
              value={g.weeks ?? 12}
              onChange={(e) => setG({ ...g, weeks: Number(e.target.value) })}
            />
          </label>
        )}

        <label className="check">
          <input
            type="checkbox"
            checked={g.includeStrength}
            onChange={(e) => setG({ ...g, includeStrength: e.target.checked })}
          />
          Add a weekly strength session
        </label>
      </section>

      <section className="card">
        <h2>About you</h2>
        <label>
          Name
          <input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />
        </label>
        <label>
          Experience
          <select value={p.experience} onChange={(e) => setP({ ...p, experience: e.target.value as Experience })}>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </label>
        <label>
          Training now <span className="value">{p.weeklyHours} h/week</span>
          <input
            type="range"
            min={1}
            max={15}
            step={0.5}
            value={p.weeklyHours}
            onChange={(e) => setP({ ...p, weeklyHours: Number(e.target.value) })}
          />
        </label>
        <label>
          Days you can train <span className="value">{p.daysPerWeek} per week</span>
          <input
            type="range"
            min={2}
            max={7}
            value={p.daysPerWeek}
            onChange={(e) => setP({ ...p, daysPerWeek: Number(e.target.value) })}
          />
        </label>
        <label>
          Long session day
          <select value={p.longDay} onChange={(e) => setP({ ...p, longDay: Number(e.target.value) })}>
            {DAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <div className="row">
          <label>
            Max HR
            <input
              type="number"
              placeholder="optional"
              value={p.maxHr ?? ''}
              onChange={(e) => setP({ ...p, maxHr: e.target.value ? Number(e.target.value) : undefined })}
            />
          </label>
          <label>
            Resting HR
            <input
              type="number"
              placeholder="optional"
              value={p.restingHr ?? ''}
              onChange={(e) => setP({ ...p, restingHr: e.target.value ? Number(e.target.value) : undefined })}
            />
          </label>
        </div>
        <label>
          Sleep target <span className="value">{p.sleepTargetHours} h</span>
          <input
            type="range"
            min={6}
            max={10}
            step={0.5}
            value={p.sleepTargetHours}
            onChange={(e) => setP({ ...p, sleepTargetHours: Number(e.target.value) })}
          />
        </label>
      </section>

      <div className="row">
        {onCancel && (
          <button type="button" className="btn ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn" disabled={!valid}>
          {goal ? 'Rebuild my plan' : 'Build my plan'}
        </button>
      </div>
    </form>
  )
}
