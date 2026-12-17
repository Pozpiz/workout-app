import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from './auth/auth'
import { useAuth } from './auth/useAuth'
import { toDay } from './domain/dates'
import { adaptPlan } from './engine/adapt'
import type { Goal, Profile } from './domain/types'
import { generatePlan } from './engine/planner'
import { PixelIcon } from './pixel/PixelIcon'
import { mergeWorkouts, upsertSleep, useAppData } from './state/store'
import { Login } from './ui/Login'
import { LogView } from './ui/LogView'
import { Onboarding } from './ui/Onboarding'
import { PlanView } from './ui/PlanView'
import { Setup } from './ui/Setup'
import { LogIcon, PlanIcon, TodayIcon } from './ui/TabIcons'
import { Today } from './ui/Today'

type Tab = 'today' | 'plan' | 'log'

export default function App() {
  const { user, signIn, signUp, signInAsGuest, signOut } = useAuth()
  if (!user) {
    return (
      <div className="app">
        <Header />
        <main>
          <Login onGuest={signInAsGuest} onSignIn={signIn} onSignUp={signUp} />
        </main>
      </div>
    )
  }
  // Keyed by account so switching accounts never shows the last person's data.
  return <Coach key={user.id} user={user} onSignOut={signOut} />
}

function Header({ children }: { children?: ReactNode }) {
  return (
    <header className="topbar">
      <div className="brand">
        <PixelIcon name="run" size={28} />
        <h1>Pixel Coach</h1>
      </div>
      {children}
    </header>
  )
}

function Coach({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const { data, update } = useAppData(user.id)
  const [tab, setTab] = useState<Tab>('today')
  const [editing, setEditing] = useState(false)
  const today = useToday()

  const result = useMemo(
    () => (data.plan && data.profile ? adaptPlan(data.plan, data.workouts, data.sleep, data.profile, today) : undefined),
    [data.plan, data.profile, data.workouts, data.sleep, today],
  )

  const header = (
    <Header>
      <button type="button" className="link-btn signout" onClick={onSignOut}>
        Sign out
      </button>
    </Header>
  )

  const save = (profile: Profile, goal: Goal) => {
    update((d) => ({ ...d, profile, goal, plan: generatePlan(profile, goal, today) }))
    setEditing(false)
    setTab('today')
  }

  if (!data.plan || !data.profile || !result) {
    return (
      <div className="app">
        {header}
        <main>
          <Onboarding name={data.profile?.name || user.name} profile={data.profile} goal={data.goal} onDone={save} />
        </main>
      </div>
    )
  }

  if (editing) {
    return (
      <div className="app">
        {header}
        <main>
          <Setup profile={data.profile} goal={data.goal} onCancel={() => setEditing(false)} onSave={save} />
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
            ['today', 'Today', TodayIcon],
            ['plan', 'Plan', PlanIcon],
            ['log', 'Log', LogIcon],
          ] as const
        ).map(([id, label, Icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
            <Icon />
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
