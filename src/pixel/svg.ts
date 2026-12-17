import type { Sprite } from './sprites'

export interface Run {
  x: number
  y: number
  w: number
  color: string
}

/** Collapses each row into runs of same-coloured pixels so the SVG stays small. */
export function spriteRuns(sprite: Sprite): Run[] {
  const runs: Run[] = []
  sprite.rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      let w = 1
      while (row[x + w] === ch) w++
      if (ch !== '.' && sprite.palette[ch]) runs.push({ x, y, w, color: sprite.palette[ch] })
      x += w
    }
  })
  return runs
}

/** Standalone SVG markup, used for the app icon and for previews. */
export function spriteSvg(sprite: Sprite, background?: string): string {
  const rects = spriteRuns(sprite)
    .map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" fill="${r.color}"/>`)
    .join('')
  const bg = background ? `<rect width="16" height="16" fill="${background}"/>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${bg}${rects}</svg>`
}
