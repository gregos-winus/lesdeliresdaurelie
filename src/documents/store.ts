import { useCallback, useEffect, useState } from 'react'
import { createIndexedDbBlobStore, createIndexedDbRepository } from '../storage/indexedDb'
import type { CategoryId, DocumentItem } from './model'

const documents = createIndexedDbRepository<DocumentItem>('documents')
const files = createIndexedDbBlobStore()

export function getDocumentFile(doc: DocumentItem): Promise<Blob | undefined> {
  return files.get(doc.fileId)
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
          await documents.create({
            name: file.name,
            category: category(file),
            mimeType: file.type,
            size: file.size,
            fileId,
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
