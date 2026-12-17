import type { Experience, Goal, Profile } from '../../domain/types'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

interface Props {
  profile: Profile
  goal: Goal
  onProfile: (p: Profile) => void
  onGoal: (g: Goal) => void
}

/** How you train today and what the plan can fit around. */
export function TrainingFields({ profile: p, goal: g, onProfile, onGoal }: Props) {
  return (
    <>
      <label>
        Experience
        <select value={p.experience} onChange={(e) => onProfile({ ...p, experience: e.target.value as Experience })}>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
      </label>
      <label>
        Training now: {p.weeklyHours} h/week
        <input
          type="range"
          min={1}
          max={15}
          step={0.5}
          value={p.weeklyHours}
          onChange={(e) => onProfile({ ...p, weeklyHours: Number(e.target.value) })}
        />
      </label>
      <label>
        Days you can train: {p.daysPerWeek}
        <input
          type="range"
          min={2}
          max={7}
          value={p.daysPerWeek}
          onChange={(e) => onProfile({ ...p, daysPerWeek: Number(e.target.value) })}
        />
      </label>
      <label>
        Long session day
        <select value={p.longDay} onChange={(e) => onProfile({ ...p, longDay: Number(e.target.value) })}>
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
            onChange={(e) => onProfile({ ...p, maxHr: e.target.value ? Number(e.target.value) : undefined })}
          />
        </label>
        <label>
          Resting HR
          <input
            type="number"
            placeholder="optional"
            value={p.restingHr ?? ''}
            onChange={(e) => onProfile({ ...p, restingHr: e.target.value ? Number(e.target.value) : undefined })}
          />
        </label>
      </div>
      <label>
        Sleep target: {p.sleepTargetHours} h
        <input
          type="range"
          min={6}
          max={10}
          step={0.5}
          value={p.sleepTargetHours}
          onChange={(e) => onProfile({ ...p, sleepTargetHours: Number(e.target.value) })}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={g.includeStrength}
          onChange={(e) => onGoal({ ...g, includeStrength: e.target.checked })}
        />
        Add a weekly strength session
      </label>
    </>
  )
}
