import { isPlan, previewKind, type DocumentItem, type SceneSettings } from '../documents/model'

/**
 * Comment un document entre dans la visualisation 3D :
 * - ifc, gltf, obj : modèles 3D chargés tels quels ;
 * - plan2d : plan PDF ou image posé au sol, à l'échelle réglée par l'utilisateur ;
 * - unsupported : format 3D que le navigateur ne sait pas lire (à exporter en IFC, glTF ou OBJ).
 */
export type LayerKind = 'ifc' | 'gltf' | 'obj' | 'plan2d' | 'unsupported' | 'external' | 'file'

/**
 * Pour un plan : comment il apparaît dans la vue 3D. external = lien vers une visite 3D en ligne,
 * file = plan sans aperçu possible (archive…), listé mais pas affiché en 3D.
 */
export function layerKind(doc: Pick<DocumentItem, 'name' | 'mimeType' | 'category'>): LayerKind | undefined {
  if (doc.mimeType === 'text/uri-list') return isPlan(doc) ? 'external' : undefined
  const ext = /\.([a-z0-9]+)$/i.exec(doc.name)?.[1]?.toLowerCase()
  if (ext === 'ifc') return 'ifc'
  if (ext === 'glb' || ext === 'gltf') return 'gltf'
  if (ext === 'obj') return 'obj'
  if (ext && ['skp', '3ds', 'fbx', 'dae', 'stl', 'rvt', '3dm', 'dwg', 'dxf'].includes(ext)) return 'unsupported'
  if (!isPlan(doc)) return undefined
  return previewKind(doc.mimeType, doc.name) === 'none' ? 'file' : 'plan2d'
}

export const DEFAULT_PLAN_WIDTH_M = 15

export function sceneSettings(doc: DocumentItem): SceneSettings {
  return {
    visible: doc.scene?.visible ?? true,
    hiddenGroups: doc.scene?.hiddenGroups ?? IFC_GROUPS.filter((g) => g.hiddenByDefault).map((g) => `type:${g.key}`),
    widthM: doc.scene?.widthM ?? DEFAULT_PLAN_WIDTH_M,
  }
}

export function toggleGroup(settings: SceneSettings, group: string): SceneSettings {
  const hidden = settings.hiddenGroups.includes(group)
  return {
    ...settings,
    hiddenGroups: hidden ? settings.hiddenGroups.filter((g) => g !== group) : [...settings.hiddenGroups, group],
  }
}

interface IfcGroup {
  key: string
  label: string
  /** Préfixes des types IFC (en majuscules) rangés dans ce groupe. */
  types: string[]
  hiddenByDefault?: boolean
}

export const IFC_GROUPS: IfcGroup[] = [
  { key: 'murs', label: 'Murs', types: ['IFCWALL', 'IFCCURTAINWALL'] },
  { key: 'dalles', label: 'Dalles et sols', types: ['IFCSLAB', 'IFCFOOTING', 'IFCCOVERING'] },
  { key: 'toiture', label: 'Toiture', types: ['IFCROOF'] },
  { key: 'fenetres', label: 'Fenêtres', types: ['IFCWINDOW'] },
  { key: 'portes', label: 'Portes', types: ['IFCDOOR'] },
  { key: 'escaliers', label: 'Escaliers et garde-corps', types: ['IFCSTAIR', 'IFCRAMP', 'IFCRAILING'] },
  { key: 'structure', label: 'Poteaux et poutres', types: ['IFCCOLUMN', 'IFCBEAM', 'IFCMEMBER', 'IFCPLATE'] },
  { key: 'mobilier', label: 'Mobilier', types: ['IFCFURNISHINGELEMENT', 'IFCFURNITURE'] },
  {
    key: 'equipements',
    label: 'Équipements (sanitaires, chauffage…)',
    types: ['IFCFLOW', 'IFCSANITARY', 'IFCDISTRIBUTION', 'IFCENERGY', 'IFCAIRTERMINAL', 'IFCLIGHTFIXTURE', 'IFCELECTRIC'],
  },
  { key: 'pieces', label: 'Volumes des pièces', types: ['IFCSPACE'], hiddenByDefault: true },
  { key: 'ouvertures', label: 'Réservations (trous)', types: ['IFCOPENINGELEMENT'], hiddenByDefault: true },
  { key: 'terrain', label: 'Terrain', types: ['IFCSITE', 'IFCGEOGRAPHICELEMENT'] },
]

export const OTHER_GROUP = { key: 'autres', label: 'Autres éléments' }

export function ifcGroupOf(typeName: string): { key: string; label: string } {
  const t = typeName.toUpperCase()
  return IFC_GROUPS.find((g) => g.types.some((p) => t.startsWith(p))) ?? OTHER_GROUP
}

export function ifcGroupLabel(key: string): string {
  return IFC_GROUPS.find((g) => g.key === key)?.label ?? OTHER_GROUP.label
}
