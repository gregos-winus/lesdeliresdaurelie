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

import { Dashboard, Kpi, KpiRow, Meter, MiniList, Panel, PanelGrid } from '../ui/Dashboard'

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
  const upcoming = useMemo(
    () =>
      (items ?? [])
        .filter((e) => e.status !== 'termine')
        .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
        .slice(0, 5),
    [items],
  )
  const next = upcoming.find((e) => e.date >= today)
  const works = (items ?? []).filter((e) => e.kind === 'travaux')
  const worksDone = works.filter((e) => e.status === 'termine').length
  const worksRunning = works.filter((e) => e.status === 'en_cours').length
  const in30 = (() => {
    const [y, m, day] = today.split('-').map(Number)
    const d = new Date(y, m - 1, day + 30)
    return todayIso(d)
  })()
  const soon = (items ?? []).filter((e) => e.status !== 'termine' && e.date >= today && e.date <= in30).length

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

      {(items?.length ?? 0) > 0 && (
        <Dashboard label="Tableau de bord de l'échéancier">
          <KpiRow>
            <Kpi
              icon="⏭️"
              label="Prochaine échéance"
              value={<span className="small">{next ? formatDate(next.date) : '—'}</span>}
              hint={next ? next.title : 'Rien de prévu'}
              tone="accent"
              onClick={next ? () => onOpen(next.id) : undefined}
            />
            <Kpi icon="🗓️" label="Dans les 30 jours" value={soon} hint={`échéance${soon > 1 ? 's' : ''} à venir`} />
            <Kpi
              icon="⚠️"
              label="En retard"
              value={lateCount}
              tone={lateCount ? 'danger' : 'good'}
              hint={lateCount ? 'à traiter en priorité' : 'tout est à jour'}
            />
            <Kpi
              icon="🏗️"
              label="Avancement des travaux"
              value={works.length ? `${Math.round((worksDone / works.length) * 100)} %` : '—'}
              progress={works.length ? worksDone / works.length : undefined}
              tone="good"
              hint={works.length ? `${worksDone} terminé${worksDone > 1 ? 's' : ''} sur ${works.length}, ${worksRunning} en cours` : 'Aucune étape de travaux'}
            />
          </KpiRow>
          <PanelGrid>
            <Panel title="À venir">
              <MiniList empty="Tout est terminé 🎉">
                {upcoming.map((e) => {
                  const late = isLate(e, today)
                  const [, m, d] = e.date.split('-').map(Number)
                  return (
                    <li key={e.id}>
                      <button onClick={() => onOpen(e.id)}>
                        <span className={late ? 'mini-date late' : 'mini-date'}>
                          <b>{d}</b>
                          <small>{new Date(2000, m - 1, 1).toLocaleDateString('fr-FR', { month: 'short' })}</small>
                        </span>
                        <span className="mini-text">
                          <span className="mini-title">
                            {kindInfo(e.kind).icon} {e.title}
                          </span>
                          <span className="muted">
                            {late ? 'En retard' : statusLabel(e.kind, e.status)}
                            {e.who ? ` · ${e.who}` : ''}
                          </span>
                        </span>
                        {e.amount !== undefined && <span className="mini-side">{formatEuros(e.amount)}</span>}
                      </button>
                    </li>
                  )
                })}
              </MiniList>
            </Panel>
            <Panel title="Paiements">
              {summary.total > 0 ? (
                <>
                  <div className="kpi-value">
                    {formatEuros(summary.paid)} <small>payés sur {formatEuros(summary.total)}</small>
                  </div>
                  <Meter value={summary.paid / summary.total} tone="good" label="Part payée" />
                  <div className="figures">
                    <span>
                      <span className="muted">Payé</span>
                      <b className="ok">{Math.round((summary.paid / summary.total) * 100)} %</b>
                    </span>
                    <span>
                      <span className="muted">Reste à payer</span>
                      <b>{formatEuros(summary.remaining)}</b>
                    </span>
                    {summary.late > 0 && (
                      <span>
                        <span className="muted">En retard</span>
                        <b className="late-text">{formatEuros(summary.late)}</b>
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="muted">Ajoutez des échéances de type « Paiements » avec un montant pour suivre ce qui est payé.</p>
              )}
            </Panel>
          </PanelGrid>
        </Dashboard>
      )}

      <h3 className="section-title">Calendrier</h3>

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
