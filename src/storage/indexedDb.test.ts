import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createIndexedDbBlobStore, createIndexedDbRepository } from './indexedDb'
import type { Entity } from './types'

interface Item extends Entity {
  label: string
}

describe('createIndexedDbRepository', () => {
  const repo = createIndexedDbRepository<Item>('documents')

  it('crée, lit, modifie et supprime un élément', async () => {
    const created = await repo.create({ label: 'premier' })
    expect(created.id).toBeTruthy()
    expect(await repo.get(created.id)).toEqual(created)

    const updated = await repo.update(created.id, { label: 'modifié' })
    expect(updated.label).toBe('modifié')
    expect(updated.createdAt).toBe(created.createdAt)

    expect((await repo.list()).map((i) => i.label)).toContain('modifié')

    await repo.remove(created.id)
    expect(await repo.get(created.id)).toBeUndefined()
  })

  it("refuse de modifier un élément qui n'existe pas", async () => {
    await expect(repo.update('inconnu', { label: 'x' })).rejects.toThrow()
  })
})

describe('createIndexedDbBlobStore', () => {
  const files = createIndexedDbBlobStore()

  it('enregistre, relit et supprime un fichier', async () => {
    const id = await files.put(new Blob(['bonjour'], { type: 'text/plain' }))
    const blob = await files.get(id)
    expect(blob).toBeDefined()
    expect(blob!.size).toBe(7)
    await files.remove(id)
    expect(await files.get(id)).toBeUndefined()
  })
})
