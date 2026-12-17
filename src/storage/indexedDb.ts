import { deleteDB, openDB, type IDBPDatabase } from 'idb'
import { dbNameFor, getCurrentProjectId } from '../projects/projects'
import type { BlobStore, Entity, NewEntity, Repository } from './types'

/**
 * Collections (« tables ») de données de l'application, une par type d'élément.
 * Ajouter un nom ici et incrémenter DB_VERSION pour créer une nouvelle collection.
 */
export const STORES = ['documents', 'echeances', 'observations', 'depenses', 'projets', 'budgets'] as const
export type StoreName = (typeof STORES)[number]

/** Collection qui contient le contenu des fichiers (PDF, images…). */
export const FILES_STORE = 'files'

const DB_VERSION = 5

let dbPromise: Promise<IDBPDatabase> | undefined
/** Projet dont la base est ouverte. Chaque projet a sa propre base. */
let openProjectId = getCurrentProjectId()

/** Change le projet dont les données sont lues et écrites. */
export function switchProjectDatabase(projectId: string): void {
  if (projectId === openProjectId) return
  const previous = dbPromise
  dbPromise = undefined
  openProjectId = projectId
  void previous?.then((db) => db.close()).catch(() => {})
}

export function currentDatabaseProject(): string {
  return openProjectId
}

/** Efface toutes les données d'un projet (irréversible). */
export async function deleteProjectDatabase(projectId: string): Promise<void> {
  if (projectId === openProjectId) throw new Error('Impossible d’effacer le projet ouvert.')
  await deleteDB(dbNameFor(projectId))
}

/** Ouvre la base d'un projet (créée si besoin), même si ce n'est pas le projet ouvert. */
export function openProjectDatabase(projectId: string): Promise<IDBPDatabase> {
  return openDB(dbNameFor(projectId), DB_VERSION, {
    upgrade(db) {
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' })
        }
      }
      if (!db.objectStoreNames.contains(FILES_STORE)) {
        db.createObjectStore(FILES_STORE)
      }
    },
  })
}

function getDb(): Promise<IDBPDatabase> {
  dbPromise ??= openProjectDatabase(openProjectId)
  return dbPromise
}

export function createIndexedDbRepository<T extends Entity>(store: StoreName): Repository<T> {
  return {
    async list() {
      const all = (await (await getDb()).getAll(store)) as T[]
      return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    },
    async get(id) {
      return (await (await getDb()).get(store, id)) as T | undefined
    },
    async create(data: NewEntity<T>) {
      const now = new Date().toISOString()
      const entity = { ...data, id: crypto.randomUUID(), createdAt: now, updatedAt: now } as T
      await (await getDb()).put(store, entity)
      return entity
    },
    async update(id, changes) {
      const db = await getDb()
      const existing = (await db.get(store, id)) as T | undefined
      if (!existing) throw new Error(`Élément introuvable : ${id}`)
      const updated = { ...existing, ...changes, id, updatedAt: new Date().toISOString() } as T
      await db.put(store, updated)
      return updated
    },
    async remove(id) {
      await (await getDb()).delete(store, id)
    },
  }
}

export function createIndexedDbBlobStore(): BlobStore {
  return {
    async put(blob) {
      const id = crypto.randomUUID()
      await (await getDb()).put(FILES_STORE, blob, id)
      return id
    },
    async get(id) {
      return (await (await getDb()).get(FILES_STORE, id)) as Blob | undefined
    },
    async remove(id) {
      await (await getDb()).delete(FILES_STORE, id)
    },
  }
}

/** Demande au navigateur de ne pas effacer les données en cas de manque de place. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  if (await navigator.storage.persisted()) return true
  return navigator.storage.persist()
}
