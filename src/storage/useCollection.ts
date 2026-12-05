import { useCallback, useEffect, useState } from 'react'
import type { Entity, NewEntity, Repository } from './types'

/** Charge une collection et expose les opérations d'écriture, en rechargeant la liste après chaque changement. */
export function useCollection<T extends Entity>(repo: Repository<T>) {
  const [items, setItems] = useState<T[] | undefined>()
  const [error, setError] = useState<string | undefined>()

  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      try {
        await action()
        setItems(await repo.list())
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    },
    [repo],
  )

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
  }, [repo])

  return {
    items,
    error,
    clearError: () => setError(undefined),
    create: (data: NewEntity<T>) => run(() => repo.create(data)),
    update: (id: string, changes: Partial<NewEntity<T>>) => run(() => repo.update(id, changes)),
    remove: (id: string) => run(() => repo.remove(id)),
  }
}
