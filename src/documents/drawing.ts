/**
 * Indices visuels d'une image ou d'une page : un plan (ou un document) a surtout un fond blanc,
 * des traits foncés et très peu de couleurs ; une photo, l'inverse.
 */
export interface PixelStats {
  white: number
  dark: number
  colorful: number
}

export function pixelStats(data: Uint8ClampedArray): PixelStats {
  let white = 0
  let dark = 0
  let colorful = 0
  const n = data.length / 4
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    if (min > 215) white++
    else if (max < 110) dark++
    if (max - min > 60) colorful++
  }
  return { white: white / n, dark: dark / n, colorful: colorful / n }
}

export function looksLikeDrawing(s: PixelStats): boolean {
  return s.white > 0.5 && s.colorful < 0.12 && s.dark > 0.003
}

type Source = ImageBitmap | HTMLCanvasElement

/** Analyse une image réduite à ~128 px de large. */
export function visualHints(source: Source): { drawing: boolean; landscape: boolean } {
  const width = 128
  const height = Math.max(1, Math.round((source.height / source.width) * width))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(source, 0, 0, width, height)
  const stats = pixelStats(ctx.getImageData(0, 0, width, height).data)
  return { drawing: looksLikeDrawing(stats), landscape: source.width > source.height * 1.1 }
}
