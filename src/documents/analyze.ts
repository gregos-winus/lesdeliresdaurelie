import { visualHints } from './drawing'
import { previewKind } from './model'

export interface Analysis {
  text: string
  hints: { drawing?: boolean; landscape?: boolean }
}

/** En dessous, un PDF est considéré comme scanné : on lit son texte avec la reconnaissance de texte. */
const MIN_PDF_TEXT = 40
const MAX_OCR_PAGES = 3
const OCR_WIDTH = 2000

function toCanvas(source: ImageBitmap | HTMLCanvasElement, maxWidth: number): HTMLCanvasElement {
  const scale = Math.min(1, maxWidth / source.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(source.width * scale)
  canvas.height = Math.round(source.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

async function ocr(canvas: HTMLCanvasElement): Promise<string> {
  try {
    const { recognize } = await import('./ocr')
    return await recognize(canvas)
  } catch {
    return ''
  }
}

async function analyzePdf(blob: Blob): Promise<Analysis> {
  const { getDocument } = await import('./pdfjs')
  const { extractPdfText } = await import('./pdfText')
  let text = ''
  try {
    text = await extractPdfText(blob)
  } catch {
    // PDF illisible : on tente quand même le rendu ci-dessous.
  }
  const task = getDocument({ data: new Uint8Array(await blob.arrayBuffer()) })
  try {
    const pdf = await task.promise
    let hints: Analysis['hints'] = {}
    const ocrTexts: string[] = []
    const scanned = text.replace(/\s/g, '').length < MIN_PDF_TEXT
    for (let i = 1; i <= Math.min(pdf.numPages, scanned ? MAX_OCR_PAGES : 1); i++) {
      const page = await pdf.getPage(i)
      const base = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: Math.min(4, (scanned ? OCR_WIDTH : 600) / base.width) })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      await page.render({ canvas, viewport, background: 'white' }).promise
      if (i === 1) hints = visualHints(canvas)
      if (scanned) ocrTexts.push(await ocr(canvas))
    }
    return { text: scanned ? [text, ...ocrTexts].join('\n').trim() : text, hints }
  } catch {
    return { text, hints: {} }
  } finally {
    void task.destroy()
  }
}

async function analyzeImage(blob: Blob): Promise<Analysis> {
  const bitmap = await createImageBitmap(blob)
  try {
    const hints = visualHints(bitmap)
    // On ne lit le texte que des images qui ressemblent à un document ou un plan (pas des photos de chantier).
    const text = hints.drawing ? await ocr(toCanvas(bitmap, OCR_WIDTH)) : ''
    return { text, hints }
  } finally {
    bitmap.close()
  }
}

/** Analyse le contenu d'un fichier : texte (PDF ou reconnaissance de texte) et aspect visuel. */
export async function analyzeFile(blob: Blob, mimeType: string, name: string): Promise<Analysis | undefined> {
  const kind = previewKind(mimeType, name)
  try {
    if (kind === 'pdf') return await analyzePdf(blob)
    if (kind === 'image') return await analyzeImage(blob)
  } catch {
    return { text: '', hints: {} }
  }
  return undefined
}
