import { useCallback, useEffect, useState } from 'react'
import { createIndexedDbBlobStore, createIndexedDbRepository } from '../storage/indexedDb'
import { classifyDocument } from './classify'
import { guessRoom } from '../inspirations/rooms'
import { previewKind, type CategoryId, type DocumentItem } from './model'

const documents = createIndexedDbRepository<DocumentItem>('documents')
const files = createIndexedDbBlobStore()

export type DocumentChanges = Partial<Pick<DocumentItem, 'name' | 'category' | 'notes' | 'scene' | 'room' | 'url'>>

export function getDocumentFile(doc: DocumentItem): Promise<Blob | undefined> {
  if (!doc.fileId) return Promise.resolve(undefined)
  return files.get(doc.fileId)
}

export function listDocuments(): Promise<DocumentItem[]> {
  return documents.list()
}

async function extractText(blob: Blob): Promise<string> {
  try {
    const { extractPdfText } = await import('./pdfText')
    return await extractPdfText(blob)
  } catch {
    return ''
  }
}

/** Extrait et enregistre le texte des PDF qui n'ont pas encore été analysés. Renvoie le nombre de PDF traités. */
export async function indexMissingPdfText(): Promise<number> {
  let count = 0
  for (const doc of await documents.list()) {
    if (doc.text !== undefined || previewKind(doc.mimeType, doc.name) !== 'pdf') continue
    const blob = await files.get(doc.fileId)
    await documents.update(doc.id, { text: blob ? await extractText(blob) : '' })
    count++
  }
  return count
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
    async (fileList: File[], forced?: { category: CategoryId; room?: string; url?: string }): Promise<DocumentItem[]> => {
      const created: DocumentItem[] = []
      try {
        for (const file of fileList) {
          const isPdf = previewKind(file.type, file.name) === 'pdf'
          const text = isPdf ? await extractText(file) : undefined
          const auto = classifyDocument(file.name, file.type, text)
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
              text,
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
      // Une catégorie choisie à la main remplace le choix automatique.
      const patch = changes.category ? { ...changes, autoReasons: undefined } : changes
      // Affichage immédiat (cases à cocher réactives), puis enregistrement.
      setItems((prev) => prev?.map((d) => (d.id === id ? { ...d, ...patch } : d)))
      await documents.update(id, patch)
      await refresh()
    },
    [refresh],
  )

  const remove = useCallback(
    async (doc: DocumentItem) => {
      await documents.remove(doc.id)
      if (doc.fileId) await files.remove(doc.fileId)
      await refresh()
    },
    [refresh],
  )

  return { items, error, clearError: () => setError(undefined), add, addLink, update, remove }
}
