/// <reference types="node" />
import 'fake-indexeddb/auto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { payStatus, totals } from '../depenses/model'
import { paymentSummary } from '../echeancier/model'
import { listProjects, setCurrentProjectId } from '../projects/projects'
import { createIndexedDbBlobStore, createIndexedDbRepository, switchProjectDatabase } from '../storage/indexedDb'
import type { Depense } from '../depenses/model'
import type { DocumentItem } from '../documents/model'
import { APPELS, PROJECT, SITUATION } from './data'
import { buildExampleData, EXAMPLE_PROJECT_ID, exampleFiles, installExampleProject } from './seed'

const PUBLIC = fileURLToPath(new URL('../../public/exemple/', import.meta.url))

describe('données du projet exemple', () => {
  const data = buildExampleData()

  it('tient dans le budget global de 900 000 €', () => {
    const t = totals(data.depenses)
    expect(data.budgets[0].amount).toBe(90_000_000)
    expect(t.forecast).toBeLessThanOrEqual(90_000_000)
    expect(t.forecast).toBeGreaterThan(85_000_000)
    // Les budgets des lots font le budget global.
    expect(data.projets.reduce((s, p) => s + (p.budget ?? 0), 0)).toBe(90_000_000)
  })

  it('a des dépenses payées, avec acompte, à payer et un remboursement', () => {
    const statuses = new Set(data.depenses.map(payStatus))
    expect(statuses).toEqual(new Set(['paye', 'acompte', 'a_payer', 'rembourse']))
    for (const d of data.depenses) {
      expect(d.projectId && data.projets.some((p) => p.id === d.projectId)).toBe(true)
      // Aucun versement n'est daté après la situation du projet.
      for (const p of d.payments) expect(p.date <= SITUATION).toBe(true)
    }
  })

  it('les appels de fonds font 100 % du prix et 70 % sont réglés', () => {
    expect(APPELS.reduce((s, a) => s + a.pct, 0)).toBe(100)
    const vefa = data.depenses.find((d) => d.projectId === 'exemple-lot-vefa') as Depense
    expect(vefa.amount).toBe(PROJECT.price * 100)
    expect(vefa.payments.reduce((s, p) => s + p.amount, 0)).toBe(PROJECT.price * 70)
    const appels = data.echeances.filter((e) => e.title.startsWith('Appel de fonds'))
    expect(appels).toHaveLength(8)
    expect(paymentSummary(appels, SITUATION)).toMatchObject({ total: PROJECT.price * 100, paid: PROJECT.price * 70, late: 0 })
  })

  it('suit les travaux de janvier 2027 à juin 2028', () => {
    const travaux = data.echeances.filter((e) => e.kind === 'travaux')
    expect(travaux.map((t) => t.date).sort()[0]).toBe('2027-01-11')
    expect(travaux.map((t) => t.endDate!).sort().at(-1)! <= '2028-06-30').toBe(true)
    expect(new Set(travaux.map((t) => t.status))).toEqual(new Set(['termine', 'en_cours', 'prevu']))
  })

  it('place les observations sur le plan RDC', () => {
    const plan = data.documents.find((d) => d.name.startsWith('Plan RDC'))!
    expect(data.observations.length).toBeGreaterThan(5)
    for (const o of data.observations) {
      expect(o.pin?.docId).toBe(plan.id)
      expect(o.pin!.x).toBeGreaterThan(0)
      expect(o.pin!.x).toBeLessThan(1)
      expect(o.pin!.y).toBeGreaterThan(0)
      expect(o.pin!.y).toBeLessThan(1)
    }
  })

  it('range chaque document dans le bon onglet', () => {
    const byCat = (c: string) => data.documents.filter((d) => d.category === c).length
    expect(byCat('plans')).toBe(2)
    expect(byCat('plans3d')).toBe(1)
    expect(byCat('inspiration')).toBeGreaterThanOrEqual(8)
    expect(data.documents.filter((d) => d.category === 'inspiration').every((d) => d.room)).toBe(true)
  })

  it('a tous ses fichiers dans public/exemple', () => {
    for (const f of exampleFiles()) expect(existsSync(join(PUBLIC, f.path)), f.path).toBe(true)
  })
})

describe('installation du projet exemple', () => {
  beforeAll(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    })
    vi.stubGlobal('fetch', async (url: string) => {
      const path = join(PUBLIC, url.replace(/^.*\/exemple\//, ''))
      return existsSync(path) ? new Response(readFileSync(path)) : new Response('', { status: 404 })
    })
  })

  it('crée le projet, ses données et ses fichiers', async () => {
    const project = await installExampleProject()
    expect(project.id).toBe(EXAMPLE_PROJECT_ID)
    expect(listProjects().map((p) => p.id)).toContain(EXAMPLE_PROJECT_ID)

    setCurrentProjectId(EXAMPLE_PROJECT_ID)
    switchProjectDatabase(EXAMPLE_PROJECT_ID)
    const docs = await createIndexedDbRepository<DocumentItem>('documents').list()
    expect(docs.length).toBe(buildExampleData().documents.length)
    const glb = docs.find((d) => d.category === 'plans3d')!
    const blob = await createIndexedDbBlobStore().get(glb.fileId)
    expect(blob?.size).toBeGreaterThan(100_000)
    expect(glb.size).toBe(blob?.size)

    // Une deuxième installation remplace les données au lieu de les doubler.
    await installExampleProject()
    expect((await createIndexedDbRepository<Depense>('depenses').list()).length).toBe(buildExampleData().depenses.length)
  })
})
