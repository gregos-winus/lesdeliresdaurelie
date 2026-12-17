import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_PROJECT_ID,
  createProject,
  dbNameFor,
  getCurrentProjectId,
  listProjects,
  removeProject,
  setCurrentProjectId,
  updateProject,
} from './projects'
import {
  createIndexedDbRepository,
  deleteProjectDatabase,
  switchProjectDatabase,
} from '../storage/indexedDb'
import type { Entity } from '../storage/types'

class MemoryStorage {
  private data = new Map<string, string>()
  getItem(k: string) {
    return this.data.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.data.set(k, v)
  }
  removeItem(k: string) {
    this.data.delete(k)
  }
  clear() {
    this.data.clear()
  }
}

const mem = new MemoryStorage()
Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true })

beforeEach(() => mem.clear())

describe('liste des projets', () => {
  it('commence avec un projet qui garde la base existante', () => {
    expect(listProjects()).toHaveLength(1)
    expect(getCurrentProjectId()).toBe(DEFAULT_PROJECT_ID)
    expect(dbNameFor(DEFAULT_PROJECT_ID)).toBe('lesdeliresdaurelie')
  })

  it('crée, renomme, ouvre et supprime des projets', () => {
    const p = createProject('  Maison de Lyon ', '🏡')
    expect(listProjects().map((x) => x.name)).toEqual(['Mon projet', 'Maison de Lyon'])
    expect(dbNameFor(p.id)).not.toBe(dbNameFor(DEFAULT_PROJECT_ID))

    setCurrentProjectId(p.id)
    expect(getCurrentProjectId()).toBe(p.id)

    updateProject(p.id, { name: 'Appartement', icon: '🏢' })
    updateProject(p.id, { name: '   ' })
    expect(listProjects()[1]).toMatchObject({ name: 'Appartement', icon: '🏢' })

    removeProject(p.id)
    expect(listProjects()).toHaveLength(1)
    expect(getCurrentProjectId()).toBe(DEFAULT_PROJECT_ID)
  })

  it('garde toujours au moins un projet', () => {
    expect(() => removeProject(DEFAULT_PROJECT_ID)).toThrow()
  })
})

interface Item extends Entity {
  label: string
}

describe('données séparées par projet', () => {
  it("chaque projet ne voit que ses propres éléments", async () => {
    const repo = createIndexedDbRepository<Item>('echeances')
    switchProjectDatabase(DEFAULT_PROJECT_ID)
    await repo.create({ label: 'projet 1' })

    const other = createProject('Autre')
    switchProjectDatabase(other.id)
    expect(await repo.list()).toEqual([])
    await repo.create({ label: 'projet 2' })
    expect((await repo.list()).map((i) => i.label)).toEqual(['projet 2'])

    switchProjectDatabase(DEFAULT_PROJECT_ID)
    expect((await repo.list()).map((i) => i.label)).toEqual(['projet 1'])

    await deleteProjectDatabase(other.id)
    switchProjectDatabase(other.id)
    expect(await repo.list()).toEqual([])
    switchProjectDatabase(DEFAULT_PROJECT_ID)
  })
})
