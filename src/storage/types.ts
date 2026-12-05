/**
 * Contrat de stockage utilisé par toute l'application.
 *
 * Aujourd'hui il est implémenté avec IndexedDB (données du navigateur).
 * Plus tard, une implémentation qui parle à une vraie base de données
 * pourra le remplacer sans toucher aux écrans.
 */
export interface Entity {
  id: string
  createdAt: string
  updatedAt: string
}

export type NewEntity<T extends Entity> = Omit<T, 'id' | 'createdAt' | 'updatedAt'>

export interface Repository<T extends Entity> {
  list(): Promise<T[]>
  get(id: string): Promise<T | undefined>
  create(data: NewEntity<T>): Promise<T>
  update(id: string, changes: Partial<NewEntity<T>>): Promise<T>
  remove(id: string): Promise<void>
}

/** Stockage du contenu des fichiers. Renvoie un identifiant à conserver dans l'élément associé. */
export interface BlobStore {
  put(blob: Blob): Promise<string>
  get(id: string): Promise<Blob | undefined>
  remove(id: string): Promise<void>
}
