import { describe, expect, it } from 'vitest'
import { looksLikeDrawing, pixelStats } from './drawing'

function image(pixels: [number, number, number][]): Uint8ClampedArray {
  return new Uint8ClampedArray(pixels.flatMap(([r, g, b]) => [r, g, b, 255]))
}

describe('aspect de plan', () => {
  it('reconnaît un dessin : fond blanc et traits noirs', () => {
    const px = Array.from({ length: 100 }, (_, i): [number, number, number] =>
      i % 10 === 0 ? [20, 20, 20] : [250, 250, 250],
    )
    expect(looksLikeDrawing(pixelStats(image(px)))).toBe(true)
  })

  it('reconnaît une photo : couleurs variées, peu de blanc', () => {
    const px = Array.from({ length: 100 }, (_, i): [number, number, number] => [(i * 37) % 255, (i * 91) % 200, 80])
    expect(looksLikeDrawing(pixelStats(image(px)))).toBe(false)
  })

  it('une page toute blanche n’est pas un plan', () => {
    expect(looksLikeDrawing(pixelStats(image(Array(100).fill([255, 255, 255]))))).toBe(false)
  })
})
