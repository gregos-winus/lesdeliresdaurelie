import { describe, expect, it } from 'vitest'
import type { DocumentItem } from '../documents/model'
import { ifcGroupOf, layerKind, sceneSettings, toggleGroup } from './model'

const doc = (name: string, category: DocumentItem['category'] = 'plans3d', mimeType = ''): DocumentItem => ({
  id: '1',
  createdAt: '',
  updatedAt: '',
  name,
  category,
  mimeType,
  size: 0,
  fileId: 'f',
})

describe('visualisation 3D', () => {
  it('sait quels documents entrent dans la 3D', () => {
    expect(layerKind(doc('Maison.IFC'))).toBe('ifc')
    expect(layerKind(doc('maison.glb'))).toBe('gltf')
    expect(layerKind(doc('cuisine.obj', 'cuisine'))).toBe('obj')
    expect(layerKind(doc('archive.zip', 'plans', 'application/zip'))).toBe('file')
    expect(layerKind(doc('Visite 3D', 'plans3d', 'text/uri-list'))).toBe('external')
    expect(layerKind(doc('maison.skp'))).toBe('unsupported')
    expect(layerKind(doc('Plan RDC.pdf', 'plans', 'application/pdf'))).toBe('plan2d')
    expect(layerKind(doc('bornage.jpg', 'terrain', 'image/jpeg'))).toBeUndefined()
    expect(layerKind(doc('Devis.pdf', 'devis', 'application/pdf'))).toBeUndefined()
  })

  it('range les éléments IFC par type', () => {
    expect(ifcGroupOf('IFCWALLSTANDARDCASE').key).toBe('murs')
    expect(ifcGroupOf('IfcWindow').key).toBe('fenetres')
    expect(ifcGroupOf('IFCSTAIRFLIGHT').key).toBe('escaliers')
    expect(ifcGroupOf('IFCFLOWTERMINAL').key).toBe('equipements')
    expect(ifcGroupOf('IFCBUILDINGELEMENTPROXY').key).toBe('autres')
  })

  it('affiche tout par défaut sauf les volumes des pièces et les réservations', () => {
    const s = sceneSettings(doc('a.ifc'))
    expect(s.visible).toBe(true)
    expect(s.hiddenGroups).toEqual(['type:pieces', 'type:ouvertures'])
  })

  it('coche et décoche un groupe', () => {
    const s = sceneSettings(doc('a.ifc'))
    const hidden = toggleGroup(s, 'type:murs')
    expect(hidden.hiddenGroups).toContain('type:murs')
    expect(toggleGroup(hidden, 'type:murs').hiddenGroups).not.toContain('type:murs')
  })
})
