import { addDays } from '../../domain/dates'
import { defaultRaceTitle, RACE_TYPE_ORDER, RACE_TYPES } from '../../domain/races'
import { SPORTS } from '../../domain/sports'
import type { Goal, Sport } from '../../domain/types'
import { PixelIcon } from '../../pixel/PixelIcon'
import { MIN_DAYS_TO_RACE, setRaceDistance, setRaceType, withRace } from './model'

const GOAL_SPORTS: Sport[] = ['run', 'bike', 'swim', 'row', 'hike', 'walk', 'ski']

interface Props {
  value: Goal
  today: string
  onChange: (g: Goal) => void
}

/** Race or fitness goal. For a race: type, distance, name, date and place. */
export function GoalFields({ value, today, onChange }: Props) {
  const g = withRace(value)
  const race = g.race
  const toggleSport = (s: Sport) =>
    onChange({ ...g, sports: g.sports.includes(s) ? g.sports.filter((x) => x !== s) : [...g.sports, s] })

  const sportPicker = (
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
  )

  return (
    <>
      <div className="segmented">
        <button
          type="button"
          className={g.kind === 'race' ? 'on' : ''}
          onClick={() => onChange(withRace({ ...g, kind: 'race', race: g.race }))}
        >
          <PixelIcon name="trophy" size={24} /> A race
        </button>
        <button type="button" className={g.kind === 'fitness' ? 'on' : ''} onClick={() => onChange({ ...g, kind: 'fitness' })}>
          <PixelIcon name="other" size={24} /> Get fitter
        </button>
      </div>

      {g.kind === 'race' && race ? (
        <>
          <fieldset>
            <legend>What kind of race?</legend>
            <div className="sport-picker">
              {RACE_TYPE_ORDER.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={race.type === t ? 'on' : ''}
                  aria-pressed={race.type === t}
                  onClick={() => onChange(setRaceType(g, t))}
                >
                  <PixelIcon name={RACE_TYPES[t].icon} size={40} />
                  {RACE_TYPES[t].label}
                </button>
              ))}
            </div>
          </fieldset>

          {race.type === 'other' && sportPicker}

          <fieldset>
            <legend>Distance</legend>
            <div className="chips">
              {[...RACE_TYPES[race.type].distances, { id: 'custom', label: 'Custom', km: 0, detail: undefined }].map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={race.distanceId === d.id ? 'on' : ''}
                  aria-pressed={race.distanceId === d.id}
                  onClick={() => onChange(setRaceDistance(g, d.id))}
                >
                  {d.label}
                  {d.detail && <small>{d.detail}</small>}
                </button>
              ))}
            </div>
          </fieldset>

          {race.distanceId === 'custom' && (
            <label>
              Distance (km)
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                value={g.eventDistanceKm ?? ''}
                onChange={(e) => onChange({ ...g, eventDistanceKm: e.target.value ? Number(e.target.value) : undefined })}
              />
            </label>
          )}

          <label>
            Race name
            <input
              value={race.name}
              placeholder={defaultRaceTitle(race.type, race.distanceId)}
              onChange={(e) => onChange({ ...g, race: { ...race, name: e.target.value } })}
            />
          </label>

          <div className="row">
            <label>
              Race date
              <input
                type="date"
                min={addDays(today, MIN_DAYS_TO_RACE)}
                value={g.eventDate ?? ''}
                onChange={(e) => onChange({ ...g, eventDate: e.target.value })}
              />
            </label>
            <label>
              Where (optional)
              <input
                value={race.location ?? ''}
                placeholder="City"
                onChange={(e) => onChange({ ...g, race: { ...race, location: e.target.value } })}
              />
            </label>
          </div>
          <p className="muted">Race search is on the way. For now, enter your race by hand.</p>
        </>
      ) : (
        <>
          <label>
            What is it?
            <input
              value={g.title}
              placeholder="Ride 100 km by summer"
              onChange={(e) => onChange({ ...g, title: e.target.value })}
            />
          </label>
          {sportPicker}
          <label>
            Plan length: {g.weeks ?? 12} weeks
            <input
              type="range"
              min={4}
              max={24}
              value={g.weeks ?? 12}
              onChange={(e) => onChange({ ...g, weeks: Number(e.target.value) })}
            />
          </label>
        </>
      )}
    </>
  )
}
