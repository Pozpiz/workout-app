import { describe, expect, it } from 'vitest'
import { ALL_SPORTS } from '../domain/sports'
import { SPRITES, SPRITE_SIZE } from '../pixel/sprites'

describe('sprites', () => {
  it('has a sprite for every sport', () => {
    for (const s of ALL_SPORTS) expect(SPRITES[s]).toBeDefined()
  })

  it.each(Object.entries(SPRITES))('%s is 24x24 and only uses palette colours', (_, sprite) => {
    expect(sprite.rows).toHaveLength(SPRITE_SIZE)
    for (const row of sprite.rows) {
      expect(row).toHaveLength(SPRITE_SIZE)
      for (const ch of row) if (ch !== '.') expect(sprite.palette[ch]).toBeDefined()
    }
  })
})
