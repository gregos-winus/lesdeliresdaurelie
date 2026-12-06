// Copie les fichiers de la reconnaissance de texte (tesseract.js) dans public/ocr,
// pour que l'app les serve elle-même (pas de dépendance à un site externe, et utilisable hors ligne).
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const out = join(dirname(new URL(import.meta.url).pathname), '..', 'public', 'ocr')
mkdirSync(out, { recursive: true })

const core = dirname(require.resolve('tesseract.js-core/package.json'))
const tesseract = dirname(require.resolve('tesseract.js/package.json'))
const fra = dirname(require.resolve('@tesseract.js-data/fra/package.json'))

const files = [
  [join(tesseract, 'dist', 'worker.min.js'), 'worker.min.js'],
  [join(core, 'tesseract-core-lstm.wasm.js'), 'tesseract-core-lstm.wasm.js'],
  [join(core, 'tesseract-core-simd-lstm.wasm.js'), 'tesseract-core-simd-lstm.wasm.js'],
  [join(core, 'tesseract-core-relaxedsimd-lstm.wasm.js'), 'tesseract-core-relaxedsimd-lstm.wasm.js'],
  // Modèle français compact (« best_int », 0,7 Mo) : bon compromis précision / taille.
  [join(fra, '4.0.0_best_int', 'fra.traineddata.gz'), 'fra.traineddata.gz'],
]
for (const [from, to] of files) copyFileSync(from, join(out, to))
console.log(`OCR : ${files.length} fichiers copiés dans public/ocr`)
