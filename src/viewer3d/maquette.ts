import * as THREE from 'three'
import type { GroupCount } from './loaders'

/**
 * Lecture d'une maquette « structurée » (export glTF de Claude, SketchUp, Blender…) :
 * - chaque enfant de premier niveau (Murs, Mobilier, Toiture…) devient un groupe affichable ou non ;
 * - les sols portant un nom de pièce (« Sol - Chambre 1 » ou extras.piece) deviennent des pièces
 *   cliquables, avec leur surface.
 */

export interface RoomInfo {
  /** Nom de la pièce, unique dans la maquette. */
  key: string
  name: string
  /** Surface nette en m². */
  area: number
  description?: string
  /** Revêtement de sol (parquet, carrelage…). */
  floorLabel?: string
  /** Couleur du sol, pour la légende. */
  color: string
  /** Meshes du sol, pour la mise en évidence. */
  floors: THREE.Mesh[]
  /** Centre du sol, pour l'étiquette et le cadrage. */
  box: THREE.Box3
}

/** Clé de groupe : « Fenêtres » → « fenetres », pour retrouver les mêmes clés que l'IFC. */
export function groupKey(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'autres'
  )
}

/** Groupes coupés par « Murs coupés à 1 m ». */
export const CUT_GROUPS = ['murs', 'portes', 'fenetres', 'structure']

/** Plan de coupe horizontal partagé : rien n'est coupé tant que sa hauteur est infinie. */
export const CUT_PLANE = new THREE.Plane(new THREE.Vector3(0, -1, 0), Infinity)

const CAP_COLOR = 0x2c3035

/** Nom d'une pièce à partir du nom d'un nœud : « Sol - Chambre 1 » → « Chambre 1 ». */
export function roomNameOf(nodeName: string, prefix: 'sol' | 'mobilier'): string | undefined {
  const re = prefix === 'sol' ? /^(?:sol|floor)\s*[-–:·]\s*(.+)$/i : /^(?:mobilier|furniture)\s*[-–:·]\s*(.+)$/i
  return re.exec(nodeName.trim())?.[1]?.trim()
}

export function countRooms(rooms: Pick<RoomInfo, 'name'>[]) {
  return {
    bedrooms: rooms.filter((r) => /^chambre/i.test(r.name)).length,
    bathrooms: rooms.filter((r) => /salle (de bains?|d'eau)/i.test(r.name)).length,
  }
}

function colorOf(material: THREE.Material | THREE.Material[]): string {
  const m = Array.isArray(material) ? material[0] : material
  const c = (m as THREE.MeshStandardMaterial | undefined)?.color
  return c ? '#' + c.getHexString(THREE.SRGBColorSpace) : '#cccccc'
}

/**
 * Prépare la coupe des murs : leurs matériaux sont dupliqués (pour ne pas couper le mobilier
 * qui partagerait la même teinte) et reçoivent le plan de coupe ; une doublure sombre, vue de
 * l'intérieur, dessine la tranche des murs coupés comme sur un plan d'architecte.
 */
export function prepareCut(root: THREE.Object3D) {
  const clones = new Map<THREE.Material, THREE.Material>()
  const clip = (m: THREE.Material) => {
    let c = clones.get(m)
    if (!c) {
      c = m.clone()
      c.clippingPlanes = [CUT_PLANE]
      c.clipShadows = true
      clones.set(m, c)
    }
    return c
  }
  const cap = new THREE.MeshBasicMaterial({ color: CAP_COLOR, side: THREE.BackSide, clippingPlanes: [CUT_PLANE] })
  const targets: THREE.Mesh[] = []
  root.traverse((o) => {
    if (!CUT_GROUPS.includes((o.userData as { type?: string }).type ?? '')) return
    o.traverse((m) => {
      if (m instanceof THREE.Mesh) targets.push(m)
    })
  })
  for (const mesh of new Set(targets)) {
    mesh.userData.cuttable = true
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(clip) : clip(mesh.material)
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    // Vitrages : pas de tranche. Faces doubles (IFC) : la doublure se confondrait avec le mur.
    if (mats.every((m) => m.transparent) || mats.some((m) => m.side === THREE.DoubleSide)) continue
    const inner = new THREE.Mesh(mesh.geometry, cap)
    inner.userData.cutCap = true
    inner.visible = false
    inner.raycast = () => {}
    mesh.add(inner)
  }
}

/** Ombres portées : tout projette et reçoit, sauf les vitrages. */
export function enableShadows(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.userData.cutCap) return
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    o.castShadow = !mats.every((m) => m.transparent)
    o.receiveShadow = true
  })
}

/** Le contenu utile : on descend tant qu'il n'y a qu'un seul nœud (« Scene » → « Maison »). */
function contentRoot(scene: THREE.Object3D): THREE.Object3D {
  let node = scene
  while (node.children.length === 1 && node.children[0].children.length > 0) node = node.children[0]
  return node
}

export interface StructuredModel {
  types: GroupCount[]
  rooms: RoomInfo[]
  totalArea?: number
}

export function analyzeGltf(scene: THREE.Object3D): StructuredModel {
  scene.updateMatrixWorld(true)
  const root = contentRoot(scene)
  const types: GroupCount[] = []
  if (root.children.length > 1) {
    for (const child of root.children) {
      const label = child.name.trim() || 'Sans nom'
      let key = groupKey(label)
      while (types.some((t) => t.key === key)) key += '-bis'
      child.userData.type = key
      types.push({ key, label, count: Math.max(1, child.children.length) })
    }
  }

  const rooms = new Map<string, RoomInfo>()
  scene.traverse((o) => {
    const data = o.userData as { piece?: unknown; surface_m2?: unknown; description?: unknown; revetement?: unknown }
    const name = typeof data.piece === 'string' ? data.piece : roomNameOf(o.name, 'sol')
    if (!name) return
    const meshes: THREE.Mesh[] = []
    o.traverse((m) => {
      if (m instanceof THREE.Mesh) meshes.push(m)
    })
    if (!meshes.length) return
    const box = new THREE.Box3().setFromObject(o)
    let room = rooms.get(name)
    if (!room) {
      room = { key: name, name, area: 0, color: colorOf(meshes[0].material), floors: [], box: new THREE.Box3() }
      rooms.set(name, room)
    }
    // Chaque sol a son propre matériau, pour pouvoir le surligner seul ; il passe devant une
    // dalle posée à la même hauteur (sinon les deux scintillent l'une à travers l'autre).
    const own = (x: THREE.Material) => {
      const c = x.clone()
      c.polygonOffset = true
      c.polygonOffsetFactor = 0
      c.polygonOffsetUnits = -1
      return c
    }
    for (const m of meshes) {
      m.material = Array.isArray(m.material) ? m.material.map(own) : own(m.material)
      m.userData.roomKey = name
    }
    o.userData.roomKey = name
    room.floors.push(...meshes)
    room.box.union(box)
    const size = box.getSize(new THREE.Vector3())
    room.area += typeof data.surface_m2 === 'number' ? data.surface_m2 : Math.round(size.x * size.z * 10) / 10
    if (typeof data.description === 'string') room.description ??= data.description
    if (typeof data.revetement === 'string') room.floorLabel ??= data.revetement
  })

  // Le mobilier rangé par pièce (« Mobilier - Chambre 1 ») renvoie aussi à sa pièce quand on clique dessus.
  scene.traverse((o) => {
    const name = roomNameOf(o.name, 'mobilier')
    if (name && rooms.has(name)) o.userData.roomKey = name
  })

  const declared = (root.userData as { surface_habitable_m2?: unknown }).surface_habitable_m2
  return {
    types,
    rooms: [...rooms.values()],
    totalArea: typeof declared === 'number' ? declared : undefined,
  }
}
