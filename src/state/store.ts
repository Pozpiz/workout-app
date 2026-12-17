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

/** Where data lived before sign-in existed. The first account on the device takes it over. */
export const LEGACY_KEY = 'workout-app:v1'
const EMPTY: AppData = { version: 1, workouts: [], sleep: [] }

/** Each signed-in account gets its own data on the device. */
export const dataKey = (userId: string) => `workout-app:v1:${userId}`

/** Moves pre-sign-in data to this account, if there is any and the account has none yet. */
export function claimLegacyData(userId: string, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage) {
  const legacy = storage.getItem(LEGACY_KEY)
  if (!legacy || storage.getItem(dataKey(userId))) return
  storage.setItem(dataKey(userId), legacy)
  storage.removeItem(LEGACY_KEY)
}

export function loadData(key: string, storage?: Pick<Storage, 'getItem'>): AppData {
  try {
    const raw = (storage ?? localStorage).getItem(key)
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

/** The signed-in account's data. Mount it with `key={userId}` so switching accounts starts fresh. */
export function useAppData(userId: string) {
  const key = dataKey(userId)
  const [data, setData] = useState<AppData>(() => {
    try {
      claimLegacyData(userId)
    } catch {
      // No storage available: start empty.
    }
    return loadData(key)
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(data))
    } catch {
      // Storage can be unavailable (private browsing, sandboxed previews); the app still works for the session.
    }
  }, [key, data])

  const update = useCallback((fn: (d: AppData) => AppData) => setData((d) => fn(d)), [])
  const reset = useCallback(() => setData(EMPTY), [])

  return { data, update, reset }
}
