import type { CSSProperties } from 'react'
import { SPORTS } from '../domain/sports'
import type { Sport } from '../domain/types'
import { PixelIcon, type SpriteName } from '../pixel/PixelIcon'

const TINTS: Partial<Record<SpriteName, string>> = { rest: '#ffd76e', sleep: '#7c9cff', trophy: '#ffc83d' }

/** A pixel sprite on a softly tinted rounded tile. */
export function SpriteTile({ name, size = 48, title }: { name: SpriteName | Sport; size?: number; title?: string }) {
  const tint = (SPORTS as Record<string, { color: string }>)[name]?.color ?? TINTS[name as SpriteName] ?? '#888'
  const pad = Math.round(size * 0.14)
  return (
    <div className="tile" style={{ width: size, height: size, '--tint': tint } as CSSProperties}>
      <PixelIcon name={name} size={size - pad * 2} title={title} />
    </div>
  )
}
