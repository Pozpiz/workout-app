import type { RaceType, Sport } from './types'

export interface RaceDistance {
  id: string
  label: string
  /** Total distance; for triathlons the three legs added up. */
  km: number
  /** Leg breakdown shown under the label, such as "1.9 / 90 / 21.1 km". */
  detail?: string
}

export interface RaceTypeInfo {
  label: string
  icon: Sport | 'trophy'
  sports: Sport[]
  distances: RaceDistance[]
}

export const RACE_TYPES: Record<RaceType, RaceTypeInfo> = {
  triathlon: {
    label: 'Triathlon',
    icon: 'trophy',
    sports: ['swim', 'bike', 'run'],
    distances: [
      { id: 'tri-sprint', label: 'Sprint', km: 25.75, detail: '0.75 / 20 / 5 km' },
      { id: 'tri-olympic', label: 'Olympic', km: 51.5, detail: '1.5 / 40 / 10 km' },
      { id: 'tri-703', label: '70.3 (Half Ironman)', km: 113, detail: '1.9 / 90 / 21.1 km' },
      { id: 'tri-ironman', label: 'Ironman', km: 226, detail: '3.8 / 180 / 42.2 km' },
    ],
  },
  run: {
    label: 'Running',
    icon: 'run',
    sports: ['run'],
    distances: [
      { id: 'run-5k', label: '5K', km: 5 },
      { id: 'run-10k', label: '10K', km: 10 },
      { id: 'run-half', label: 'Half marathon', km: 21.1 },
      { id: 'run-marathon', label: 'Marathon', km: 42.2 },
      { id: 'run-50k', label: '50K ultra', km: 50 },
    ],
  },
  bike: {
    label: 'Cycling',
    icon: 'bike',
    sports: ['bike'],
    distances: [
      { id: 'bike-40k', label: '40 km', km: 40 },
      { id: 'bike-100k', label: '100 km', km: 100 },
      { id: 'bike-century', label: 'Century (100 mi)', km: 160.9 },
      { id: 'bike-200k', label: '200 km', km: 200 },
    ],
  },
  swim: {
    label: 'Swimming',
    icon: 'swim',
    sports: ['swim'],
    distances: [
      { id: 'swim-1k', label: '1 km', km: 1 },
      { id: 'swim-1500', label: '1.5 km', km: 1.5 },
      { id: 'swim-2-4mi', label: '2.4 mi (3.8 km)', km: 3.8 },
      { id: 'swim-5k', label: '5 km', km: 5 },
      { id: 'swim-10k', label: '10 km', km: 10 },
    ],
  },
  other: {
    label: 'Other',
    icon: 'other',
    sports: [],
    distances: [],
  },
}

export const RACE_TYPE_ORDER: RaceType[] = ['triathlon', 'run', 'bike', 'swim', 'other']

export function findDistance(type: RaceType, id: string): RaceDistance | undefined {
  return RACE_TYPES[type].distances.find((d) => d.id === id)
}

/** A readable default title when the user leaves the race name empty, such as "Olympic triathlon". */
export function defaultRaceTitle(type: RaceType, distanceId: string): string {
  const d = findDistance(type, distanceId)
  if (!d) return type === 'other' ? 'Race' : `${RACE_TYPES[type].label} race`
  const noun = { triathlon: 'triathlon', run: '', bike: 'ride', swim: 'swim', other: '' }[type]
  // Names that already say what they are.
  if (type === 'run' || d.label.includes('Ironman')) return d.label
  return `${d.label} ${noun}`
}
