import { formatDuration } from '../domain/dates'
import { SPORTS } from '../domain/sports'
import type { Phase, SessionKind, Sport } from '../domain/types'

const VERB: Partial<Record<Sport, string>> = {
  run: 'run',
  bike: 'ride',
  swim: 'swim',
  row: 'row',
  hike: 'hike',
  walk: 'walk',
  ski: 'ski',
}

const EASY_JOG: Partial<Record<Sport, string>> = { run: 'jog', bike: 'spin', swim: 'easy swim', row: 'paddle' }

/** Human text for a planned session. Pure, so the engine can re-describe a session it changes. */
export function describeSession(
  sport: Sport,
  kind: SessionKind,
  durationMin: number,
  phase: Phase,
): { title: string; description: string } {
  const label = SPORTS[sport].label
  const verb = VERB[sport] ?? 'session'
  const dur = formatDuration(durationMin)
  const recover = EASY_JOG[sport] ?? 'easy'

  switch (kind) {
    case 'long':
      return {
        title: `Long ${verb}`,
        description: `${dur} steady in zone 2. You should be able to talk in full sentences.${
          phase === 'build' || phase === 'peak' ? ' Finish the last 10 minutes a bit quicker if you feel good.' : ''
        }`,
      }
    case 'easy':
      return {
        title: `Easy ${verb}`,
        description: `${dur} relaxed, zone 2.${sport === 'run' && phase === 'base' ? ' Add 4 x 20s strides near the end.' : ''}`,
      }
    case 'recovery':
      return { title: `Recovery ${verb}`, description: `${dur} very easy, zone 1. Shorter is fine if you are sore.` }
    case 'tempo': {
      const work = Math.max(10, Math.round((durationMin - 20) / 5) * 5)
      return {
        title: `Tempo ${verb}`,
        description: `10m warm-up, ${formatDuration(work)} comfortably hard (zone 3), 10m cool-down.`,
      }
    }
    case 'intervals': {
      const repMin = phase === 'peak' || phase === 'taper' ? 3 : 4
      const reps = Math.max(3, Math.min(8, Math.floor((durationMin - 20) / (repMin + 2))))
      return {
        title: `${label} intervals`,
        description: `10m warm-up, ${reps} x ${repMin}m hard (zone 4) with 2m ${recover} between, then cool down.`,
      }
    }
    case 'strength':
      return {
        title: 'Strength',
        description: `${dur}: squats, lunges, deadlifts, push-ups, rows and core. 3 sets each, stop 2 reps short of failure.`,
      }
    case 'race':
      return { title: 'Race day', description: 'Go get it.' }
  }
}
