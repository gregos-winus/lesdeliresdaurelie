import type { Entity } from '../storage/types'

export const CATEGORIES = [
  { id: 'plans', label: 'Plans du promoteur' },
  { id: 'plans3d', label: 'Plans 3D' },
  { id: 'cuisine', label: 'Cuisine' },
  { id: 'terrain', label: 'Terrain' },
  { id: 'devis', label: 'Devis et factures' },
  { id: 'echeancier', label: 'Appels de fonds et échéanciers' },
  { id: 'contrats', label: 'Contrats et administratif' },
  { id: 'photos', label: 'Photos de chantier' },
  { id: 'inspiration', label: 'Inspirations déco' },
  { id: 'autres', label: 'Autres' },
] as const

export type CategoryId = (typeof CATEGORIES)[number]['id']

export interface DocumentItem extends Entity {
  name: string
  category: CategoryId
  mimeType: string
  size: number
  /** Identifiant du contenu dans le BlobStore. Vide pour un simple lien (inspiration Instagram, Pinterest…). */
  fileId: string
  /** Lien d'origine (publication Instagram, épingle Pinterest, page produit…). */
  url?: string
  /** Pièce de la maison concernée (inspirations déco). */
  room?: string
  /** Produits trouvés pour une inspiration (où l'acheter, à quel prix). */
  references?: ProductRef[]
  notes?: string
  /** Texte extrait du PDF, pour la recherche. Absent tant que l'extraction n'a pas été faite. */
  text?: string
  /** Pourquoi l'app a choisi la catégorie à l'import (mots repérés). Effacé si la catégorie est changée à la main. */
  autoReasons?: string[]
  /** Indices visuels (aspect de plan dessiné, orientation), calculés à l'analyse. */
  hints?: { drawing?: boolean; landscape?: boolean }
  /** Date de l'analyse du contenu (texte du PDF, reconnaissance de texte des scans et photos). */
  analyzedAt?: string
  /** Réglages du document dans la visualisation 3D. Absent : valeurs par défaut (affiché). */
  scene?: SceneSettings
}

export interface ProductRef {
  id: string
  /** Marchand : Leroy Merlin, IKEA… */
  merchant: string
  /** Désignation du produit. */
  title?: string
  /** Prix en centimes. */
  price?: number
  url?: string
  notes?: string
  addedAt: string
}

export interface SceneSettings {
  visible: boolean
  /** Groupes masqués : « type:murs », « niveau:Étage 1 »… */
  hiddenGroups: string[]
  /** Largeur réelle du plan 2D, en mètres. */
  widthM?: number
}

export const ROOMS = [
  'Salon',
  'Salle à manger',
  'Cuisine',
  'Chambre',
  'Chambre enfant',
  'Salle de bain',
  'WC',
  'Entrée',
  'Bureau',
  'Buanderie',
  'Extérieur et jardin',
  'Façade',
] as const

export const NO_ROOM = 'Sans pièce'

/** Catégories affichées dans l'onglet Plans (et non dans Documents). */
export const PLAN_CATEGORIES: readonly CategoryId[] = ['plans', 'plans3d']

export function isPlan(doc: Pick<DocumentItem, 'category'>): boolean {
  return PLAN_CATEGORIES.includes(doc.category)
}

/** Onglet où se trouve un document. */
export function tabOf(doc: Pick<DocumentItem, 'category'>): 'plans' | 'inspirations' | 'documents' {
  if (isPlan(doc)) return 'plans'
  if (doc.category === 'inspiration') return 'inspirations'
  return 'documents'
}

export function isLink(doc: Pick<DocumentItem, 'fileId' | 'url'>): boolean {
  return !doc.fileId && !!doc.url
}

export function categoryLabel(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id
}

export type Preview = 'pdf' | 'image' | 'link' | 'none'

export function previewKind(mimeType: string, name: string): Preview {
  if (mimeType === 'text/uri-list') return 'link'
  if (mimeType === 'application/pdf' || name.toLowerCase().endsWith('.pdf')) return 'pdf'
  if (mimeType.startsWith('image/')) return 'image'
  return 'none'
}

/** Extension du fichier, point compris (« .pdf »), ou chaîne vide. */
export function extensionOf(name: string): string {
  const m = /\.[a-z0-9]{1,5}$/i.exec(name)
  return m ? m[0] : ''
}

/**
 * Nouveau nom saisi par l'utilisateur. On garde l'extension d'origine si elle a été effacée,
 * pour que le fichier reste lisible une fois téléchargé. Renvoie undefined si le nom est vide.
 */
export function renamed(oldName: string, input: string): string | undefined {
  const name = input.trim().replace(/[\\/:*?"<>|]+/g, '-')
  if (!name) return undefined
  const ext = extensionOf(oldName)
  return ext && !name.toLowerCase().endsWith(ext.toLowerCase()) ? name + ext : name
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`
}
