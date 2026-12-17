import { useCallback, useEffect, useState } from 'react'
import type { Goal, Plan, Profile, SleepEntry, Workout } from '../domain/types'

/**
 * Everything lives on the device for now (localStorage). The shape is
 * versioned so a later move to a server or to Strava/Garmin sync can migrate it.
 */
export interface AppData {
  version: 1
  profile?: Profile
  goal?: Goal
  plan?: Plan
  workouts: Workout[]
  sleep: SleepEntry[]
}

const KEY = 'workout-app:v1'
const EMPTY: AppData = { version: 1, workouts: [], sleep: [] }

export function loadData(storage?: Pick<Storage, 'getItem'>): AppData {
  try {
    const raw = (storage ?? localStorage).getItem(KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as AppData
    return parsed.version === 1 ? { ...EMPTY, ...parsed } : EMPTY
  } catch {
    return EMPTY
  }
}

/** Adds workouts, skipping ones already stored (same id), newest first. */
export function mergeWorkouts(existing: Workout[], incoming: Workout[]): { workouts: Workout[]; added: number } {
  const ids = new Set(existing.map((w) => w.id))
  const fresh = incoming.filter((w) => !ids.has(w.id))
  const workouts = [...existing, ...fresh].sort((a, b) => b.start.localeCompare(a.start))
  return { workouts, added: fresh.length }
}

export function upsertSleep(existing: SleepEntry[], entry: SleepEntry): SleepEntry[] {
  return [...existing.filter((s) => s.date !== entry.date), entry].sort((a, b) => b.date.localeCompare(a.date))
}

export function useAppData() {
  const [data, setData] = useState<AppData>(() => loadData())

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
    } catch {
      // Storage can be unavailable (private browsing, sandboxed previews); the app still works for the session.
    }
  }, [data])

  const update = useCallback((fn: (d: AppData) => AppData) => setData((d) => fn(d)), [])
  const reset = useCallback(() => setData(EMPTY), [])

  return { data, update, reset }
}
