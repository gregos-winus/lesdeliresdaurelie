import { useCallback, useEffect, useState } from 'react'
import { createIndexedDbBlobStore, createIndexedDbRepository } from '../storage/indexedDb'
import type { NewEntity } from '../storage/types'
import { todayIso } from '../echeancier/model'
import { missingOccurrences, newPayment, type Budget, type Depense, type ImportedRow, type Projet, type Receipt } from './model'

const depenses = createIndexedDbRepository<Depense>('depenses')
const projets = createIndexedDbRepository<Projet>('projets')
const budgets = createIndexedDbRepository<Budget>('budgets')
const files = createIndexedDbBlobStore()

export type DepenseFields = Omit<NewEntity<Depense>, 'receipts'>

export function listDepenses(): Promise<Depense[]> {
  return depenses.list()
}

export function getReceipt(fileId: string): Promise<Blob | undefined> {
  return files.get(fileId)
}

async function storeReceipts(photos: File[]): Promise<Receipt[]> {
  const stored: Receipt[] = []
  for (const f of photos) stored.push({ fileId: await files.put(f), name: f.name })
  return stored
}

interface Data {
  depenses: Depense[]
  projets: Projet[]
  budgets: Budget[]
}

async function load(): Promise<Data> {
  let list = await depenses.list()
  // Les dépenses récurrentes sont ajoutées automatiquement à chaque échéance passée.
  const missing = missingOccurrences(list, todayIso())
  if (missing.length) {
    for (const m of missing) await depenses.create(m)
    list = await depenses.list()
  }
  const [p, b] = await Promise.all([projets.list(), budgets.list()])
  return { depenses: list, projets: p, budgets: b }
}

/** Dépenses, projets et budgets, avec les opérations d'écriture. Recharge tout après chaque changement. */
export function useDepenses() {
  const [data, setData] = useState<Data | undefined>()
  const [error, setError] = useState<string | undefined>()

  const refresh = useCallback(async () => {
    try {
      setData(await load())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    load()
      .then((d) => !cancelled && setData(d))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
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

  return {
    data,
    error,
    clearError: () => setError(undefined),

    /** Crée la dépense avec ses reçus, ou la modifie en ajoutant les nouveaux reçus et en retirant ceux supprimés. */
    save: (id: string | undefined, fields: DepenseFields, newPhotos: File[], keptReceipts: Receipt[]) =>
      guard(async () => {
        const added = await storeReceipts(newPhotos)
        if (!id) return depenses.create({ ...fields, receipts: added })
        const current = await depenses.get(id)
        for (const r of current?.receipts ?? []) {
          if (!keptReceipts.some((k) => k.fileId === r.fileId)) await files.remove(r.fileId)
        }
        return depenses.update(id, { ...fields, receipts: [...keptReceipts, ...added] })
      }),

    remove: (d: Depense) =>
      guard(async () => {
        await depenses.remove(d.id)
        if (d.seriesId) {
          const tpl = await depenses.get(d.seriesId)
          if (tpl) await depenses.update(tpl.id, { skippedDates: [...(tpl.skippedDates ?? []), d.date] })
        }
        for (const r of d.receipts) await files.remove(r.fileId)
        // Une dépense récurrente supprimée ne crée plus d'occurrences ; celles déjà créées restent.
        for (const o of (await depenses.list()).filter((x) => x.seriesId === d.id)) {
          await depenses.update(o.id, { seriesId: undefined })
        }
      }),

    /** Solde le reste à payer d'une dépense à la date du jour. */
    payRest: (d: Depense, amount: number) =>
      guard(() =>
        depenses.update(d.id, { payments: [...d.payments, newPayment({ date: todayIso(), amount, payer: d.payer })] }),
      ),

    saveProjet: (id: string | undefined, fields: NewEntity<Projet>) =>
      guard(() => (id ? projets.update(id, fields) : projets.create(fields))),

    removeProjet: (id: string) =>
      guard(async () => {
        await projets.remove(id)
        for (const d of (await depenses.list()).filter((x) => x.projectId === id)) {
          await depenses.update(d.id, { projectId: undefined })
        }
      }),

    /** Fixe le budget global (category absente) ou d'une catégorie ; un montant vide le supprime. */
    setBudget: (category: string | undefined, amount: number | undefined) =>
      guard(async () => {
        const existing = (await budgets.list()).find((b) => b.category === category)
        if (amount === undefined || amount <= 0) {
          if (existing) await budgets.remove(existing.id)
        } else if (existing) await budgets.update(existing.id, { amount })
        else await budgets.create({ category, amount })
      }),

    importRows: (rows: ImportedRow[]) =>
      guard(async () => {
        const known = await projets.list()
        const projectId = async (name: string | undefined) => {
          if (!name) return undefined
          let p = known.find((x) => x.name.toLowerCase() === name.toLowerCase())
          if (!p) {
            p = await projets.create({ name })
            known.push(p)
          }
          return p.id
        }
        for (const r of rows) {
          const paid = r.kind === 'remboursement' ? 0 : Math.min(r.amount, r.paid ?? r.amount)
          await depenses.create({
            kind: r.kind,
            title: r.title,
            date: r.date,
            amount: r.amount,
            category: r.category,
            projectId: await projectId(r.project),
            merchant: r.merchant,
            payer: r.payer,
            payments: paid > 0 ? [newPayment({ date: r.date, amount: paid, payer: r.payer })] : [],
            receipts: [],
            notes: r.notes,
          })
        }
        return rows.length
      }),
  }
}
