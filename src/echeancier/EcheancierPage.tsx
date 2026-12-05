import { useMemo, useState } from 'react'
import { createIndexedDbRepository } from '../storage/indexedDb'
import { useCollection } from '../storage/useCollection'
import EcheanceForm from './EcheanceForm'
import {
  KINDS,
  formatDate,
  formatEuros,
  groupByMonth,
  isLate,
  kindInfo,
  monthLabel,
  paymentSummary,
  statusLabel,
  todayIso,
  type Echeance,
  type Kind,
} from './model'

const repo = createIndexedDbRepository<Echeance>('echeances')

type Filter = Kind | 'toutes'

interface Props {
  /** Échéance ouverte en modification, ou « new » pour en créer une (piloté par l'adresse de la page). */
  openId?: string
  onOpen(id: string | undefined): void
}

export default function EcheancierPage({ openId, onOpen }: Props) {
  const { items, error, clearError, create, update, remove } = useCollection(repo)
  const [filter, setFilter] = useState<Filter>('toutes')
  const [hideDone, setHideDone] = useState(false)
  const today = todayIso()

  const visible = useMemo(
    () =>
      (items ?? [])
        .filter((e) => filter === 'toutes' || e.kind === filter)
        .filter((e) => !hideDone || e.status !== 'termine'),
    [items, filter, hideDone],
  )
  const groups = useMemo(() => groupByMonth(visible), [visible])
  const summary = useMemo(() => paymentSummary(items ?? [], today), [items, today])
  const lateCount = (items ?? []).filter((e) => isLate(e, today)).length

  const editing = openId === 'new' ? 'new' : items?.find((e) => e.id === openId)
  if (editing) {
    const initial = editing === 'new' ? undefined : editing
    return (
      <EcheanceForm
        key={initial?.id ?? 'new'}
        initial={initial}
        defaultKind={filter === 'toutes' ? 'travaux' : filter}
        onCancel={() => onOpen(undefined)}
        onSave={(data) => {
          onOpen(undefined)
          void (initial ? update(initial.id, data) : create(data))
        }}
        onRemove={
          initial
            ? () => {
                onOpen(undefined)
                void remove(initial.id)
              }
            : undefined
        }
      />
    )
  }

  return (
    <div className="echeancier">
      <div className="page-header">
        <h2>Échéancier</h2>
        <button className="primary" onClick={() => onOpen('new')}>
          + Ajouter
        </button>
      </div>

      {error && (
        <p className="error" role="alert">
          {error} <button onClick={clearError}>OK</button>
        </p>
      )}

      {summary.total > 0 && (
        <div className="card summary">
          <div>
            <span className="muted">Total des paiements</span>
            <strong>{formatEuros(summary.total)}</strong>
          </div>
          <div>
            <span className="muted">Payé</span>
            <strong className="ok">{formatEuros(summary.paid)}</strong>
          </div>
          <div>
            <span className="muted">Reste à payer</span>
            <strong>{formatEuros(summary.remaining)}</strong>
          </div>
          <div className="progress" aria-label="Part payée">
            <span style={{ width: `${Math.round((summary.paid / summary.total) * 100)}%` }} />
          </div>
          {summary.late > 0 && <p className="late-note">⚠️ {formatEuros(summary.late)} en retard de paiement</p>}
        </div>
      )}

      {lateCount > 0 && summary.late === 0 && (
        <p className="late-note">
          ⚠️ {lateCount} échéance{lateCount > 1 ? 's' : ''} en retard
        </p>
      )}

      <div className="chips" role="tablist">
        {[{ id: 'toutes' as const, label: 'Tout', icon: '' }, ...KINDS].map((k) => (
          <button
            key={k.id}
            role="tab"
            aria-selected={filter === k.id}
            className={filter === k.id ? 'chip active' : 'chip'}
            onClick={() => setFilter(k.id)}
          >
            {k.icon} {k.label}
          </button>
        ))}
        <label className="chip toggle">
          <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} /> Masquer
          terminés
        </label>
      </div>

      {items === undefined ? (
        <p className="muted">Chargement…</p>
      ) : groups.length === 0 ? (
        <div className="empty">
          <p>Aucune échéance.</p>
          <p className="muted">Ajoutez les étapes du chantier, les appels de fonds ou les rendez-vous importants.</p>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.month} className="month">
            <h3>{monthLabel(g.month)}</h3>
            <ul className="doc-list">
              {g.items.map((e) => {
                const late = isLate(e, today)
                return (
                  <li key={e.id}>
                    <div className={`echeance-row${e.status === 'termine' ? ' done' : ''}${late ? ' late' : ''}`}>
                      <button
                        className="check"
                        aria-label={e.status === 'termine' ? 'Marquer comme non terminé' : 'Marquer comme terminé'}
                        onClick={() => void update(e.id, { status: e.status === 'termine' ? 'prevu' : 'termine' })}
                      >
                        {e.status === 'termine' ? '✓' : ''}
                      </button>
                      <button className="echeance-main" onClick={() => onOpen(e.id)}>
                        <span className="doc-name">
                          {kindInfo(e.kind).icon} {e.title}
                        </span>
                        <span className="muted">
                          {formatDate(e.date)}
                          {e.endDate ? ` → ${formatDate(e.endDate)}` : ''}
                          {e.who ? ` · ${e.who}` : ''} · {late ? 'En retard' : statusLabel(e.kind, e.status)}
                        </span>
                      </button>
                      {e.amount !== undefined && <span className="amount">{formatEuros(e.amount)}</span>}
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
