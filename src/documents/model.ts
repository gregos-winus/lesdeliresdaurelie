import type { Entity } from '../storage/types'

export const CATEGORIES = [
  { id: 'plans', label: 'Plans du promoteur' },
  { id: 'plans3d', label: 'Plans 3D' },
  { id: 'cuisine', label: 'Cuisine' },
  { id: 'terrain', label: 'Terrain' },
  { id: 'devis', label: 'Devis' },
  { id: 'contrats', label: 'Contrats et administratif' },
  { id: 'autres', label: 'Autres' },
] as const

export type CategoryId = (typeof CATEGORIES)[number]['id']

export interface DocumentItem extends Entity {
  name: string
  category: CategoryId
  mimeType: string
  size: number
  /** Identifiant du contenu dans le BlobStore. */
  fileId: string
  notes?: string
  /** Texte extrait du PDF, pour la recherche. Absent tant que l'extraction n'a pas été faite. */
  text?: string
}

export function categoryLabel(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id
}

export type Preview = 'pdf' | 'image' | 'none'

export function previewKind(mimeType: string, name: string): Preview {
  if (mimeType === 'application/pdf' || name.toLowerCase().endsWith('.pdf')) return 'pdf'
  if (mimeType.startsWith('image/')) return 'image'
  return 'none'
}

/** Devine une catégorie à partir du nom du fichier, sinon renvoie la catégorie par défaut. */
export function guessCategory(name: string, fallback: CategoryId): CategoryId {
  const n = name.toLowerCase()
  if (/\.(ifc|gltf|glb|obj|skp|3ds|fbx|dae|stl)$/.test(n)) return 'plans3d'
  if (/devis|facture/.test(n)) return 'devis'
  if (/cuisin/.test(n)) return 'cuisine'
  if (/cadastr|bornage|terrain|parcelle/.test(n)) return 'terrain'
  if (/contrat|ccmi|permis|notaire|assurance/.test(n)) return 'contrats'
  if (/plan|fa[cç]ade|coupe|masse/.test(n)) return 'plans'
  return fallback
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`
}
