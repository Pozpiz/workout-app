import type { Gender, Profile } from '../../domain/types'
import { cmToFtIn, ftInToCm, kgToLb, lbToKg } from './model'

interface Props {
  value: Profile
  today: string
  onChange: (p: Profile) => void
}

const num = (s: string) => (s === '' ? undefined : Number(s))

/** Name, height, weight, age and gender. */
export function BasicsFields({ value: p, today, onChange }: Props) {
  const imperial = (p.units ?? 'metric') === 'imperial'
  const ftIn = p.heightCm !== undefined ? cmToFtIn(p.heightCm) : undefined

  return (
    <>
      <label>
        Name
        <input value={p.name} autoComplete="given-name" onChange={(e) => onChange({ ...p, name: e.target.value })} />
      </label>

      <div className="segmented" role="group" aria-label="Units">
        <button type="button" className={imperial ? 'on' : ''} onClick={() => onChange({ ...p, units: 'imperial' })}>
          ft / lb
        </button>
        <button type="button" className={!imperial ? 'on' : ''} onClick={() => onChange({ ...p, units: 'metric' })}>
          cm / kg
        </button>
      </div>

      {imperial ? (
        <div className="row">
          <label>
            Height (ft)
            <input
              type="number"
              inputMode="numeric"
              min={3}
              max={8}
              value={ftIn?.ft ?? ''}
              onChange={(e) => {
                const ft = num(e.target.value)
                onChange({ ...p, heightCm: ft === undefined ? undefined : ftInToCm(ft, ftIn?.inch ?? 0) })
              }}
            />
          </label>
          <label>
            (in)
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={11}
              value={ftIn?.inch ?? ''}
              onChange={(e) => onChange({ ...p, heightCm: ftInToCm(ftIn?.ft ?? 0, num(e.target.value) ?? 0) })}
            />
          </label>
          <label>
            Weight (lb)
            <input
              type="number"
              inputMode="decimal"
              min={50}
              max={660}
              value={p.weightKg !== undefined ? kgToLb(p.weightKg) : ''}
              onChange={(e) => {
                const lb = num(e.target.value)
                onChange({ ...p, weightKg: lb === undefined ? undefined : lbToKg(lb) })
              }}
            />
          </label>
        </div>
      ) : (
        <div className="row">
          <label>
            Height (cm)
            <input
              type="number"
              inputMode="numeric"
              min={100}
              max={250}
              value={p.heightCm !== undefined ? Math.round(p.heightCm) : ''}
              onChange={(e) => onChange({ ...p, heightCm: num(e.target.value) })}
            />
          </label>
          <label>
            Weight (kg)
            <input
              type="number"
              inputMode="decimal"
              min={25}
              max={300}
              step="0.1"
              value={p.weightKg !== undefined ? Math.round(p.weightKg * 10) / 10 : ''}
              onChange={(e) => onChange({ ...p, weightKg: num(e.target.value) })}
            />
          </label>
        </div>
      )}

      <div className="row">
        <label>
          Age
          <input
            type="number"
            inputMode="numeric"
            min={10}
            max={100}
            value={p.age ?? ''}
            onChange={(e) => onChange({ ...p, age: num(e.target.value), ageAsOf: today })}
          />
        </label>
        <label>
          Gender
          <select value={p.gender ?? 'unspecified'} onChange={(e) => onChange({ ...p, gender: e.target.value as Gender })}>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="nonbinary">Non-binary</option>
            <option value="unspecified">Prefer not to say</option>
          </select>
        </label>
      </div>
    </>
  )
}
