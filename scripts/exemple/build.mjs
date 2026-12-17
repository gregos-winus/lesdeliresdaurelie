/**
 * Fabrique les fichiers du projet exemple dans public/exemple/ :
 * plans (PNG), maquette 3D (GLB), documents (PDF), planches d'inspiration (JPEG).
 *
 * À lancer après un changement de la maison ou des données : `npm run generate-exemple`.
 * Utilise Playwright (Chromium) pour dessiner les images et imprimer les PDF ; il n'est pas
 * nécessaire pour construire l'app, les fichiers produits sont enregistrés dans le dépôt.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSPIRATIONS } from '../../src/exemple/data.ts'
import { DOCUMENT_HTML, kitchenPlanSvg } from './documents.mjs'
import { exportGlb } from './gltf.mjs'
import { moodboardSvg } from './moodboard.mjs'
import { floorPlanSvg, sitePlanSvg } from './svg.mjs'

const require = createRequire(import.meta.url)
let chromium
try {
  ;({ chromium } = await import('playwright'))
} catch {
  // Playwright installé globalement (hors du projet).
  ;({ chromium } = require(require.resolve('playwright', { paths: [process.env.NODE_PATH ?? '', '/usr/local/lib/node_modules_global'] })))
}

const out = join(dirname(fileURLToPath(import.meta.url)), '../../public/exemple')
for (const d of ['', 'plans', 'documents', 'inspirations']) mkdirSync(join(out, d), { recursive: true })

const browser = await chromium.launch({ args: ['--disable-gpu'] })
const page = await browser.newPage({ deviceScaleFactor: 1 })

async function svgTo(file, svg, type = 'png', scale = 1) {
  await page.setViewportSize({ width: 800, height: 600 })
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`)
  if (scale !== 1) await page.evaluate((s) => (document.body.style.zoom = String(s)), scale)
  await page.locator('svg').first().screenshot({ path: file, type, ...(type === 'jpeg' ? { quality: 82 } : {}) })
  console.log('✓', file)
}

await svgTo(join(out, 'plans/plan-rdc.png'), floorPlanSvg())
await svgTo(join(out, 'plans/plan-de-masse.png'), sitePlanSvg())
writeFileSync(join(out, 'plans/maquette.glb'), await exportGlb())
console.log('✓ maquette.glb')

await svgTo(join(out, 'documents/plan-cuisine.png'), kitchenPlanSvg())
for (const [name, html] of Object.entries(DOCUMENT_HTML)) {
  await page.setContent(html())
  await page.pdf({ path: join(out, 'documents', name), format: 'A4', printBackground: true })
  console.log('✓', name)
}

for (const insp of INSPIRATIONS.filter((i) => i.file)) {
  await svgTo(join(out, `inspirations/${insp.file}.jpg`), moodboardSvg(insp), 'jpeg')
}

await browser.close()
