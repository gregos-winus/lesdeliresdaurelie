import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createIndexedDbRepository } from './indexedDb'
import type { Entity } from './types'

interface Item extends Entity {
  label: string
}

describe('createIndexedDbRepository', () => {
  const repo = createIndexedDbRepository<Item>('items')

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
