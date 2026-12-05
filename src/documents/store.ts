import { useCallback, useEffect, useState } from 'react'
import { createIndexedDbBlobStore, createIndexedDbRepository } from '../storage/indexedDb'
import { previewKind, type CategoryId, type DocumentItem } from './model'

const documents = createIndexedDbRepository<DocumentItem>('documents')
const files = createIndexedDbBlobStore()

export function getDocumentFile(doc: DocumentItem): Promise<Blob | undefined> {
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
    async (fileList: File[], category: (file: File) => CategoryId) => {
      try {
        for (const file of fileList) {
          const fileId = await files.put(file)
          const isPdf = previewKind(file.type, file.name) === 'pdf'
          await documents.create({
            name: file.name,
            category: category(file),
            mimeType: file.type,
            size: file.size,
            fileId,
            text: isPdf ? await extractText(file) : undefined,
          })
        }
      } catch (e) {
        setError(
          `Import impossible : ${e instanceof Error ? e.message : String(e)}. L'espace de stockage du navigateur est peut-être plein.`,
        )
      }
      await refresh()
    },
    [refresh],
  )

  const update = useCallback(
    async (id: string, changes: Partial<Pick<DocumentItem, 'name' | 'category' | 'notes'>>) => {
      await documents.update(id, changes)
      await refresh()
    },
    [refresh],
  )

  const remove = useCallback(
    async (doc: DocumentItem) => {
      await documents.remove(doc.id)
      await files.remove(doc.fileId)
      await refresh()
    },
    [refresh],
  )

  return { items, error, clearError: () => setError(undefined), add, update, remove }
}
