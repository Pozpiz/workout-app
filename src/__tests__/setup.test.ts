import { describe, expect, it } from 'vitest'
import { addDays } from '../domain/dates'
import type { Goal } from '../domain/types'
import {
  basicsValid,
  cmToFtIn,
  currentAge,
  defaultGoal,
  defaultProfile,
  finalizeGoal,
  ftInToCm,
  goalValid,
  kgToLb,
  lbToKg,
  setRaceDistance,
  setRaceType,
  withRace,
} from '../ui/setup/model'

const TODAY = '2026-12-14'

describe('race goal', () => {
  it('switching to a triathlon trains all three sports at a preset distance', () => {
    const g = setRaceDistance(setRaceType(defaultGoal(TODAY), 'triathlon'), 'tri-ironman')
    expect(g.sports).toEqual(['swim', 'bike', 'run'])
    expect(g.eventDistanceKm).toBe(226)
    expect(finalizeGoal(g).title).toBe('Ironman')
  })

  it('uses the race name as the title when given', () => {
    const g = defaultGoal(TODAY)
    const named = finalizeGoal({ ...g, race: { ...g.race!, name: '  Chicago Marathon ', location: ' ' } })
    expect(named.title).toBe('Chicago Marathon')
    expect(named.race?.location).toBeUndefined()
    expect(finalizeGoal(setRaceType(g, 'swim')).title).toBe('1.5 km swim')
  })

  it('needs a race date at least two weeks out', () => {
    const g = defaultGoal(TODAY)
    expect(goalValid(g, TODAY)).toBe(true)
    expect(goalValid({ ...g, eventDate: addDays(TODAY, 10) }, TODAY)).toBe(false)
  })

  it('works out the race type for goals saved before race types existed', () => {
    const old: Goal = { kind: 'race', sports: ['run', 'bike', 'swim'], title: 'My tri', includeStrength: true }
    expect(withRace(old).race).toMatchObject({ type: 'triathlon', name: 'My tri', distanceId: 'custom' })
  })
})

describe('basics', () => {
  it('requires height, weight and age in sensible ranges', () => {
    const p = { ...defaultProfile('Jo'), heightCm: 180, weightKg: 75, age: 30 }
    expect(basicsValid(p)).toBe(true)
    expect(basicsValid({ ...p, age: undefined })).toBe(false)
    expect(basicsValid({ ...p, heightCm: 18 })).toBe(false)
  })

  it('converts units without drifting', () => {
    expect(cmToFtIn(ftInToCm(5, 11))).toEqual({ ft: 5, inch: 11 })
    expect(kgToLb(lbToKg(180))).toBe(180)
  })

  it('ages forward from when the age was given', () => {
    expect(currentAge({ ...defaultProfile(), age: 30, ageAsOf: '2025-01-01' }, TODAY)).toBe(31)
  })
})
