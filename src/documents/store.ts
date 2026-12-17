import { useCallback, useEffect, useState } from 'react'
import { createIndexedDbBlobStore, createIndexedDbRepository } from '../storage/indexedDb'
import { classifyDocument } from './classify'
import { guessRoom } from '../inspirations/rooms'
import { previewKind, type CategoryId, type DocumentItem } from './model'

const documents = createIndexedDbRepository<DocumentItem>('documents')
const files = createIndexedDbBlobStore()

export type DocumentChanges = Partial<
  Pick<DocumentItem, 'name' | 'category' | 'notes' | 'scene' | 'room' | 'url' | 'references'>
>

export function getDocumentFile(doc: DocumentItem): Promise<Blob | undefined> {
  if (!doc.fileId) return Promise.resolve(undefined)
  return files.get(doc.fileId)
}

/** Ajoute une capture à un lien qui n'en a pas (le document devient une image qui garde son lien). */
export async function attachImage(doc: DocumentItem, file: File): Promise<void> {
  const fileId = await files.put(file)
  await documents.update(doc.id, { fileId, mimeType: file.type || 'image/png', size: file.size })
  notifyChanged()
}

export function listDocuments(): Promise<DocumentItem[]> {
  return documents.list()
}

// --- Changements et analyse en arrière-plan ---

const listeners = new Set<() => void>()

/** Prévient les écrans qu'un document a changé (analyse terminée, rangement…). */
export function onDocumentsChanged(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function notifyChanged() {
  for (const listener of listeners) listener()
}

/**
 * Nouveau rangement automatique d'un document, d'après son nom, son texte et son aspect.
 * Seulement si c'est l'app qui l'avait rangé : une catégorie choisie à la main n'est jamais changée.
 */
function autoPatch(doc: DocumentItem): Partial<DocumentItem> {
  if (doc.autoReasons === undefined) return {}
  const { category, reasons } = classifyDocument(doc.name, doc.mimeType, doc.text, doc.hints)
  return {
    category,
    autoReasons: reasons,
    room: category === 'inspiration' ? (doc.room ?? guessRoom(doc.name, doc.text)) : doc.room,
  }
}

const queue: string[] = []
const pending = new Set<string>()
let running = false

/** Le contenu du document est-il en cours de lecture ? */
export function isAnalyzing(id: string): boolean {
  return pending.has(id)
}

function needsAnalysis(doc: DocumentItem): boolean {
  return !!doc.fileId && !doc.analyzedAt && previewKind(doc.mimeType, doc.name) in { pdf: 1, image: 1 }
}

function queueAnalysis(ids: string[]) {
  for (const id of ids) {
    if (pending.has(id)) continue
    pending.add(id)
    queue.push(id)
  }
  if (ids.length) notifyChanged()
  void runQueue()
}

async function runQueue() {
  if (running) return
  running = true
  try {
    while (queue.length) {
      const id = queue.shift()!
      try {
        const doc = await documents.get(id)
        const blob = doc && (await files.get(doc.fileId))
        if (doc && blob) {
          const { analyzeFile } = await import('./analyze')
          const result = await analyzeFile(blob, doc.mimeType, doc.name)
          // Le document a pu être renommé ou rangé à la main pendant l'analyse : on relit la dernière version.
          const latest = await documents.get(id)
          if (latest) {
            const patch: Partial<DocumentItem> = {
              text: result?.text ?? latest.text,
              hints: result?.hints,
              analyzedAt: new Date().toISOString(),
            }
            await documents.update(id, { ...patch, ...autoPatch({ ...latest, ...patch }) })
          }
        }
      } catch {
        // Une analyse ratée ne doit pas bloquer les suivantes.
      } finally {
        pending.delete(id)
        notifyChanged()
      }
    }
  } finally {
    running = false
  }
}

/** Oublie les analyses en attente (changement de projet) : elles seront relancées à la prochaine ouverture du projet. */
export function clearAnalysisQueue(): void {
  queue.length = 0
  pending.clear()
}

/** Analyse les documents qui ne l'ont pas encore été (import avec une ancienne version de l'app). */
export async function analyzeExistingDocuments(): Promise<void> {
  const docs = await documents.list()
  queueAnalysis(docs.filter(needsAnalysis).map((d) => d.id))
}

export function useDocuments() {
  const [items, setItems] = useState<DocumentItem[] | undefined>()
  const [error, setError] = useState<string | undefined>()

  const refresh = useCallback(async () => {
    try {
      setItems(await documents.list())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  useEffect(() => onDocumentsChanged(() => void refresh()), [refresh])

  useEffect(() => {
    let cancelled = false
    documents
      .list()
      .then((list) => {
        if (!cancelled) setItems(list)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      cancelled = true
    }
  }, [])

  const add = useCallback(
    async (
      fileList: File[],
      forced?: { category: CategoryId; room?: string; url?: string },
    ): Promise<DocumentItem[]> => {
      const created: DocumentItem[] = []
      try {
        for (const file of fileList) {
          // Premier rangement d'après le nom ; le contenu est lu ensuite en arrière-plan.
          const auto = classifyDocument(file.name, file.type)
          const category = forced?.category ?? auto.category
          const fileId = await files.put(file)
          created.push(
            await documents.create({
              name: file.name,
              category,
              autoReasons: forced ? undefined : auto.reasons,
              mimeType: file.type,
              size: file.size,
              fileId,
              url: forced?.url,
              room: forced?.room ?? (category === 'inspiration' ? guessRoom(file.name) : undefined),
            }),
          )
        }
      } catch (e) {
        setError(
          `Import impossible : ${e instanceof Error ? e.message : String(e)}. L'espace de stockage du navigateur est peut-être plein.`,
        )
      }
      await refresh()
      queueAnalysis(created.filter(needsAnalysis).map((d) => d.id))
      return created
    },
    [refresh],
  )

  /** Ajoute un simple lien (sans fichier), par exemple une publication Instagram. */
  const addLink = useCallback(
    async (link: { url: string; name: string; category: CategoryId; room?: string; notes?: string }) => {
      const doc = await documents.create({
        ...link,
        mimeType: 'text/uri-list',
        size: 0,
        fileId: '',
      })
      await refresh()
      return doc
    },
    [refresh],
  )

  const update = useCallback(
    async (id: string, changes: DocumentChanges) => {
      const current = items?.find((d) => d.id === id) ?? (await documents.get(id))
      // Une catégorie choisie à la main remplace le choix automatique.
      // Un document rangé automatiquement est rangé à nouveau quand on le renomme (« Plan 2D » → Plans).
      const patch: Partial<DocumentItem> = changes.category
        ? { ...changes, autoReasons: undefined }
        : changes.name && current
          ? { ...changes, ...autoPatch({ ...current, ...changes }) }
          : changes
      // Affichage immédiat (cases à cocher réactives), puis enregistrement.
      setItems((prev) => prev?.map((d) => (d.id === id ? { ...d, ...patch } : d)))
      await documents.update(id, patch)
      await refresh()
    },
    [refresh, items],
  )

  /** Supprime un ou plusieurs documents (fichiers ou liens), avec leur fichier enregistré. */
  const remove = useCallback(
    async (docs: DocumentItem | DocumentItem[]) => {
      const list = Array.isArray(docs) ? docs : [docs]
      const ids = new Set(list.map((d) => d.id))
      // Disparaît tout de suite de l'écran, puis effacé du stockage.
      setItems((prev) => prev?.filter((d) => !ids.has(d.id)))
      try {
        for (const doc of list) {
          await documents.remove(doc.id)
          if (doc.fileId) await files.remove(doc.fileId)
        }
      } catch (e) {
        setError(`Suppression impossible : ${e instanceof Error ? e.message : String(e)}`)
      }
      await refresh()
    },
    [refresh],
  )

  return { items, error, clearError: () => setError(undefined), add, addLink, update, remove }
}
