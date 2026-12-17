import type { Observation } from '../chantier/model'
import type { Budget, Depense, Projet } from '../depenses/model'
import type { DocumentItem, ProductRef } from '../documents/model'
import type { Echeance } from '../echeancier/model'
import { SEARCH_SITES } from '../inspirations/references'
import { addProject, EXAMPLE_PROJECT_ID, listProjects, type ProjectInfo } from '../projects/projects'
import { FILES_STORE, openProjectDatabase } from '../storage/indexedDb'
import type { StoreName } from '../storage/indexedDb'
import {
  DEPENSES,
  DOCUMENTS,
  ECHEANCES,
  INSPIRATIONS,
  LOTS,
  OBSERVATIONS,
  PLANS,
  PROJECT,
  SITUATION,
  planPin,
} from './data'

/**
 * Projet exemple « Maison Les Tilleuls » : il remplit tous les onglets (documents, échéancier,
 * dépenses, suivi de chantier, inspirations, plans) pour montrer l'application avec un vrai projet.
 * Les fichiers (PDF, plans, maquette 3D, planches) sont servis avec l'app dans /exemple/.
 */

export { EXAMPLE_PROJECT_ID }

const cents = (euros: number) => Math.round(euros * 100)

/** Fichier à télécharger depuis /exemple/ et à ranger dans le projet. */
export interface ExampleFile {
  key: string
  path: string
  mimeType: string
}

const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  glb: 'model/gltf-binary',
}

function mimeOf(path: string): string {
  return MIME[path.split('.').pop() ?? ''] ?? 'application/octet-stream'
}

/** Tous les fichiers du projet exemple. La clé sert d'identifiant de fichier dans la base. */
export function exampleFiles(): ExampleFile[] {
  return [
    ...PLANS.map((p) => ({ key: `plan-${p.file}`, path: `plans/${p.file}`, mimeType: mimeOf(p.file) })),
    ...DOCUMENTS.map((d) => ({ key: `doc-${d.file}`, path: `documents/${d.file}`, mimeType: mimeOf(d.file) })),
    ...INSPIRATIONS.filter((i) => i.file).map((i) => ({
      key: `insp-${i.file}`,
      path: `inspirations/${i.file}.jpg`,
      mimeType: 'image/jpeg',
    })),
  ]
}

export interface ExampleData {
  documents: DocumentItem[]
  echeances: Echeance[]
  depenses: Depense[]
  projets: Projet[]
  budgets: Budget[]
  observations: Observation[]
}

/** Horodatage à une date donnée (midi, heure locale), pour que les listes gardent un ordre naturel. */
function at(date: string, minutes = 0): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d, 12, minutes).toISOString()
}

function entity(id: string, date: string, minutes = 0) {
  const stamp = at(date, minutes)
  return { id, createdAt: stamp, updatedAt: stamp }
}

/** Lien de recherche du marchand (comparateur de prix), s'il est connu. */
function merchantUrl(merchant: string, query: string): string | undefined {
  return SEARCH_SITES.find((s) => s.name === merchant)?.url(query)
}

/**
 * Construit toutes les données du projet exemple. sizes donne la taille de chaque fichier (par clé).
 * Pure : ne lit ni n'écrit rien, pour pouvoir être testée.
 */
export function buildExampleData(sizes: Record<string, number> = {}): ExampleData {
  const documents: DocumentItem[] = []
  let n = 0

  // Plans et maquette (onglet Plans 2D et 3D).
  for (const p of PLANS) {
    const key = `plan-${p.file}`
    const isImage = p.file.endsWith('.png')
    documents.push({
      ...entity(`exemple-${key}`, '2026-11-15', n++),
      name: p.name,
      category: p.category,
      mimeType: mimeOf(p.file),
      size: sizes[key] ?? 0,
      fileId: key,
      notes: p.notes,
      // Les plans 2D restent masqués dans la vue 3D : la maquette les remplace (on peut les afficher).
      scene: isImage ? { visible: false, hiddenGroups: [], widthM: p.widthM } : undefined,
      // Image déjà « lue » : pas de reconnaissance de texte à lancer, le texte sert à la recherche.
      analyzedAt: isImage ? at(SITUATION) : undefined,
      text: isImage ? `${p.name} ${p.notes ?? ''} Maison Les Tilleuls plain-pied 140 m² cuisine salon séjour chambres bureau salle de bain buanderie WC dressing jardin terrasse` : undefined,
    })
  }
  const planRdcId = documents.find((d) => d.fileId === 'plan-plan-rdc.png')!.id

  // Documents (contrats, appels de fonds, devis…). Les PDF sont lus par l'app à l'ouverture du projet.
  for (const d of DOCUMENTS) {
    const key = `doc-${d.file}`
    const isImage = d.file.endsWith('.png')
    documents.push({
      ...entity(`exemple-${key}`, '2026-12-01', n++),
      name: d.name,
      category: d.category,
      mimeType: mimeOf(d.file),
      size: sizes[key] ?? 0,
      fileId: key,
      notes: d.notes,
      analyzedAt: isImage ? at(SITUATION) : undefined,
      text: isImage ? `${d.name} ${d.notes ?? ''} îlot évacuation cuisine` : undefined,
    })
  }

  // Inspirations : planches d'ambiance et liens, avec les produits trouvés et leurs prix.
  for (const insp of INSPIRATIONS) {
    const key = insp.file ? `insp-${insp.file}` : ''
    const references: ProductRef[] = insp.references.map((r, i) => ({
      id: `exemple-ref-${insp.file ?? n}-${i}`,
      merchant: r.merchant,
      title: r.title,
      price: cents(r.price),
      url: merchantUrl(r.merchant, r.title),
      notes: 'Prix indicatif (projet exemple)',
      addedAt: at('2027-10-01', i),
    }))
    documents.push({
      ...entity(`exemple-insp-${insp.file ?? n}`, '2027-03-01', n++),
      name: insp.file ? `${insp.name}.jpg` : insp.name,
      category: 'inspiration',
      mimeType: insp.file ? 'image/jpeg' : 'text/uri-list',
      size: key ? (sizes[key] ?? 0) : 0,
      fileId: key,
      url: insp.url,
      room: insp.room,
      notes: insp.notes,
      references: references.length ? references : undefined,
      analyzedAt: insp.file ? at(SITUATION) : undefined,
      text: insp.file ? [insp.name, ...(insp.materials ?? [])].join(' ') : undefined,
    })
  }

  // Lots et budgets.
  const projets: Projet[] = LOTS.map((l, i) => ({
    ...entity(`exemple-lot-${l.key}`, '2026-09-20', i),
    name: l.name,
    budget: cents(l.budget),
  }))
  const lotId = (key: string) => `exemple-lot-${key}`
  const budgets: Budget[] = [{ ...entity('exemple-budget-global', '2026-09-20'), amount: cents(PROJECT.budget) }]

  const depenses: Depense[] = DEPENSES.map((d, i) => ({
    ...entity(`exemple-depense-${i + 1}`, d.date, i),
    kind: d.refund ? 'remboursement' : 'depense',
    title: d.title,
    date: d.date,
    amount: cents(d.amount),
    category: d.category,
    projectId: lotId(d.lot),
    merchant: d.merchant,
    payer: d.payer,
    payments: d.payments.map((p, j) => ({
      id: `exemple-paiement-${i + 1}-${j + 1}`,
      date: p.date,
      amount: cents(p.amount),
      payer: p.payer,
    })),
    receipts: [],
    notes: d.notes,
  }))

  const echeances: Echeance[] = ECHEANCES.map((e, i) => ({
    ...entity(`exemple-echeance-${i + 1}`, e.date, i),
    kind: e.kind,
    title: e.title,
    date: e.date,
    endDate: e.endDate,
    amount: e.amount === undefined ? undefined : cents(e.amount),
    status: e.status,
    who: e.who,
    notes: e.notes,
  }))

  const observations: Observation[] = OBSERVATIONS.map((o, i) => ({
    ...entity(`exemple-observation-${i + 1}`, o.created, i),
    number: i + 1,
    title: o.title,
    description: o.description,
    status: o.status,
    lot: o.lot,
    intervenant: o.intervenant,
    dueDate: o.dueDate,
    pin: { docId: planRdcId, page: 1, ...planPin(o.at.x, o.at.y) },
    photos: [],
    comments: o.comments.map((c, j) => ({ id: `exemple-commentaire-${i + 1}-${j + 1}`, text: c.text, at: new Date(c.at).toISOString() })),
    history: o.history.map((h) => ({ at: new Date(h.at).toISOString(), text: h.text })),
  }))

  return { documents, echeances, depenses, projets, budgets, observations }
}

/** Le projet exemple est-il déjà dans la liste des projets ? */
export function hasExampleProject(): boolean {
  return listProjects().some((p) => p.id === EXAMPLE_PROJECT_ID)
}

/**
 * Crée (ou recrée) le projet exemple : télécharge ses fichiers, remplit sa base et l'ajoute à
 * la liste des projets. Les données déjà présentes dans le projet exemple sont remplacées.
 * Renvoie le projet, à ouvrir ensuite.
 */
export async function installExampleProject(onProgress?: (done: number, total: number) => void): Promise<ProjectInfo> {
  const base = import.meta.env.BASE_URL
  const files = exampleFiles()
  const blobs = new Map<string, Blob>()
  let done = 0
  // Tous les fichiers sont téléchargés avant d'écrire quoi que ce soit : en cas d'erreur réseau, rien n'est à moitié créé.
  await Promise.all(
    files.map(async (f) => {
      const res = await fetch(`${base}exemple/${f.path}`)
      if (!res.ok) throw new Error(`fichier ${f.path} introuvable (${res.status})`)
      const blob = await res.blob()
      blobs.set(f.key, blob.type ? blob : new Blob([blob], { type: f.mimeType }))
      onProgress?.(++done, files.length)
    }),
  )
  const sizes = Object.fromEntries([...blobs].map(([k, b]) => [k, b.size]))
  const data = buildExampleData(sizes)

  const db = await openProjectDatabase(EXAMPLE_PROJECT_ID)
  try {
    const stores: StoreName[] = ['documents', 'echeances', 'observations', 'depenses', 'projets', 'budgets']
    const tx = db.transaction([...stores, FILES_STORE], 'readwrite')
    for (const s of [...stores, FILES_STORE]) await tx.objectStore(s).clear()
    for (const [key, blob] of blobs) await tx.objectStore(FILES_STORE).put(blob, key)
    const put = async (store: StoreName, items: { id: string }[]) => {
      for (const item of items) await tx.objectStore(store).put(item)
    }
    await put('documents', data.documents)
    await put('echeances', data.echeances)
    await put('observations', data.observations)
    await put('depenses', data.depenses)
    await put('projets', data.projets)
    await put('budgets', data.budgets)
    await tx.done
  } finally {
    db.close()
  }

  const project: ProjectInfo = {
    id: EXAMPLE_PROJECT_ID,
    name: PROJECT.name,
    icon: PROJECT.icon,
    createdAt: new Date().toISOString(),
  }
  addProject(project)
  return listProjects().find((p) => p.id === EXAMPLE_PROJECT_ID) ?? project
}
