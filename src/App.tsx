import { useEffect, useMemo, useState } from 'react'
import { toDay } from './domain/dates'
import { adaptPlan } from './engine/adapt'
import { generatePlan } from './engine/planner'
import { PixelIcon } from './pixel/PixelIcon'
import { mergeWorkouts, upsertSleep, useAppData } from './state/store'
import { LogView } from './ui/LogView'
import { PlanView } from './ui/PlanView'
import { Setup } from './ui/Setup'
import { Today } from './ui/Today'

type Tab = 'today' | 'plan' | 'log'

export default function App() {
  const { data, update } = useAppData()
  const [tab, setTab] = useState<Tab>('today')
  const [editing, setEditing] = useState(false)
  const today = useToday()

  const result = useMemo(
    () => (data.plan && data.profile ? adaptPlan(data.plan, data.workouts, data.sleep, data.profile, today) : undefined),
    [data.plan, data.profile, data.workouts, data.sleep, today],
  )

  const header = (
    <header className="topbar">
      <PixelIcon name="run" size={32} />
      <h1>Pixel Coach</h1>
    </header>
  )

  if (!data.plan || !data.profile || !result || editing) {
    return (
      <div className="app">
        {header}
        <main>
          {!data.plan && (
            <section className="card hero">
              <div className="hero-sprites">
                <PixelIcon name="run" size={48} />
                <PixelIcon name="bike" size={48} />
                <PixelIcon name="swim" size={48} />
              </div>
              <p>Set a goal and get a plan that changes with every workout you upload and every night you sleep.</p>
            </section>
          )}
          <Setup
            profile={data.profile}
            goal={data.goal}
            onCancel={data.plan ? () => setEditing(false) : undefined}
            onSave={(profile, goal) => {
              update((d) => ({ ...d, profile, goal, plan: generatePlan(profile, goal, today) }))
              setEditing(false)
              setTab('today')
            }}
          />
        </main>
      </div>
    )
  }

  return (
    <div className="app">
      {header}
      <main>
        {tab === 'today' && (
          <Today
            today={today}
            profile={data.profile}
            result={result}
            workouts={data.workouts}
            onSleep={(entry) => update((d) => ({ ...d, sleep: upsertSleep(d.sleep, entry) }))}
          />
        )}
        {tab === 'plan' && (
          <PlanView plan={data.plan} result={result} workouts={data.workouts} today={today} onEdit={() => setEditing(true)} />
        )}
        {tab === 'log' && (
          <LogView
            workouts={data.workouts}
            analyses={result.analyses}
            sleep={data.sleep}
            onAdd={(ws) => {
              const { added } = mergeWorkouts(data.workouts, ws)
              update((d) => ({ ...d, workouts: mergeWorkouts(d.workouts, ws).workouts }))
              return added
            }}
            onDelete={(id) => update((d) => ({ ...d, workouts: d.workouts.filter((w) => w.id !== id) }))}
          />
        )}
      </main>
      <nav className="tabbar">
        {(
          [
            ['today', 'Today', 'other'],
            ['plan', 'Plan', 'trophy'],
            ['log', 'Log', 'run'],
          ] as const
        ).map(([id, label, icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <PixelIcon name={icon} size={24} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  )
}

/** Today's date, refreshed when the app comes back to the foreground (it may sit open overnight on a phone). */
function useToday(): string {
  const [today, setToday] = useState(() => toDay(new Date()))
  useEffect(() => {
    const refresh = () => setToday(toDay(new Date()))
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])
  return today
}
