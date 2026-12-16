import { useState } from 'react'

/** Ensemble d'identifiants cochés, pour le mode sélection. */
export function useSelection() {
  const [active, setActive] = useState(false)
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set())
  return {
    active,
    ids,
    start: () => setActive(true),
    stop: () => {
      setActive(false)
      setIds(new Set())
    },
    toggle: (id: string) =>
      setIds((prev) => {
        const next = new Set(prev)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      }),
    set: (list: string[]) => setIds(new Set(list)),
  }
}
