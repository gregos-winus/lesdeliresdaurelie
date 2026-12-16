import { useEffect, useMemo, useState } from 'react'
import { categoryLabel, isPlan, type DocumentItem } from '../documents/model'
import { isAnalyzing, listDocuments, onDocumentsChanged } from '../documents/store'
import { kindInfo, formatDate, formatEuros, statusLabel, type Echeance } from '../echeancier/model'
import { createIndexedDbRepository } from '../storage/indexedDb'
import { formatNumber, statusInfo, type Observation } from '../chantier/model'
import { listObservations } from '../chantier/store'
import { formatEuros as euros, payStatusLabel, type Depense } from '../depenses/model'
import { listDepenses } from '../depenses/store'
import { Dashboard, Kpi, KpiRow } from '../ui/Dashboard'
import { buildIndex, search, type ResultType, type SearchEntry } from './searchIndex'

const echeances = createIndexedDbRepository<Echeance>('echeances')

const TYPE_LABELS: Record<ResultType, { label: string; icon: string }> = {
  plan: { label: 'Plans', icon: '📐' },
  document: { label: 'Documents', icon: '📁' },
  echeance: { label: 'Échéancier', icon: '📅' },
  observation: { label: 'Suivi de chantier', icon: '🦺' },
  depense: { label: 'Dépenses', icon: '💶' },
}

function documentEntry(d: DocumentItem): SearchEntry {
  return {
    key: `document:${d.id}`,
    type: isPlan(d) ? 'plan' : 'document',
    refId: d.id,
    title: d.name,
    subtitle: [categoryLabel(d.category), d.room].filter(Boolean).join(' · '),
    body: [d.notes, d.url, d.text, ...(d.references ?? []).flatMap((r) => [r.merchant, r.title, r.notes])]
      .filter(Boolean)
      .join('\n'),
  }
}

function echeanceEntry(e: Echeance): SearchEntry {
  const info = kindInfo(e.kind)
  return {
    key: `echeance:${e.id}`,
    type: 'echeance',
    refId: e.id,
    title: e.title,
    subtitle: [
      `${info.icon} ${info.label}`,
      formatDate(e.date) + (e.endDate ? ` → ${formatDate(e.endDate)}` : ''),
      e.who,
      e.amount !== undefined ? formatEuros(e.amount) : undefined,
      statusLabel(e.kind, e.status),
    ]
      .filter(Boolean)
      .join(' · '),
    body: e.notes ?? '',
  }
}

function observationEntry(o: Observation): SearchEntry {
  return {
    key: `observation:${o.id}`,
    type: 'observation',
    refId: o.id,
    title: `${formatNumber(o.number)} ${o.title}`,
    subtitle: [statusInfo(o.status).label, o.lot, o.intervenant].filter(Boolean).join(' · '),
    body: [o.description, ...o.comments.map((c) => c.text)].filter(Boolean).join('\n'),
  }
}

function depenseEntry(d: Depense): SearchEntry {
  return {
    key: `depense:${d.id}`,
    type: 'depense',
    refId: d.id,
    title: d.title,
    subtitle: [formatDate(d.date), d.category, d.merchant, d.payer, (d.kind === 'remboursement' ? '−' : '') + euros(d.amount), payStatusLabel(d)]
      .filter(Boolean)
      .join(' · '),
    body: d.notes ?? '',
  }
}

async function loadEntries(): Promise<SearchEntry[]> {
  const [docs, echs, obs, deps] = await Promise.all([listDocuments(), echeances.list(), listObservations(), listDepenses()])
  return [...docs.map(documentEntry), ...echs.map(echeanceEntry), ...obs.map(observationEntry), ...deps.map(depenseEntry)]
}

interface Props {
  query: string
  onQueryChange(q: string): void
  onOpen(type: ResultType, id: string): void
}

export default function SearchPage({ query, onQueryChange, onOpen }: Props) {
  const [entries, setEntries] = useState<SearchEntry[] | undefined>()
  const [indexing, setIndexing] = useState(false)

  useEffect(() => {
    let cancelled = false
    const reload = async () => {
      const list = await loadEntries()
      if (cancelled) return
      setEntries(list)
      setIndexing(list.some((e) => isAnalyzing(e.refId)))
    }
    void reload()
    // Le texte des scans et des photos arrive en arrière-plan : on met la recherche à jour.
    const unsubscribe = onDocumentsChanged(() => void reload())
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  const index = useMemo(() => (entries ? buildIndex(entries) : undefined), [entries])
  const hits = useMemo(() => (index ? search(index, query) : []), [index, query])

  const groups = (Object.keys(TYPE_LABELS) as ResultType[])
    .map((type) => ({ type, hits: hits.filter((h) => h.entry.type === type) }))
    .filter((g) => g.hits.length > 0)

  return (
    <div className="search-page">
      <div className="page-header">
        <h2>Rechercher</h2>
      </div>
      <input
        className="search"
        type="search"
        autoFocus
        placeholder="Mots-clés : carrelage, fondations, Dupont…"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        aria-label="Mots-clés"
      />
      <p className="muted search-help">
        Majuscules, accents et petites fautes de frappe sont ignorés. La recherche porte aussi sur le texte des PDF.
        {indexing && ' Lecture des documents en cours…'}
      </p>

      {entries && !query.trim() && (
        <Dashboard label="Contenu consultable">
          <h3 className="section-title">
            Contenu consultable <span className="muted">{entries.length} éléments</span>
          </h3>
          <KpiRow>
            {(Object.keys(TYPE_LABELS) as ResultType[]).map((type) => (
              <Kpi
                key={type}
                icon={TYPE_LABELS[type].icon}
                label={TYPE_LABELS[type].label}
                value={entries.filter((e) => e.type === type).length}
              />
            ))}
          </KpiRow>
        </Dashboard>
      )}

      {!entries ? (
        <p className="muted">Chargement…</p>
      ) : !query.trim() ? null : hits.length === 0 ? (
        <div className="empty">
          <p>Aucun résultat pour « {query} ».</p>
        </div>
      ) : (
        <>
          <p className="muted">
            {hits.length} résultat{hits.length > 1 ? 's' : ''}
          </p>
          {groups.map((g) => (
            <section key={g.type} className="month">
              <h3>
                {TYPE_LABELS[g.type].icon} {TYPE_LABELS[g.type].label}
              </h3>
              <ul className="doc-list">
                {g.hits.map((h) => (
                  <li key={h.entry.key}>
                    <button className="doc-row result" onClick={() => onOpen(h.entry.type, h.entry.refId)}>
                      <span className="doc-text">
                        <span className="doc-name">{h.entry.title}</span>
                        <span className="muted">{h.entry.subtitle}</span>
                        {h.snippet && (
                          <span className="snippet">
                            {h.snippet.map((s, i) =>
                              s.match ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>,
                            )}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  )
}
