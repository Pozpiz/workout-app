import { useState } from 'react'
import { daysBetween, toDay } from '../domain/dates'
import type { Goal, Profile } from '../domain/types'
import { PixelIcon } from '../pixel/PixelIcon'
import { BasicsFields } from './setup/BasicsFields'
import { GoalFields } from './setup/GoalFields'
import { basicsValid, defaultGoal, defaultProfile, finalizeGoal, goalValid, MIN_DAYS_TO_RACE } from './setup/model'
import { TrainingFields } from './setup/TrainingFields'

interface Props {
  name: string
  /** Data saved before onboarding existed, so returning users are not asked twice. */
  profile?: Profile
  goal?: Goal
  onDone: (profile: Profile, goal: Goal) => void
}

const STEPS = [
  { title: 'About you', intro: 'A few basics so your plan fits your body.' },
  { title: 'Your goal', intro: 'Training for a race? Tell us which one and when.' },
  { title: 'Your training', intro: 'How you train today, so week one is the right size.' },
] as const

/** First-run setup after creating an account: basics, goal, then training. */
export function Onboarding({ name, profile, goal, onDone }: Props) {
  const [today] = useState(() => toDay(new Date()))
  const [step, setStep] = useState(0)
  const [p, setP] = useState<Profile>(() => ({ ...defaultProfile(name), ...profile }))
  const [g, setG] = useState<Goal>(() => goal ?? defaultGoal(today))

  const stepValid = [basicsValid(p), goalValid(g, today), true][step]
  const last = step === STEPS.length - 1
  const raceTooSoon = g.kind === 'race' && !!g.eventDate && daysBetween(today, g.eventDate) < MIN_DAYS_TO_RACE

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (!stepValid) return
        if (last) onDone(p, finalizeGoal(g))
        else setStep(step + 1)
      }}
    >
      <ol className="steps" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => (
          <li key={s.title} className={i === step ? 'on' : i < step ? 'done' : ''}>
            {s.title}
          </li>
        ))}
      </ol>

      <section className="card">
        <h2>
          {step === 1 ? <PixelIcon name="trophy" size={24} /> : <PixelIcon name={step === 0 ? 'run' : 'strength'} size={24} />}
          {STEPS[step].title}
        </h2>
        <p className="muted">{STEPS[step].intro}</p>
        {step === 0 && <BasicsFields value={p} today={today} onChange={setP} />}
        {step === 1 && <GoalFields value={g} today={today} onChange={setG} />}
        {step === 2 && <TrainingFields profile={p} goal={g} onProfile={setP} onGoal={setG} />}
        {step === 1 && raceTooSoon && <p className="form-error">Pick a race date at least two weeks away.</p>}
      </section>

      <div className="row">
        {step > 0 && (
          <button type="button" className="btn ghost" onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        <button type="submit" className="btn" disabled={!stepValid}>
          {last ? 'Build my plan' : 'Next'}
        </button>
      </div>
    </form>
  )
}
