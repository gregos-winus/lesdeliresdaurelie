import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { EXT_WALL, FURNITURE, GARDEN, INTERIOR, OPENING_Z, PLOT, ROOMS, WALLS, WALL_H, roomArea } from './house.mjs'
import { wallPieces } from './svg.mjs'

// GLTFExporter lit ses tampons avec FileReader, absent de Node.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = b
      this.onloadend?.()
      this.onload?.()
    })
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = `data:${blob.type || 'application/octet-stream'};base64,` + Buffer.from(b).toString('base64')
      this.onloadend?.()
      this.onload?.()
    })
  }
}

const mats = new Map()
function mat(name, color, extra = {}) {
  if (!mats.has(name)) {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.85, metalness: 0, ...extra })
    m.name = name
    mats.set(name, m)
  }
  return mats.get(name)
}

/** Boîte définie par ses coins (x, z au sol ; y en hauteur). */
function box(name, x1, y1, z1, x2, y2, z2, material) {
  const g = new THREE.BoxGeometry(Math.abs(x2 - x1), Math.abs(y2 - y1), Math.abs(z2 - z1))
  const m = new THREE.Mesh(g, material)
  m.name = name
  m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2)
  return m
}

function group(name, userData) {
  const g = new THREE.Group()
  g.name = name
  if (userData) g.userData = userData
  return g
}

export function buildHouse() {
  const root = group('Maison Les Tilleuls', { surface_habitable_m2: 140.6, projet: 'Projet exemple', chambres: 3 })
  const W = INTERIOR.w
  const H = INTERIOR.d
  const e = EXT_WALL

  // --- Terrain et jardin ---
  const terrain = group('Terrain')
  const grass = box('Pelouse', PLOT.x, -0.12, PLOT.y, PLOT.x + PLOT.w, -0.02, PLOT.y + PLOT.d, mat('Pelouse', '#8fbf6a'))
  const street = box('Voirie', PLOT.x - 4, -0.14, PLOT.y - 6, PLOT.x + PLOT.w + 4, -0.04, PLOT.y - 0.3, mat('Enrobé', '#9aa0a6'))
  terrain.add(grass, street)

  const jardin = group('Jardin')
  const hedge = mat('Haie', '#4f7f3a')
  jardin.add(box('Haie ouest', PLOT.x, 0, PLOT.y + 1, PLOT.x + 0.8, 1.4, PLOT.y + PLOT.d, hedge))
  jardin.add(box('Haie est', PLOT.x + PLOT.w - 0.8, 0, PLOT.y + 1, PLOT.x + PLOT.w, 1.4, PLOT.y + PLOT.d, hedge))
  jardin.add(box('Haie sud', PLOT.x + 0.8, 0, PLOT.y + PLOT.d - 0.8, PLOT.x + PLOT.w - 0.8, 0.9, PLOT.y + PLOT.d, hedge))
  // Muret et portail sur rue
  const muret = mat('Muret enduit', '#e9e4da')
  const gate = mat('Portail aluminium', '#3d4349')
  jardin.add(box('Muret', PLOT.x, 0, PLOT.y, 4.4, 1.2, PLOT.y + 0.25, muret))
  jardin.add(box('Muret', 6.4, 0, PLOT.y, 10.6, 1.2, PLOT.y + 0.25, muret))
  jardin.add(box('Muret', 16.9, 0, PLOT.y, PLOT.x + PLOT.w, 1.2, PLOT.y + 0.25, muret))
  jardin.add(box('Portillon', 4.4, 0.05, PLOT.y + 0.08, 6.4, 1.3, PLOT.y + 0.16, gate))
  jardin.add(box('Portail coulissant', 10.6, 0.05, PLOT.y + 0.08, 16.9, 1.3, PLOT.y + 0.16, gate))
  // Arbres
  const trunk = mat('Tronc', '#6d4c3d')
  const leaves = mat('Feuillage', '#5c9a45')
  for (const t of GARDEN.trees) {
    const tree = group(`Arbre - ${t.label}`)
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, t.h * 0.45, 10), trunk)
    tr.position.set(t.x, (t.h * 0.45) / 2, t.y)
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(t.r, 1), leaves)
    crown.scale.set(1, (t.h * 0.6) / (2 * t.r), 1)
    crown.position.set(t.x, t.h * 0.45 + t.h * 0.25, t.y)
    tree.add(tr, crown)
    jardin.add(tree)
  }
  // Potager et abri
  const p = GARDEN.potager
  const bed = mat('Bac potager', '#8d6e52')
  const soil = mat('Terre', '#5b4636')
  for (let i = 0; i < 4; i++) {
    const z1 = p.y + i * 1.0 + 0.1
    jardin.add(box('Carré potager', p.x, 0, z1, p.x + p.w, 0.35, z1 + 0.8, bed))
    jardin.add(box('Terre', p.x + 0.05, 0.35, z1 + 0.05, p.x + p.w - 0.05, 0.37, z1 + 0.75, soil))
  }
  const a = GARDEN.abri
  jardin.add(box('Abri de jardin', a.x, 0, a.y, a.x + a.w, 2.1, a.y + a.d, mat('Bardage bois', '#9c7b5b')))
  jardin.add(box('Toit abri', a.x - 0.2, 2.1, a.y - 0.2, a.x + a.w + 0.2, 2.2, a.y + a.d + 0.2, mat('Bac acier', '#4a4f55')))

  const exterieurs = group('Terrasse et allées')
  const tt = GARDEN.terrasse
  exterieurs.add(box('Terrasse bois', tt.x, -0.05, tt.y, tt.x + tt.w, 0.05, tt.y + tt.d, mat('Lames de terrasse', '#b98d62')))
  const al = GARDEN.allee
  exterieurs.add(box('Allée', al.x, -0.04, al.y, al.x + al.w, 0.01, al.y + al.d, mat('Dalles pierre', '#d6ccbb')))
  const pk = GARDEN.parking
  exterieurs.add(box('Stationnement', pk.x, -0.04, pk.y, pk.x + pk.w, 0.0, pk.y + pk.d, mat('Gravier stabilisé', '#cfc4b0')))
  exterieurs.add(box('Borne de recharge', pk.x + pk.w - 0.4, 0, -1.2, pk.x + pk.w - 0.1, 1.3, -1.0, mat('Borne', '#2f7d6d')))

  // --- Dalle et sols ---
  const dalle = group('Dalle')
  dalle.add(box('Dalle béton', -e, -0.25, -e, W + e, -0.005, H + e, mat('Béton', '#b5b5b0')))

  const sols = group('Sols')
  for (const r of ROOMS) {
    const color = r.floor.startsWith('Parquet') ? '#cfa877' : r.floor.includes('terrazzo') ? '#d9dcd8' : '#ddd0bb'
    const f = box(`Sol - ${r.name}`, r.x + 0.05, 0, r.y + 0.05, r.x + r.w - 0.05, 0.02, r.y + r.d - 0.05, mat(`Sol ${r.floor}`, color))
    f.userData = { piece: r.name, surface_m2: roomArea(r), description: r.desc, revetement: r.floor }
    sols.add(f)
  }

  // --- Murs, portes, fenêtres ---
  const murs = group('Murs')
  const portes = group('Portes')
  const fenetres = group('Fenêtres')
  const extMat = mat('Enduit extérieur blanc cassé', '#f1ede4')
  const intMat = mat('Cloison plâtre', '#fbfaf7')
  const frame = mat('Menuiserie alu gris anthracite', '#3d4349', { roughness: 0.5 })
  const glass = mat('Vitrage', '#a9cfe0', { transparent: true, opacity: 0.35, roughness: 0.1 })
  const wood = mat('Porte chêne', '#b88a5c')
  const entry = mat('Porte d’entrée', '#2f4858')

  const along = (w, s, eAt, y1, y2, name, material, inset = 0) => {
    const t = w.t - inset * 2
    if (w.x1 === w.x2) return box(name, w.x1 - t / 2, y1, s, w.x1 + t / 2, y2, eAt, material)
    return box(name, s, y1, w.y1 - t / 2, eAt, y2, w.y1 + t / 2, material)
  }

  for (const w of WALLS) {
    const m = w.ext ? extMat : intMat
    const wallName = w.ext ? 'Mur extérieur' : 'Cloison'
    for (const [s, eAt] of wallPieces(w)) murs.add(along(w, s, eAt, 0, WALL_H, wallName, m))
    for (const o of w.openings) {
      const s = o.pos - o.width / 2
      const eAt = o.pos + o.width / 2
      const [z1, z2] = OPENING_Z[o.kind]
      if (z1 > 0) murs.add(along(w, s, eAt, 0, z1, 'Allège', m))
      if (z2 < WALL_H) murs.add(along(w, s, eAt, z2, WALL_H, 'Linteau', m))
      if (o.kind === 'open') continue
      if (o.kind === 'door' || o.kind === 'entry') {
        const d = group(o.kind === 'entry' ? 'Porte d’entrée' : 'Porte intérieure')
        d.add(along({ ...w, t: 0.05 }, s + 0.02, eAt - 0.02, 0.01, z2 - 0.01, 'Vantail', o.kind === 'entry' ? entry : wood))
        portes.add(d)
      } else {
        const f = group(o.kind === 'baie' ? 'Baie vitrée' : 'Fenêtre')
        const ft = { ...w, t: 0.08 }
        f.add(along(ft, s, s + 0.06, z1, z2, 'Dormant', frame))
        f.add(along(ft, eAt - 0.06, eAt, z1, z2, 'Dormant', frame))
        f.add(along(ft, s, eAt, z1, z1 + 0.06, 'Dormant', frame))
        f.add(along(ft, s, eAt, z2 - 0.06, z2, 'Dormant', frame))
        if (o.width > 1.1) f.add(along(ft, o.pos - 0.03, o.pos + 0.03, z1, z2, 'Montant', frame))
        f.add(along({ ...w, t: 0.02 }, s + 0.06, eAt - 0.06, z1 + 0.06, z2 - 0.06, 'Vitrage', glass))
        fenetres.add(f)
      }
    }
  }

  // --- Toiture : deux pans à 30°, faîtage est-ouest, débords de 40 cm ---
  const toiture = group('Toiture')
  const tiles = mat('Tuiles terre cuite', '#9c5a3c')
  const over = 0.4
  const x1 = -e - over
  const x2 = W + e + over
  const zMid = H / 2
  const half = H / 2 + e + over
  const slope = Math.PI / 6
  const rise = (half - over) * Math.tan(slope)
  const len = half / Math.cos(slope)
  for (const side of [-1, 1]) {
    const pan = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, 0.18, len), tiles)
    pan.name = side < 0 ? 'Pan nord' : 'Pan sud'
    pan.rotation.x = side * slope
    pan.position.set((x1 + x2) / 2, WALL_H - over * Math.tan(slope) + (half * Math.tan(slope)) / 2 + 0.09, zMid + (side * half) / 2)
    toiture.add(pan)
  }
  // Pignons (triangles de maçonnerie au-dessus des murs est et ouest)
  for (const gx of [-e, W + e]) {
    const shape = new THREE.Shape()
    shape.moveTo(-(H / 2 + e), 0)
    shape.lineTo(H / 2 + e, 0)
    shape.lineTo(0, rise)
    shape.closePath()
    const geo = new THREE.ExtrudeGeometry(shape, { depth: EXT_WALL, bevelEnabled: false })
    geo.rotateY(Math.PI / 2)
    const pignon = new THREE.Mesh(geo, extMat)
    pignon.name = 'Pignon'
    pignon.position.set(gx - EXT_WALL / 2, WALL_H, zMid)
    toiture.add(pignon)
  }
  toiture.add(box('Faîtage', x1, WALL_H + rise + 0.05, zMid - 0.12, x2, WALL_H + rise + 0.22, zMid + 0.12, mat('Faîtière', '#7d4630')))

  // --- Mobilier ---
  const mobilier = group('Mobilier')
  for (const [room, items] of Object.entries(FURNITURE)) {
    const g = group(`Mobilier - ${room}`)
    for (const f of items) g.add(box(f.label, f.x, 0.02, f.y, f.x + f.w, 0.02 + f.h, f.y + f.d, mat(`Mobilier ${f.color}`, f.color)))
    mobilier.add(g)
  }

  root.add(terrain, jardin, exterieurs, dalle, sols, murs, portes, fenetres, toiture, mobilier)
  const scene = new THREE.Scene()
  scene.add(root)
  return scene
}

export async function exportGlb() {
  const scene = buildHouse()
  const result = await new GLTFExporter().parseAsync(scene, { binary: true })
  return Buffer.from(result)
}
