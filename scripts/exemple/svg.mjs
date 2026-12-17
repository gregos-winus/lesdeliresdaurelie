import { EXT_WALL, FURNITURE, GARDEN, INTERIOR, PLOT, ROOMS, TECH, WALLS, roomArea } from './house.mjs'

const fmt = (n) => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** Pièces de mur pleines (entre les ouvertures), le long de l'axe. */
export function wallPieces(w) {
  const vertical = w.x1 === w.x2
  const a = vertical ? w.y1 : w.x1
  const b = vertical ? w.y2 : w.x2
  const ops = [...w.openings].sort((p, q) => p.pos - q.pos)
  const pieces = []
  let cur = a
  for (const o of ops) {
    const s = o.pos - o.width / 2
    if (s > cur) pieces.push([cur, s])
    cur = o.pos + o.width / 2
  }
  if (b > cur) pieces.push([cur, b])
  return pieces
}

function rectOfSpan(w, s, e) {
  const t = w.t
  if (w.x1 === w.x2) return { x: w.x1 - t / 2, y: s, w: t, h: e - s }
  return { x: s, y: w.y1 - t / 2, w: e - s, h: t }
}

/** Plan du rez-de-chaussée coté, à l'échelle (60 px par mètre). */
export function floorPlanSvg() {
  const S = 60
  const X0 = -2.2
  const Y0 = -2.6
  const WM = 22.0
  const HM = 14.6
  const px = (x) => ((x - X0) * S).toFixed(1)
  const py = (y) => ((y - Y0) * S).toFixed(1)
  const out = []
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${WM * S}" height="${HM * S}" viewBox="0 0 ${WM * S} ${HM * S}" font-family="Inter, 'Segoe UI', Arial, sans-serif">`)
  out.push(`<rect width="100%" height="100%" fill="#ffffff"/>`)
  out.push(`<defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#555" stroke-width="2"/></pattern></defs>`)
  // Terrasse
  const t = GARDEN.terrasse
  out.push(`<rect x="${px(t.x)}" y="${py(t.y)}" width="${t.w * S}" height="${Math.min(t.d, 3.0) * S}" fill="#efe3cf" stroke="#b49a72" stroke-width="1.5"/>`)
  for (let i = 1; i < t.w / 0.3; i++) out.push(`<line x1="${px(t.x + i * 0.3)}" y1="${py(t.y)}" x2="${px(t.x + i * 0.3)}" y2="${py(t.y + 3.0)}" stroke="#d8c6a6" stroke-width="1"/>`)
  out.push(`<text x="${px(t.x + t.w / 2)}" y="${py(t.y + 1.75)}" text-anchor="middle" font-size="17" fill="#7a6447">TERRASSE BOIS</text>`)
  // Pièces
  for (const r of ROOMS) out.push(`<rect x="${px(r.x)}" y="${py(r.y)}" width="${r.w * S}" height="${r.d * S}" fill="${r.color}" fill-opacity="0.35"/>`)
  out.push(`<rect x="${px(TECH.x)}" y="${py(TECH.y)}" width="${TECH.w * S}" height="${TECH.d * S}" fill="url(#hatch)" opacity="0.25"/>`)
  // Mobilier
  for (const items of Object.values(FURNITURE))
    for (const f of items)
      out.push(`<rect x="${px(f.x)}" y="${py(f.y)}" width="${f.w * S}" height="${f.d * S}" rx="3" fill="none" stroke="#9aa4ad" stroke-width="1.3"/>`)
  // Murs
  for (const w of WALLS)
    for (const [s, e] of wallPieces(w)) {
      const r = rectOfSpan(w, s, e)
      out.push(`<rect x="${px(r.x)}" y="${py(r.y)}" width="${(r.w * S).toFixed(1)}" height="${(r.h * S).toFixed(1)}" fill="${w.ext ? '#2c3035' : '#4b5259'}"/>`)
    }
  // Ouvertures
  for (const w of WALLS) {
    const vertical = w.x1 === w.x2
    for (const o of w.openings) {
      const s = o.pos - o.width / 2
      const r = rectOfSpan(w, s, s + o.width)
      if (o.kind === 'open') continue
      if (['window', 'small', 'baie'].includes(o.kind)) {
        out.push(`<rect x="${px(r.x)}" y="${py(r.y)}" width="${(r.w * S).toFixed(1)}" height="${(r.h * S).toFixed(1)}" fill="#ffffff" stroke="#2c3035" stroke-width="1.2"/>`)
        if (vertical) out.push(`<line x1="${px(w.x1)}" y1="${py(s)}" x2="${px(w.x1)}" y2="${py(s + o.width)}" stroke="#3a7ca5" stroke-width="3"/>`)
        else out.push(`<line x1="${px(s)}" y1="${py(w.y1)}" x2="${px(s + o.width)}" y2="${py(w.y1)}" stroke="#3a7ca5" stroke-width="3"/>`)
        continue
      }
      // Porte : battant et arc d'ouverture, côté intérieur.
      const len = o.width * S
      if (vertical) {
        const xh = px(w.x1 + w.t / 2)
        const y0 = py(s)
        out.push(`<line x1="${xh}" y1="${y0}" x2="${(Number(xh) + len).toFixed(1)}" y2="${y0}" stroke="#2c3035" stroke-width="2"/>`)
        out.push(`<path d="M ${(Number(xh) + len).toFixed(1)} ${y0} A ${len} ${len} 0 0 1 ${xh} ${py(s + o.width)}" fill="none" stroke="#8b949c" stroke-width="1.2" stroke-dasharray="4 3"/>`)
      } else {
        const inside = o.kind === 'entry' || w.y1 < 0 ? 1 : w.y1 > INTERIOR.d ? -1 : 1
        const yh = py(w.y1 + (inside * w.t) / 2)
        const x0 = px(s)
        const y1 = (Number(yh) + inside * len).toFixed(1)
        out.push(`<line x1="${x0}" y1="${yh}" x2="${x0}" y2="${y1}" stroke="#2c3035" stroke-width="2"/>`)
        out.push(`<path d="M ${x0} ${y1} A ${len} ${len} 0 0 ${inside > 0 ? 0 : 1} ${px(s + o.width)} ${yh}" fill="none" stroke="#8b949c" stroke-width="1.2" stroke-dasharray="4 3"/>`)
      }
    }
  }
  // Étiquettes des pièces
  for (const r of ROOMS) {
    const cx = px(r.x + r.w / 2)
    const small = r.w < 1.8 || r.d < 1.8
    const cy = r.name === 'Cuisine' ? py(r.y + r.d * 0.82) : r.name === 'Salon - séjour' ? py(r.y + r.d * 0.42) : py(r.y + r.d / 2)
    const name = r.name === 'Salon - séjour' ? 'SALON - SÉJOUR' : r.name.toUpperCase()
    out.push(`<text x="${cx}" y="${cy}" text-anchor="middle" font-size="${small ? 12 : 16}" font-weight="700" fill="#1f2328">${esc(name)}</text>`)
    out.push(`<text x="${cx}" y="${Number(cy) + (small ? 15 : 20)}" text-anchor="middle" font-size="${small ? 11 : 14}" fill="#4b5259">${fmt(roomArea(r))} m²</text>`)
  }
  out.push(`<text x="${px(TECH.x + TECH.w / 2)}" y="${py(TECH.y + TECH.d / 2 + 0.08)}" text-anchor="middle" font-size="11" fill="#4b5259">Tech.</text>`)
  // Cotes extérieures
  const x1 = -EXT_WALL
  const x2 = INTERIOR.w + EXT_WALL
  const y1 = -EXT_WALL
  const y2 = INTERIOR.d + EXT_WALL
  const dim = (ax, ay, bx, by, label, offX, offY) => {
    const A = [Number(px(ax)) + offX, Number(py(ay)) + offY]
    const B = [Number(px(bx)) + offX, Number(py(by)) + offY]
    out.push(`<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#c2185b" stroke-width="1.3"/>`)
    for (const P of [A, B]) out.push(`<line x1="${P[0] - 6}" y1="${P[1] + 6}" x2="${P[0] + 6}" y2="${P[1] - 6}" stroke="#c2185b" stroke-width="2"/>`)
    const mx = (A[0] + B[0]) / 2
    const my = (A[1] + B[1]) / 2
    if (ay === by) out.push(`<text x="${mx}" y="${my - 7}" text-anchor="middle" font-size="15" fill="#c2185b" font-weight="600">${label}</text>`)
    else out.push(`<text x="${mx - 8}" y="${my}" text-anchor="middle" font-size="15" fill="#c2185b" font-weight="600" transform="rotate(-90 ${mx - 8} ${my})">${label}</text>`)
  }
  dim(x1, y1, x2, y1, `${fmt(x2 - x1)} m`, 0, -60)
  dim(x1, y1, x1, y2, `${fmt(y2 - y1)} m`, -60, 0)
  // Cotes de la partie jour / nuit
  dim(0, y1, 8.2, y1, `${fmt(8.2)}`, 0, -28)
  dim(8.2, y1, INTERIOR.w, y1, `${fmt(INTERIOR.w - 8.2)}`, 0, -28)
  // Nord
  const nx = (WM - 1.3) * S
  const ny = 1.1 * S
  out.push(`<g transform="translate(${nx} ${ny})"><circle r="30" fill="none" stroke="#2c3035" stroke-width="1.5"/><path d="M0 -26 L10 10 L0 3 L-10 10 Z" fill="#2c3035"/><text y="-36" text-anchor="middle" font-size="16" font-weight="700">N</text></g>`)
  // Échelle
  out.push(`<g transform="translate(${WM * S - 430 - 30} ${HM * S - 118 - 24 - 50})">`)
  for (let i = 0; i < 5; i++) out.push(`<rect x="${i * S}" y="0" width="${S}" height="10" fill="${i % 2 ? '#ffffff' : '#2c3035'}" stroke="#2c3035"/>`)
  out.push(`<text x="0" y="28" font-size="13">0</text><text x="${5 * S}" y="28" font-size="13" text-anchor="middle">5 m</text></g>`)
  // Cartouche
  const cw = 430
  const ch = 118
  const cx = WM * S - cw - 30
  const cy = HM * S - ch - 24
  out.push(`<g transform="translate(${cx} ${cy})"><rect width="${cw}" height="${ch}" fill="#ffffff" stroke="#2c3035" stroke-width="1.5"/>`)
  out.push(`<text x="16" y="30" font-size="20" font-weight="700">Maison « Les Tilleuls » — Plan RDC</text>`)
  out.push(`<text x="16" y="56" font-size="14" fill="#4b5259">Plain-pied · 140,6 m² habitables · 3 chambres + bureau</text>`)
  out.push(`<text x="16" y="78" font-size="14" fill="#4b5259">Échelle 1/100 (A3) · Indice B · 15/11/2026</text>`)
  out.push(`<text x="16" y="102" font-size="12" fill="#8b949c">Projet exemple, données fictives · Les délires d'Aurélie</text></g>`)
  out.push('</svg>')
  return out.join('\n')
}

/** Plan de masse : parcelle, maison, jardin. */
export function sitePlanSvg() {
  const S = 26
  const M = 2.2
  const X0 = PLOT.x - M
  const Y0 = PLOT.y - M - 1.8
  const WM = PLOT.w + 2 * M
  const HM = PLOT.d + 2 * M + 4.2
  const px = (x) => ((x - X0) * S).toFixed(1)
  const py = (y) => ((y - Y0) * S).toFixed(1)
  const rect = (r, fill, stroke = 'none', extra = '') =>
    `<rect x="${px(r.x)}" y="${py(r.y)}" width="${(r.w * S).toFixed(1)}" height="${(r.d * S).toFixed(1)}" fill="${fill}" stroke="${stroke}" ${extra}/>`
  const label = (x, y, text, size = 13, color = '#1f2328', weight = 400) =>
    `<text x="${px(x)}" y="${py(y)}" text-anchor="middle" font-size="${size}" fill="${color}" font-weight="${weight}">${esc(text)}</text>`
  const out = []
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${(WM * S).toFixed(0)}" height="${(HM * S).toFixed(0)}" font-family="Inter, 'Segoe UI', Arial, sans-serif">`)
  out.push(`<rect width="100%" height="100%" fill="#ffffff"/>`)
  out.push(`<defs><pattern id="h2" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="#2c3035" stroke-width="1.6"/></pattern>
  <pattern id="gravel" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#e4ddd0"/><circle cx="2" cy="2" r="0.9" fill="#b7ab95"/><circle cx="5" cy="4.5" r="0.7" fill="#b7ab95"/></pattern></defs>`)
  // Rue
  out.push(`<rect x="0" y="0" width="100%" height="${py(PLOT.y - 0.4)}" fill="#d5d8dc"/>`)
  out.push(label(PLOT.x + PLOT.w / 2, PLOT.y - 2.2, 'ALLÉE DES TILLEULS (voie de desserte)', 14, '#4b5259', 600))
  // Parcelle
  out.push(rect(PLOT, '#dcebc9', '#2e7d32', 'stroke-width="2.5" stroke-dasharray="10 5"'))
  // Haies (est, ouest, sud)
  out.push(rect({ x: PLOT.x, y: PLOT.y + 1, w: 0.8, d: PLOT.d - 1 }, '#8fbf7a'))
  out.push(rect({ x: PLOT.x + PLOT.w - 0.8, y: PLOT.y + 1, w: 0.8, d: PLOT.d - 1 }, '#8fbf7a'))
  out.push(rect({ x: PLOT.x, y: PLOT.y + PLOT.d - 0.8, w: PLOT.w, d: 0.8 }, '#8fbf7a'))
  // Allée, parking, terrasse, potager, abri
  out.push(rect(GARDEN.allee, '#d9cfbf', '#b8aa92'))
  out.push(rect(GARDEN.parking, 'url(#gravel)', '#b8aa92'))
  out.push(label(GARDEN.parking.x + GARDEN.parking.w / 2, GARDEN.parking.y + 2.4, 'Stationnement', 13, '#5d5240', 600))
  out.push(label(GARDEN.parking.x + GARDEN.parking.w / 2, GARDEN.parking.y + 3.2, '2 places + borne VE', 12, '#5d5240'))
  out.push(rect({ ...GARDEN.terrasse, d: 3.6 }, '#e9d9bc', '#b49a72'))
  out.push(label(GARDEN.terrasse.x + GARDEN.terrasse.w / 2, GARDEN.terrasse.y + 2.0, 'Terrasse bois 31 m²', 13, '#7a6447', 600))
  out.push(rect(GARDEN.potager, '#b59b74', '#7a6447'))
  for (let i = 1; i < 4; i++) out.push(`<line x1="${px(GARDEN.potager.x)}" y1="${py(GARDEN.potager.y + i)}" x2="${px(GARDEN.potager.x + GARDEN.potager.w)}" y2="${py(GARDEN.potager.y + i)}" stroke="#7da45f" stroke-width="5"/>`)
  out.push(label(GARDEN.potager.x + GARDEN.potager.w / 2, GARDEN.potager.y + GARDEN.potager.d + 0.9, 'Potager (4 carrés)', 12, '#3f5a2c'))
  out.push(rect(GARDEN.abri, '#a1887f', '#5d4037'))
  out.push(label(GARDEN.abri.x + GARDEN.abri.w / 2, GARDEN.abri.y + GARDEN.abri.d + 0.9, 'Abri de jardin', 12, '#3f5a2c'))
  // Maison
  const house = { x: -EXT_WALL, y: -EXT_WALL, w: INTERIOR.w + 2 * EXT_WALL, d: INTERIOR.d + 2 * EXT_WALL }
  out.push(rect(house, '#ffffff', '#2c3035', 'stroke-width="3"'))
  out.push(rect(house, 'url(#h2)', 'none', 'opacity="0.18"'))
  out.push(label(house.x + house.w / 2, house.y + house.d / 2 - 0.2, 'MAISON', 18, '#1f2328', 700))
  out.push(label(house.x + house.w / 2, house.y + house.d / 2 + 0.8, 'Emprise 167 m² · 140,6 m² habitables', 13, '#4b5259'))
  // Arbres
  for (const t of GARDEN.trees) {
    out.push(`<circle cx="${px(t.x)}" cy="${py(t.y)}" r="${t.r * S}" fill="#5f9e4b" fill-opacity="0.75" stroke="#3f7a32" stroke-width="2"/>`)
    out.push(`<circle cx="${px(t.x)}" cy="${py(t.y)}" r="4" fill="#5d4037"/>`)
    out.push(label(t.x, t.y + t.r + 0.8, t.label, 11, '#2f5a23'))
  }
  // Portail
  out.push(`<line x1="${px(4.4)}" y1="${py(PLOT.y)}" x2="${px(6.4)}" y2="${py(PLOT.y)}" stroke="#ffffff" stroke-width="6"/>`)
  out.push(`<line x1="${px(10.6)}" y1="${py(PLOT.y)}" x2="${px(16.9)}" y2="${py(PLOT.y)}" stroke="#ffffff" stroke-width="6"/>`)
  out.push(label(5.4, PLOT.y + 0.9, 'Portillon', 11, '#4b5259'))
  // Reculs
  const dimV = (x, ya, yb, text) => {
    out.push(`<line x1="${px(x)}" y1="${py(ya)}" x2="${px(x)}" y2="${py(yb)}" stroke="#c2185b" stroke-width="1.3" marker-start="url(#a)"/>`)
    out.push(`<text x="${Number(px(x)) + 6}" y="${(Number(py(ya)) + Number(py(yb))) / 2 + 4}" font-size="12" fill="#c2185b" font-weight="600">${text}</text>`)
  }
  const dimH = (y, xa, xb, text) => {
    out.push(`<line x1="${px(xa)}" y1="${py(y)}" x2="${px(xb)}" y2="${py(y)}" stroke="#c2185b" stroke-width="1.3"/>`)
    out.push(`<text x="${(Number(px(xa)) + Number(px(xb))) / 2}" y="${Number(py(y)) - 5}" font-size="12" fill="#c2185b" font-weight="600" text-anchor="middle">${text}</text>`)
  }
  dimV(-1.8, PLOT.y, house.y, `${fmt(house.y - PLOT.y)} m`)
  dimV(16.0, house.y + house.d, PLOT.y + PLOT.d, `${fmt(PLOT.y + PLOT.d - house.y - house.d)} m`)
  dimH(4.2, PLOT.x, house.x, `${fmt(house.x - PLOT.x)} m`)
  dimH(4.2, house.x + house.w, PLOT.x + PLOT.w, `${fmt(PLOT.x + PLOT.w - house.x - house.w)} m`)
  dimH(PLOT.y + PLOT.d + 1.4, PLOT.x, PLOT.x + PLOT.w, `${PLOT.w},00 m`)
  // Nord + titre
  const nx = Number(px(PLOT.x + PLOT.w - 1.2))
  const ny = Number(py(PLOT.y - 2.6))
  out.push(`<g transform="translate(${nx} ${ny})"><circle r="24" fill="#ffffff" stroke="#2c3035" stroke-width="1.5"/><path d="M0 -20 L8 8 L0 2 L-8 8 Z" fill="#2c3035"/><text y="-30" text-anchor="middle" font-size="14" font-weight="700">N</text></g>`)
  out.push(`<text x="${px(PLOT.x)}" y="${(HM * S - 16).toFixed(0)}" font-size="15" font-weight="700" fill="#1f2328">Plan de masse — Lot n° 7, Le Clos des Tilleuls · Parcelle 800 m² · 1/200</text>`)
  out.push('</svg>')
  return out.join('\n')
}
