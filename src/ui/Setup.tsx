import { useState } from 'react'
import { toDay } from '../domain/dates'
import type { Goal, Profile } from '../domain/types'
import { BasicsFields } from './setup/BasicsFields'
import { GoalFields } from './setup/GoalFields'
import { basicsValid, currentAge, defaultGoal, defaultProfile, finalizeGoal, goalValid, withRace } from './setup/model'
import { TrainingFields } from './setup/TrainingFields'

interface Props {
  profile: Profile
  goal?: Goal
  onSave: (profile: Profile, goal: Goal) => void
  onCancel: () => void
}

/** Edit profile and goal on one page, after onboarding. Saving rebuilds the plan. */
export function Setup({ profile, goal, onSave, onCancel }: Props) {
  const [today] = useState(() => toDay(new Date()))
  const [p, setP] = useState<Profile>(() => ({
    ...defaultProfile(),
    ...profile,
    ...(profile.age !== undefined ? { age: currentAge(profile, today), ageAsOf: today } : {}),
  }))
  const [g, setG] = useState<Goal>(() => withRace(goal ?? defaultGoal(today)))

  // Profiles from before onboarding asked for body basics can still be saved without them.
  const hadBasics = profile.heightCm !== undefined || profile.age !== undefined
  const valid = goalValid(g, today) && (hadBasics ? basicsValid(p) : p.name.trim().length > 0)

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSave(p, finalizeGoal(g))
      }}
    >
      <h1 className="page-title">Edit your plan</h1>
      <section className="card">
        <h2>Your goal</h2>
        <GoalFields value={g} today={today} onChange={setG} />
      </section>
      <section className="card">
        <h2>About you</h2>
        <BasicsFields value={p} today={today} onChange={setP} />
      </section>
      <section className="card">
        <h2>Your training</h2>
        <TrainingFields profile={p} goal={g} onProfile={setP} onGoal={setG} />
      </section>
      <div className="row">
        <button type="button" className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn" disabled={!valid}>
          Rebuild my plan
        </button>
      </div>
    </form>
  )
}
