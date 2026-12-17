import type { Sport } from '../domain/types'
import { SPRITES } from './sprites'
import { spriteRuns } from './svg'

export type SpriteName = keyof typeof SPRITES

interface Props {
  name: SpriteName | Sport
  /** Rendered size in CSS pixels; multiples of 24 look sharpest. */
  size?: number
  title?: string
  className?: string
}

export function PixelIcon({ name, size = 32, title, className }: Props) {
  const sprite = SPRITES[name] ?? SPRITES.other
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      {spriteRuns(sprite).map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.color} />
      ))}
    </svg>
  )
}
