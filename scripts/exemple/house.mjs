/**
 * Géométrie de la maison du projet exemple (plain-pied, 140 m² habitables).
 * Repère : x vers l'est, y vers le sud (vers le jardin), en mètres. L'intérieur va de (0, 0) à (17.6, 8.2).
 * Utilisée pour dessiner le plan 2D, le plan de masse et la maquette 3D : tout reste cohérent.
 */

export const INTERIOR = { w: 17.6, d: 8.6 }

/**
 * Les plans ont été tracés sur une trame de 8,20 m de profondeur, puis les deux bandes de pièces
 * ont été élargies à 3,80 m : fy convertit une ordonnée de la trame d'origine.
 */
const K = 3.8 / 3.6
const fy = (y) => Math.round((y <= 3.6 ? y * K : y <= 4.6 ? y + 0.2 : 4.8 + (y - 4.6) * K) * 1000) / 1000
export const EXT_WALL = 0.3
export const INT_WALL = 0.1
export const WALL_H = 2.7

/** Pièces : rectangle intérieur, revêtement, description. */
const BASE_ROOMS = [
  { name: 'Cuisine', x: 0, y: 0, w: 4.2, d: 3.6, floor: 'Carrelage grès cérame 60×60 sable', color: '#d9cbb3', desc: 'Cuisine ouverte sur le séjour, îlot central' },
  { name: 'Entrée', x: 4.2, y: 0, w: 2.4, d: 3.6, floor: 'Carrelage grès cérame 60×60 sable', color: '#e3d7c3', desc: 'Placard d’entrée toute hauteur' },
  { name: 'Buanderie', x: 6.6, y: 0, w: 1.6, d: 2.0, floor: 'Carrelage grès cérame 60×60 sable', color: '#cfd8dc', desc: 'Lave-linge, sèche-linge, évier' },
  { name: 'WC 1', x: 6.6, y: 2.0, w: 1.6, d: 1.6, floor: 'Carrelage grès cérame 60×60 sable', color: '#cfd8dc', desc: 'WC suspendu et lave-mains' },
  { name: 'Salon - séjour', x: 0, y: 3.6, w: 8.2, d: 4.6, floor: 'Parquet chêne massif clair', color: '#d8b98c', desc: 'Double baie vitrée plein sud sur la terrasse' },
  { name: 'Bureau', x: 8.2, y: 0, w: 2.8, d: 3.6, floor: 'Parquet chêne massif clair', color: '#cdb084', desc: 'Bureau, bibliothèque, fibre' },
  { name: 'Salle de bain', x: 11.0, y: 0, w: 2.2, d: 3.6, floor: 'Carrelage effet terrazzo', color: '#b9d3d8', desc: 'Baignoire, double vasque, sèche-serviettes' },
  { name: 'WC 2', x: 13.2, y: 1.6, w: 1.2, d: 2.0, floor: 'Carrelage effet terrazzo', color: '#c4dde1', desc: 'WC suspendu, côté nuit' },
  { name: 'Chambre 3', x: 14.4, y: 0, w: 3.2, d: 3.6, floor: 'Parquet chêne massif clair', color: '#e0c49b', desc: 'Lit 140, placard' },
  { name: 'Dégagement', x: 8.2, y: 3.6, w: 9.4, d: 1.0, floor: 'Parquet chêne massif clair', color: '#e8d8bd', desc: 'Couloir de la partie nuit, placards' },
  { name: 'Chambre 2', x: 8.2, y: 4.6, w: 3.2, d: 3.6, floor: 'Parquet chêne massif clair', color: '#e0c49b', desc: 'Lit 140, placard, vue jardin' },
  { name: 'Chambre 1', x: 11.4, y: 4.6, w: 4.0, d: 3.6, floor: 'Parquet chêne massif clair', color: '#d6b58a', desc: 'Suite parentale avec dressing et salle de bain' },
  { name: 'Dressing', x: 15.4, y: 4.6, w: 2.2, d: 1.7, floor: 'Parquet chêne massif clair', color: '#cfae80', desc: 'Dressing en U' },
  { name: 'Salle de bain 2', x: 15.4, y: 6.3, w: 2.2, d: 1.9, floor: 'Carrelage effet terrazzo', color: '#b9d3d8', desc: 'Douche à l’italienne, vasque' },
]

export const ROOMS = BASE_ROOMS.map((r) => ({ ...r, y: fy(r.y), d: fy(r.y + r.d) - fy(r.y) }))

/** Local technique (ballon thermodynamique, tableau électrique), hors surface des pièces. */
export const TECH = { name: 'Tech.', x: 13.2, y: 0, w: 1.2, d: fy(1.6) }

/** Surface nette d'une pièce, cloisons déduites (5 cm de chaque côté). */
export function roomArea(r) {
  return Math.round((r.w - INT_WALL) * (r.d - INT_WALL) * 10) / 10
}

const D = (pos, width, kind = 'door') => ({ pos, width, kind })

/**
 * Murs, par leur axe. Les ouvertures sont repérées par la position de leur centre (coordonnée x ou y).
 * kinds : door, entry (porte d'entrée), window, small (fenêtre haute), baie (baie vitrée), open (passage sans porte).
 */
const e = EXT_WALL / 2
const W = INTERIOR.w
const H = 8.2
const BASE_WALLS = [
  // Façade nord (rue)
  { x1: -EXT_WALL, y1: -e, x2: W + EXT_WALL, y2: -e, t: EXT_WALL, ext: true, openings: [D(2.1, 1.4, 'window'), D(5.4, 1.0, 'entry'), D(7.4, 0.6, 'small'), D(9.6, 1.2, 'window'), D(12.1, 0.8, 'small'), D(16.0, 1.2, 'window')] },
  // Façade sud (jardin)
  { x1: -EXT_WALL, y1: H + e, x2: W + EXT_WALL, y2: H + e, t: EXT_WALL, ext: true, openings: [D(2.2, 2.4, 'baie'), D(5.8, 2.4, 'baie'), D(9.8, 1.4, 'baie'), D(13.4, 1.8, 'baie'), D(16.5, 0.6, 'small')] },
  // Pignon ouest
  { x1: -e, y1: 0, x2: -e, y2: H, t: EXT_WALL, ext: true, openings: [D(1.8, 1.0, 'window'), D(6.0, 1.6, 'window')] },
  // Pignon est
  { x1: W + e, y1: 0, x2: W + e, y2: H, t: EXT_WALL, ext: true, openings: [D(1.8, 1.0, 'window'), D(4.1, 0.6, 'small')] },

  // Cloisons partie jour
  { x1: 4.2, y1: 0, x2: 4.2, y2: 3.6, t: INT_WALL, openings: [] },
  { x1: 6.6, y1: 0, x2: 6.6, y2: 3.6, t: INT_WALL, openings: [D(1.0, 0.73), D(2.8, 0.73)] },
  { x1: 6.6, y1: 2.0, x2: 8.2, y2: 2.0, t: INT_WALL, openings: [] },
  { x1: 8.2, y1: 0, x2: 8.2, y2: 3.6, t: INT_WALL, openings: [] },
  { x1: 0, y1: 3.6, x2: 8.2, y2: 3.6, t: INT_WALL, openings: [D(2.0, 3.2, 'open'), D(5.4, 1.4, 'open')] },

  // Cloisons partie nuit
  { x1: 8.2, y1: 3.6, x2: W, y2: 3.6, t: INT_WALL, openings: [D(9.6, 0.83), D(12.1, 0.83), D(13.8, 0.73), D(15.0, 0.83)] },
  { x1: 11.0, y1: 0, x2: 11.0, y2: 3.6, t: INT_WALL, openings: [] },
  { x1: 13.2, y1: 0, x2: 13.2, y2: 3.6, t: INT_WALL, openings: [] },
  { x1: 13.2, y1: 1.6, x2: 14.4, y2: 1.6, t: INT_WALL, openings: [] },
  { x1: 14.4, y1: 0, x2: 14.4, y2: 3.6, t: INT_WALL, openings: [] },
  { x1: 8.2, y1: 4.6, x2: W, y2: 4.6, t: INT_WALL, openings: [D(9.0, 0.83), D(12.0, 0.83)] },
  { x1: 8.2, y1: 4.6, x2: 8.2, y2: H, t: INT_WALL, openings: [] },
  { x1: 11.4, y1: 4.6, x2: 11.4, y2: H, t: INT_WALL, openings: [] },
  { x1: 15.4, y1: 4.6, x2: 15.4, y2: H, t: INT_WALL, openings: [D(5.45, 0.73), D(7.25, 0.73)] },
  { x1: 15.4, y1: 6.3, x2: W, y2: 6.3, t: INT_WALL, openings: [] },
]

export const WALLS = BASE_WALLS.map((w) => {
  const vertical = w.x1 === w.x2
  // Les murs extérieurs gardent leur position hors de la trame (y = -0,15 ou 8,35 + élargissement).
  const y = (v) => (v < 0 ? v : v > 8.2 ? INTERIOR.d + (v - 8.2) : fy(v))
  return {
    ...w,
    y1: y(w.y1),
    y2: y(w.y2),
    openings: w.openings.map((o) => (vertical ? { ...o, pos: fy(o.pos) } : o)),
  }
})

/** Hauteurs des ouvertures : allège (bas) et haut. */
export const OPENING_Z = {
  door: [0, 2.15],
  entry: [0, 2.25],
  window: [0.95, 2.25],
  small: [1.6, 2.2],
  baie: [0, 2.25],
  open: [0, 2.5],
}

/** Mobilier (rectangles au sol + hauteur), rangé par pièce. */
const BASE_FURNITURE = {
  'Salon - séjour': [
    { label: 'Canapé', x: 0.6, y: 5.2, w: 2.6, d: 0.95, h: 0.8, color: '#8a9a8c' },
    { label: 'Méridienne', x: 3.2, y: 5.2, w: 0.95, d: 1.7, h: 0.8, color: '#8a9a8c' },
    { label: 'Table basse', x: 1.3, y: 6.5, w: 1.2, d: 0.7, h: 0.4, color: '#a47a4f' },
    { label: 'Table 8 pers.', x: 5.0, y: 5.4, w: 2.2, d: 1.0, h: 0.75, color: '#a47a4f' },
    { label: 'Meuble TV', x: 0.1, y: 7.7, w: 2.4, d: 0.4, h: 0.5, color: '#efe9df' },
  ],
  Cuisine: [
    { label: 'Plan de travail', x: 0.05, y: 0.05, w: 4.1, d: 0.65, h: 0.9, color: '#efe9df' },
    { label: 'Colonnes', x: 0.05, y: 0.7, w: 0.65, d: 1.8, h: 2.2, color: '#efe9df' },
    { label: 'Îlot', x: 1.4, y: 1.8, w: 2.2, d: 1.0, h: 0.92, color: '#6f5a45' },
  ],
  Entrée: [{ label: 'Placard', x: 4.3, y: 2.95, w: 1.0, d: 0.6, h: 2.4, color: '#efe9df' }],
  Buanderie: [{ label: 'Lave-linge', x: 6.7, y: 0.1, w: 1.3, d: 0.62, h: 0.9, color: '#f5f5f5' }],
  'WC 1': [{ label: 'WC', x: 7.55, y: 2.6, w: 0.6, d: 0.38, h: 0.4, color: '#ffffff' }],
  Bureau: [
    { label: 'Bureau', x: 8.35, y: 0.1, w: 1.6, d: 0.7, h: 0.75, color: '#a47a4f' },
    { label: 'Bibliothèque', x: 10.5, y: 0.6, w: 0.4, d: 2.4, h: 2.0, color: '#efe9df' },
  ],
  'Salle de bain': [
    { label: 'Baignoire', x: 11.1, y: 0.1, w: 2.0, d: 0.8, h: 0.55, color: '#ffffff' },
    { label: 'Double vasque', x: 12.6, y: 1.5, w: 0.5, d: 1.4, h: 0.85, color: '#6f5a45' },
  ],
  'WC 2': [{ label: 'WC', x: 13.4, y: 1.75, w: 0.38, d: 0.6, h: 0.4, color: '#ffffff' }],
  'Chambre 3': [
    { label: 'Lit 140', x: 15.3, y: 0.1, w: 1.4, d: 2.0, h: 0.5, color: '#dfe5ea' },
    { label: 'Placard', x: 17.0, y: 2.0, w: 0.55, d: 1.5, h: 2.4, color: '#efe9df' },
  ],
  'Chambre 2': [
    { label: 'Lit 140', x: 8.35, y: 5.6, w: 2.0, d: 1.4, h: 0.5, color: '#dfe5ea' },
    { label: 'Placard', x: 10.8, y: 4.75, w: 0.55, d: 1.6, h: 2.4, color: '#efe9df' },
  ],
  'Chambre 1': [
    { label: 'Lit 180', x: 12.5, y: 4.75, w: 1.8, d: 2.1, h: 0.5, color: '#dfe5ea' },
    { label: 'Chevet', x: 12.0, y: 4.75, w: 0.45, d: 0.4, h: 0.5, color: '#a47a4f' },
    { label: 'Chevet', x: 14.35, y: 4.75, w: 0.45, d: 0.4, h: 0.5, color: '#a47a4f' },
  ],
  Dressing: [
    { label: 'Penderie', x: 15.5, y: 4.7, w: 2.05, d: 0.55, h: 2.4, color: '#efe9df' },
    { label: 'Penderie', x: 17.0, y: 5.25, w: 0.55, d: 1.0, h: 2.4, color: '#efe9df' },
  ],
  'Salle de bain 2': [
    { label: 'Douche', x: 16.3, y: 6.4, w: 1.25, d: 1.75, h: 0.05, color: '#9eb7bb' },
    { label: 'Vasque', x: 15.5, y: 7.55, w: 0.8, d: 0.6, h: 0.85, color: '#6f5a45' },
  ],
}

export const FURNITURE = Object.fromEntries(
  Object.entries(BASE_FURNITURE).map(([room, items]) => [room, items.map((f) => ({ ...f, y: fy(f.y) }))]),
)

/** Terrain (parcelle de 800 m²) et jardin, dans le même repère que la maison. */
export const PLOT = { x: -7, y: -7, w: 32, d: 25 }
export const GARDEN = {
  terrasse: { x: -0.3, y: INTERIOR.d + EXT_WALL, w: 8.5, d: 3.6, label: 'Terrasse bois 31 m²' },
  allee: { x: 4.8, y: -7, w: 1.2, d: 7 - EXT_WALL, label: 'Allée' },
  parking: { x: 11, y: -7, w: 5.5, d: 5.2, label: '2 places + borne de recharge' },
  potager: { x: 17, y: 13, w: 6, d: 4, label: 'Potager' },
  abri: { x: -5.5, y: 14.2, w: 3, d: 2.5, label: 'Abri de jardin' },
  trees: [
    { x: -4.5, y: 10.5, r: 2.2, h: 6, label: 'Chêne vert' },
    { x: 21.5, y: 9.5, r: 1.8, h: 5, label: 'Érable' },
    { x: 10.5, y: 17.0, r: 1.5, h: 4.5, label: 'Olivier' },
    { x: -1.5, y: 16.8, r: 1.4, h: 4.2, label: 'Cerisier' },
    { x: 22, y: -4, r: 1.4, h: 4, label: 'Magnolia' },
    { x: -4.6, y: -3.5, r: 1.3, h: 3.5, label: 'Lilas' },
  ],
}
