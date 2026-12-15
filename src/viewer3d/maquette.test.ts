import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { analyzeGltf, countRooms, CUT_PLANE, groupKey, prepareCut, roomNameOf } from './maquette'

function floor(name: string, w: number, d: number, extras: Record<string, unknown> = {}) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial())
  mesh.name = name
  mesh.userData = extras
  return mesh
}

function house() {
  const scene = new THREE.Group()
  const root = new THREE.Group()
  root.name = 'Maison'
  root.userData = { surface_habitable_m2: 30 }
  scene.add(root)
  const sols = new THREE.Group()
  sols.name = 'Sols'
  sols.add(floor('Sol - Chambre 1', 4, 4, { piece: 'Chambre 1', surface_m2: 15.2, description: 'Lit 160' }))
  sols.add(floor('Sol - Salle de bains', 2, 3))
  const murs = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 0.2), new THREE.MeshStandardMaterial())
  murs.name = 'Murs'
  const mobilier = new THREE.Group()
  mobilier.name = 'Mobilier'
  const lit = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), murs.material)
  lit.name = 'Mobilier - Chambre 1'
  mobilier.add(lit)
  const toit = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1))
  toit.name = 'Toiture'
  root.add(sols, murs, mobilier, toit)
  return { scene, murs, lit }
}

describe('maquette structurée', () => {
  it('donne des clés de groupe sans accents', () => {
    expect(groupKey('Fenêtres')).toBe('fenetres')
    expect(groupKey('Dalle et terrasse')).toBe('dalle-et-terrasse')
    expect(groupKey('')).toBe('autres')
  })

  it('reconnaît les noms de pièces', () => {
    expect(roomNameOf('Sol - Séjour · cuisine', 'sol')).toBe('Séjour · cuisine')
    expect(roomNameOf('Mobilier - WC', 'mobilier')).toBe('WC')
    expect(roomNameOf('Murs', 'sol')).toBeUndefined()
  })

  it('compte chambres et salles de bains', () => {
    const names = ['Chambre 1', 'Chambre 2', 'Salle de bains 1', "Salle d'eau", 'WC'].map((name) => ({ name }))
    expect(countRooms(names)).toEqual({ bedrooms: 2, bathrooms: 2 })
  })

  it('lit les groupes, les pièces et la surface', () => {
    const { scene, lit } = house()
    const model = analyzeGltf(scene)
    expect(model.types.map((t) => t.key)).toEqual(['sols', 'murs', 'mobilier', 'toiture'])
    expect(model.totalArea).toBe(30)
    expect(model.rooms.map((r) => [r.name, r.area])).toEqual([
      ['Chambre 1', 15.2],
      ['Salle de bains', 6],
    ])
    expect(model.rooms[0].description).toBe('Lit 160')
    expect(lit.userData.roomKey).toBe('Chambre 1')
  })

  it('coupe les murs sans toucher au mobilier qui partage leur matériau', () => {
    const { scene, murs, lit } = house()
    analyzeGltf(scene)
    prepareCut(scene)
    expect((murs.material as THREE.Material).clippingPlanes).toEqual([CUT_PLANE])
    expect((lit.material as THREE.Material).clippingPlanes).toBeNull()
    expect(murs.children.some((c) => c.userData.cutCap)).toBe(true)
  })
})
