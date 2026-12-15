import { useCallback, useEffect, useState } from 'react'
import { createIndexedDbBlobStore, createIndexedDbRepository } from '../storage/indexedDb'
import { describeChanges, nextNumber, type Observation, type ObservationFields, type ObsPhoto } from './model'

const repo = createIndexedDbRepository<Observation>('observations')
const files = createIndexedDbBlobStore()

export function listObservations(): Promise<Observation[]> {
  return repo.list()
}

export function getPhoto(fileId: string): Promise<Blob | undefined> {
  return files.get(fileId)
}

function stamp(text: string) {
  return { at: new Date().toISOString(), text }
}

export function useObservations() {
  const [items, setItems] = useState<Observation[] | undefined>()
  const [error, setError] = useState<string | undefined>()

  const refresh = useCallback(async () => {
    try {
      setItems(await repo.list())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    repo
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

  const guard = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
      try {
        return await action()
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
        return undefined
      } finally {
        await refresh()
      }
    },
    [refresh],
  )

  const create = useCallback(
    (fields: ObservationFields, photos: File[] = []) =>
      guard(async () => {
        const all = await repo.list()
        return repo.create({
          ...fields,
          number: nextNumber(all),
          photos: await storePhotos(photos),
          comments: [],
          history: [stamp('Observation créée')],
        })
      }),
    [guard],
  )

  const update = useCallback(
    (id: string, changes: Partial<ObservationFields>) =>
      guard(async () => {
        const current = await repo.get(id)
        if (!current) return
        const lines = describeChanges(current, changes)
        if (!lines.length) return current
        return repo.update(id, { ...changes, history: [...current.history, ...lines.map(stamp)] })
      }),
    [guard],
  )

  const addPhotos = useCallback(
    (id: string, photos: File[]) =>
      guard(async () => {
        const current = await repo.get(id)
        if (!current || !photos.length) return
        const added = await storePhotos(photos)
        return repo.update(id, {
          photos: [...current.photos, ...added],
          history: [...current.history, stamp(added.length > 1 ? `${added.length} photos ajoutées` : 'Photo ajoutée')],
        })
      }),
    [guard],
  )

  const removePhoto = useCallback(
    (id: string, fileId: string) =>
      guard(async () => {
        const current = await repo.get(id)
        if (!current) return
        await files.remove(fileId)
        return repo.update(id, {
          photos: current.photos.filter((p) => p.fileId !== fileId),
          history: [...current.history, stamp('Photo supprimée')],
        })
      }),
    [guard],
  )

  const addComment = useCallback(
    (id: string, text: string) =>
      guard(async () => {
        const current = await repo.get(id)
        if (!current || !text.trim()) return
        const comment = { id: crypto.randomUUID(), text: text.trim(), at: new Date().toISOString() }
        return repo.update(id, { comments: [...current.comments, comment] })
      }),
    [guard],
  )

  const removeComment = useCallback(
    (id: string, commentId: string) =>
      guard(async () => {
        const current = await repo.get(id)
        if (!current) return
        return repo.update(id, { comments: current.comments.filter((c) => c.id !== commentId) })
      }),
    [guard],
  )

  const remove = useCallback(
    (o: Observation) =>
      guard(async () => {
        await repo.remove(o.id)
        for (const p of o.photos) await files.remove(p.fileId)
      }),
    [guard],
  )

  return {
    items,
    error,
    clearError: () => setError(undefined),
    create,
    update,
    addPhotos,
    removePhoto,
    addComment,
    removeComment,
    remove,
  }
}

async function storePhotos(photos: File[]): Promise<ObsPhoto[]> {
  const stored: ObsPhoto[] = []
  for (const file of photos) {
    const fileId = await files.put(file)
    // La date du fichier est celle de la prise de vue pour une photo de l'appareil.
    const takenAt = new Date(file.lastModified || Date.now()).toISOString()
    stored.push({ fileId, takenAt })
  }
  return stored
}
