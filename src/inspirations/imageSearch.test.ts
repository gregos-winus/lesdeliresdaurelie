import { describe, expect, it } from 'vitest'
import { cropFromPoints, cropToPixels, isUsableCrop } from './imageSearch'

describe('recadrage', () => {
  it('trace un rectangle dans les deux sens et le borne à l’image', () => {
    expect(cropFromPoints(0.8, 0.9, 0.2, 0.3)).toEqual({
      x: 0.2,
      y: 0.3,
      w: expect.closeTo(0.6),
      h: expect.closeTo(0.6),
    })
    expect(cropFromPoints(-0.5, 0.5, 1.4, 0.7)).toEqual({ x: 0, y: 0.5, w: 1, h: expect.closeTo(0.2) })
  })

  it('ignore un simple clic', () => {
    expect(isUsableCrop(cropFromPoints(0.5, 0.5, 0.505, 0.5))).toBe(false)
    expect(isUsableCrop(cropFromPoints(0.1, 0.1, 0.4, 0.5))).toBe(true)
  })

  it('convertit en pixels sans déborder', () => {
    expect(cropToPixels({ x: 0.25, y: 0.5, w: 0.5, h: 0.5 }, 400, 200)).toEqual({ sx: 100, sy: 100, sw: 200, sh: 100 })
    expect(cropToPixels({ x: 0.999, y: 0, w: 0.001, h: 1 }, 100, 100).sw).toBe(1)
  })
})
