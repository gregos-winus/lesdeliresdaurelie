import { previewKind } from '../documents/model'

export interface LoadedPlan {
  numPages: number
  /** Dessine la page demandée (à partir de 1) à la largeur voulue, en pixels. */
  render(page: number, width: number): Promise<HTMLCanvasElement>
  destroy(): void
}

/** Ouvre un plan PDF ou image pour l'afficher et y poser des repères. */
export async function loadPlan(blob: Blob, mimeType: string, name: string): Promise<LoadedPlan> {
  if (previewKind(mimeType, name) === 'pdf') {
    const { getDocument } = await import('../documents/pdfjs')
    const task = getDocument({ data: new Uint8Array(await blob.arrayBuffer()) })
    const pdf = await task.promise
    return {
      numPages: pdf.numPages,
      async render(pageNumber, width) {
        const page = await pdf.getPage(Math.min(Math.max(1, pageNumber), pdf.numPages))
        const base = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: width / base.width })
        const canvas = document.createElement('canvas')
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        await page.render({ canvas, viewport }).promise
        return canvas
      },
      destroy() {
        void task.destroy()
      },
    }
  }
  const bitmap = await createImageBitmap(blob)
  return {
    numPages: 1,
    async render(_page, width) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(width)
      canvas.height = Math.floor((bitmap.height / bitmap.width) * width)
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      return canvas
    },
    destroy() {
      bitmap.close()
    },
  }
}

export interface PinMark {
  x: number
  y: number
  label: string
  color: string
}

/** Dessine les repères numérotés sur le plan (pour le rapport imprimé). */
export function drawPins(canvas: HTMLCanvasElement, pins: PinMark[]): void {
  const ctx = canvas.getContext('2d')!
  const r = Math.max(12, canvas.width / 40)
  ctx.font = `bold ${Math.round(r * 1.05)}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const p of pins) {
    const x = p.x * canvas.width
    const y = p.y * canvas.height
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = p.color
    ctx.fill()
    ctx.lineWidth = Math.max(2, r / 5)
    ctx.strokeStyle = '#fff'
    ctx.stroke()
    ctx.fillStyle = '#fff'
    ctx.fillText(p.label, x, y + 0.5)
  }
}
