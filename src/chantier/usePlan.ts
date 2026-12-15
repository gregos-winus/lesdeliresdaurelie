import { useEffect, useState } from 'react'
import { isPlan, previewKind, type DocumentItem } from '../documents/model'
import { getDocumentFile } from '../documents/store'
import { loadPlan, type LoadedPlan } from './planRender'

/** Plans sur lesquels on peut poser des repères : PDF ou images rangés dans l'onglet Plans. */
export function pinnablePlans(docs: DocumentItem[]): DocumentItem[] {
  return docs.filter((d) => isPlan(d) && !!d.fileId && ['pdf', 'image'].includes(previewKind(d.mimeType, d.name)))
}

export function usePlan(doc: DocumentItem | undefined): { plan?: LoadedPlan; error?: string } {
  const [state, setState] = useState<{ id?: string; plan?: LoadedPlan; error?: string }>({})

  // On ne recharge que si le fichier change (pas à chaque modification des notes du plan).
  const id = doc?.id
  const fileId = doc?.fileId
  const mimeType = doc?.mimeType ?? ''
  const name = doc?.name ?? ''

  useEffect(() => {
    if (!id || !fileId) return
    let cancelled = false
    let loaded: LoadedPlan | undefined
    void (async () => {
      try {
        const blob = await getDocumentFile({ fileId } as DocumentItem)
        if (!blob) throw new Error('fichier introuvable')
        loaded = await loadPlan(blob, mimeType, name)
        if (cancelled) loaded.destroy()
        else setState({ id, plan: loaded })
      } catch (e) {
        if (!cancelled) setState({ id, error: e instanceof Error ? e.message : String(e) })
      }
    })()
    return () => {
      cancelled = true
      loaded?.destroy()
      // Un plan fermé ne doit plus être affiché, même s'il est rouvert juste après.
      setState((s) => (s.plan && s.plan === loaded ? {} : s))
    }
  }, [id, fileId, mimeType, name])

  return state.id === id ? { plan: state.plan, error: state.error } : {}
}
