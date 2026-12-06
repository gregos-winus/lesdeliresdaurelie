import { createWorker, OEM, type Worker } from 'tesseract.js'

/**
 * Reconnaissance de texte (OCR) dans le navigateur, en français, avec tesseract.js.
 * Les fichiers (≈ 8 Mo) sont servis par l'app (dossier /ocr) et gardés en cache après la première fois.
 */
let worker: Promise<Worker> | undefined

function getWorker(): Promise<Worker> {
  const base = `${import.meta.env.BASE_URL}ocr`
  worker ??= createWorker('fra', OEM.LSTM_ONLY, {
    workerPath: `${base}/worker.min.js`,
    corePath: `${base}/`,
    langPath: base,
    gzip: true,
    workerBlobURL: false,
  })
  return worker
}

/** Texte lu dans une image ou une page rendue. */
export async function recognize(source: HTMLCanvasElement): Promise<string> {
  const w = await getWorker()
  const { data } = await w.recognize(source)
  return data.text.replace(/[ \t]+/g, ' ').trim()
}
