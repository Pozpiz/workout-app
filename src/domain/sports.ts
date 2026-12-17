import type { Sport } from './types'

export interface SportInfo {
  label: string
  /** Endurance sports get easy/long/tempo/interval sessions. */
  endurance: boolean
  /** Main colour of the sprite, also used as an accent in the UI. */
  color: string
}

export const SPORTS: Record<Sport, SportInfo> = {
  run: { label: 'Run', endurance: true, color: '#ff6b5b' },
  bike: { label: 'Bike', endurance: true, color: '#ffc145' },
  swim: { label: 'Swim', endurance: true, color: '#4cc9f0' },
  strength: { label: 'Strength', endurance: false, color: '#b8b8d1' },
  hike: { label: 'Hike', endurance: true, color: '#7bd389' },
  walk: { label: 'Walk', endurance: true, color: '#a3d9a5' },
  row: { label: 'Row', endurance: true, color: '#5e8bff' },
  yoga: { label: 'Yoga', endurance: false, color: '#c77dff' },
  ski: { label: 'Ski', endurance: true, color: '#e0fbfc' },
  other: { label: 'Other', endurance: false, color: '#f8f8f2' },
}

export const ALL_SPORTS = Object.keys(SPORTS) as Sport[]

/**
 * Words that point to each sport, checked in order. Covers FIT sport and
 * sub-sport names (Garmin, Wahoo, Coros), Strava activity types, Apple Health
 * workout types and the free text GPX/TCX files carry.
 */
const PATTERNS: [Sport, RegExp][] = [
  ['swim', /swim|pool|open.?water/],
  ['bike', /bik|cycl|ride|spin|velo|gravel|mtb|mountain.?bik|peloton|zwift/],
  ['row', /row|kayak|canoe|paddl|sup\b|stand.?up/],
  ['ski', /ski|snowboard|snowshoe/],
  ['hike', /hik|mountaineer|trek|climb|ruck/],
  ['walk', /walk|wheelchair.?push.?walk/],
  ['run', /run|jog|treadmill|track/],
  ['yoga', /yoga|pilates|mobility|stretch|flexib|breath|meditat/],
  ['strength', /strength|weight|lift|gym|crossfit|hiit|training|functional|core|cardio|boxing|jump.?rope/],
]

/** Turns any sport label (from a file, an API or the user) into one of our sports. */
export function normalizeSport(...labels: (string | undefined | null)[]): Sport {
  for (const raw of labels) {
    if (!raw) continue
    const s = raw.toLowerCase().replace(/[_-]+/g, ' ')
    for (const [sport, re] of PATTERNS) if (re.test(s)) return sport
  }
  return 'other'
}
