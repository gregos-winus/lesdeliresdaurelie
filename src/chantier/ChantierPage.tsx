import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import type { DocumentItem } from '../documents/model'
import { listDocuments, onDocumentsChanged } from '../documents/store'
import { todayIso } from '../echeancier/model'
import ObservationForm from './ObservationForm'
import PlanCanvas, { type CanvasPin } from './PlanCanvas'
import { pinnablePlans, usePlan } from './usePlan'
import { useObservations } from './store'
import {
  DEFAULT_LOTS,
  NO_LOT,
  OBS_STATUSES,
  applyFilter,
  countByStatus,
  distinctValues,
  formatNumber,
  formatShortDate,
  isOverdue,
  isResolved,
  statsByLot,
  statusInfo,
  type ObsFilter,
  type Observation,
  type PlanPin,
} from './model'

import { BarList, Dashboard, Kpi, KpiRow, Meter, Panel, PanelGrid } from '../ui/Dashboard'

const ReportView = lazy(() => import('./ReportView'))

interface Props {
  /** Observation ouverte, « new » pour en créer une, ou « rapport ». Piloté par l'adresse de la page. */
  openId?: string
  onOpen(id: string | undefined): void
}

type View = 'liste' | 'plans'

function usePlanDocuments(): DocumentItem[] | undefined {
  const [docs, setDocs] = useState<DocumentItem[] | undefined>()
  useEffect(() => {
    let cancelled = false
    const load = () =>
      void listDocuments().then((list) => {
        if (!cancelled) setDocs(pinnablePlans(list))
      })
    load()
    const unsubscribe = onDocumentsChanged(load)
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])
  return docs
}

export default function ChantierPage({ openId, onOpen }: Props) {
  const obs = useObservations()
  const plans = usePlanDocuments()
  const [view, setView] = useState<View>('liste')
  const [filter, setFilter] = useState<ObsFilter>({ status: 'actives' })
  const [planId, setPlanId] = useState<string | undefined>()
  const [page, setPage] = useState(1)
  const [placing, setPlacing] = useState(false)
  const [draft, setDraft] = useState<{ x: number; y: number } | undefined>()
  /** Observation dont on déplace (ou place) le repère. */
  const [moving, setMoving] = useState<string | undefined>()
  /** Repère choisi pour la nouvelle observation. */
  const [newPin, setNewPin] = useState<PlanPin | undefined>()
  const today = todayIso()

  const items = useMemo(() => obs.items ?? [], [obs.items])
  const currentPlan = plans?.find((p) => p.id === planId) ?? plans?.[0]
  const { plan, error: planError } = usePlan(view === 'plans' ? currentPlan : undefined)
  const planName = (docId: string) => plans?.find((p) => p.id === docId)?.name

  const lots = useMemo(() => distinctValues(items.map((o) => o.lot), DEFAULT_LOTS), [items])
  const intervenants = useMemo(() => distinctValues(items.map((o) => o.intervenant)), [items])
  const visible = useMemo(
    () => applyFilter(items, filter).sort((a, b) => b.number - a.number),
    [items, filter],
  )
  const counts = useMemo(() => countByStatus(items), [items])
  const byLot = useMemo(() => statsByLot(items), [items])
  const resolved = items.filter(isResolved).length
  const overdue = items.filter((o) => isOverdue(o, today)).length

  const showOnPlan = (pin: PlanPin) => {
    setPlanId(pin.docId)
    setPage(pin.page)
    setView('plans')
    onOpen(undefined)
  }

  const startMove = (o: Observation) => {
    setMoving(o.id)
    setPlacing(true)
    setDraft(undefined)
    if (o.pin) {
      setPlanId(o.pin.docId)
      setPage(o.pin.page)
    }
    setView('plans')
    onOpen(undefined)
  }

  const cancelPlacing = () => {
    setPlacing(false)
    setDraft(undefined)
    setMoving(undefined)
  }

  const confirmDraft = () => {
    if (!draft || !currentPlan) return
    const pin: PlanPin = { docId: currentPlan.id, page, x: draft.x, y: draft.y }
    if (moving) {
      void obs.update(moving, { pin })
      const id = moving
      cancelPlacing()
      onOpen(id)
    } else {
      setNewPin(pin)
      cancelPlacing()
      onOpen('new')
    }
  }

  if (openId === 'rapport') {
    return (
      <Suspense fallback={<p className="muted">Préparation du rapport…</p>}>
        <ReportView items={visible} filter={filter} plans={plans ?? []} onClose={() => onOpen(undefined)} />
      </Suspense>
    )
  }

  const editing = openId === 'new' ? 'new' : items.find((o) => o.id === openId)
  if (editing) {
    const initial = editing === 'new' ? undefined : editing
    const close = () => {
      setNewPin(undefined)
      onOpen(undefined)
    }
    return (
      <ObservationForm
        key={initial?.id ?? 'new'}
        initial={initial}
        pin={newPin}
        planName={planName}
        lots={lots}
        intervenants={intervenants}
        onCancel={close}
        onSave={(fields, photos) => {
          close()
          void (initial ? obs.update(initial.id, fields) : obs.create(fields, photos))
        }}
        onRemove={
          initial
            ? () => {
                close()
                void obs.remove(initial)
              }
            : undefined
        }
        onAddPhotos={initial ? (files) => void obs.addPhotos(initial.id, files) : undefined}
        onRemovePhoto={initial ? (fileId) => void obs.removePhoto(initial.id, fileId) : undefined}
        onAddComment={initial ? (text) => void obs.addComment(initial.id, text) : undefined}
        onRemoveComment={initial ? (id) => void obs.removeComment(initial.id, id) : undefined}
        onShowOnPlan={initial?.pin ? () => showOnPlan(initial.pin!) : undefined}
        onMovePin={initial && plans?.length ? () => startMove(initial) : undefined}
        onRemovePin={initial?.pin ? () => void obs.update(initial.id, { pin: undefined }) : undefined}
      />
    )
  }

  const pins: CanvasPin[] =
    currentPlan && view === 'plans'
      ? applyFilter(items, { ...filter, docId: currentPlan.id })
          .filter((o) => o.pin!.page === page && o.id !== moving)
          .map((o) => ({
            id: o.id,
            x: o.pin!.x,
            y: o.pin!.y,
            label: String(o.number),
            color: statusInfo(o.status).color,
            title: o.title,
          }))
      : []

  return (
    <div className="chantier">
      <div className="page-header">
        <h2>Suivi de chantier</h2>
        <div className="header-actions">
          <button onClick={() => onOpen('rapport')} disabled={!items.length}>
            📄 Rapport
          </button>
          <button
            className="primary"
            onClick={() => {
              setNewPin(undefined)
              onOpen('new')
            }}
          >
            + Observation
          </button>
        </div>
      </div>

      {obs.error && (
        <p className="error" role="alert">
          {obs.error} <button onClick={obs.clearError}>OK</button>
        </p>
      )}

      {items.length > 0 && (
        <Dashboard label="Tableau de bord du chantier">
          <KpiRow>
            {counts.map((c) => (
              <Kpi
                key={c.status}
                label={c.label}
                value={c.count}
                color={c.color}
                tone="accent"
                active={filter.status === c.status}
                hint={`${Math.round((c.count / items.length) * 100)} % des observations`}
                onClick={() => setFilter((f) => ({ ...f, status: f.status === c.status ? undefined : c.status }))}
              />
            ))}
          </KpiRow>
          <PanelGrid>
            <Panel title="Avancement">
              <div className="kpi-value">
                {Math.round((resolved / items.length) * 100)} % <small>résolues</small>
              </div>
              <Meter value={resolved / items.length} tone="good" label="Part des observations résolues" />
              <div className="figures">
                <span>
                  <span className="muted">Résolues</span>
                  <b className="ok">{resolved}</b>
                </span>
                <span>
                  <span className="muted">À traiter</span>
                  <b>{items.length - resolved}</b>
                </span>
                <span>
                  <span className="muted">En retard</span>
                  <b className={overdue ? 'late-text' : undefined}>{overdue}</b>
                </span>
                <span>
                  <span className="muted">Placées sur un plan</span>
                  <b>{items.filter((o) => o.pin).length}</b>
                </span>
              </div>
            </Panel>
            {byLot.length > 0 && (
              <Panel
                title="À traiter par lot"
                action={
                  filter.lot && (
                    <button className="link-button" onClick={() => setFilter((f) => ({ ...f, lot: undefined }))}>
                      Tous les lots
                    </button>
                  )
                }
              >
                <BarList
                  items={byLot.map((s) => ({
                    key: s.lot,
                    label: s.lot,
                    value: s.open,
                    display: `${s.open} à traiter`,
                    hint: `${Math.round(s.rate * 100)} % résolu (${s.resolved} sur ${s.total})`,
                  }))}
                  selected={filter.lot}
                  onSelect={(lot) => setFilter((f) => ({ ...f, lot: f.lot === lot ? undefined : lot }))}
                  limit={5}
                />
              </Panel>
            )}
          </PanelGrid>
        </Dashboard>
      )}

      <h3 className="section-title">Observations</h3>

      <div className="chips" role="tablist">
        {[
          { id: 'actives' as const, label: 'À traiter' },
          { id: undefined, label: 'Toutes' },
          ...OBS_STATUSES.map((s) => ({ id: s.id, label: s.label })),
        ].map((s) => (
          <button
            key={s.id ?? 'toutes'}
            role="tab"
            aria-selected={filter.status === s.id}
            className={filter.status === s.id ? 'chip active' : 'chip'}
            onClick={() => setFilter((f) => ({ ...f, status: s.id }))}
          >
            {s.label}
          </button>
        ))}
      </div>

      {items.length > 0 && (
        <div className="obs-filters">
          <select
            value={filter.lot ?? ''}
            onChange={(e) => setFilter((f) => ({ ...f, lot: e.target.value || undefined }))}
            aria-label="Filtrer par lot"
          >
            <option value="">Tous les lots</option>
            {byLot.map((s) => (
              <option key={s.lot} value={s.lot}>
                {s.lot}
              </option>
            ))}
          </select>
          <select
            value={filter.intervenant ?? ''}
            onChange={(e) => setFilter((f) => ({ ...f, intervenant: e.target.value || undefined }))}
            aria-label="Filtrer par intervenant"
          >
            <option value="">Tous les intervenants</option>
            {intervenants.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="segmented view-switch" role="radiogroup" aria-label="Affichage">
        {(
          [
            ['liste', '☰ Liste'],
            ['plans', '📐 Sur les plans'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={view === id}
            className={view === id ? 'active' : ''}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {view === 'liste' ? (
        obs.items === undefined ? (
          <p className="muted">Chargement…</p>
        ) : visible.length === 0 ? (
          <div className="empty">
            <p>{items.length ? 'Aucune observation avec ces filtres.' : 'Aucune observation pour le moment.'}</p>
            <p className="muted">
              Notez chaque réserve ou point à corriger lors des visites, avec une photo et sa place sur le plan.
            </p>
          </div>
        ) : (
          <ul className="doc-list">
            {visible.map((o) => {
              const info = statusInfo(o.status)
              const late = isOverdue(o, today)
              return (
                <li key={o.id}>
                  <button className={`doc-row obs-row${late ? ' late' : ''}`} onClick={() => onOpen(o.id)}>
                    <span className="obs-badge" style={{ background: info.color }}>
                      {o.number}
                    </span>
                    <span className="doc-text">
                      <span className="doc-name">{o.title}</span>
                      <span className="muted">
                        {[
                          info.label,
                          o.lot?.trim() || NO_LOT,
                          o.intervenant,
                          o.dueDate && (late ? `en retard (${formatShortDate(o.dueDate)})` : `pour le ${formatShortDate(o.dueDate)}`),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                    <span className="obs-icons muted">
                      {o.pin && '📍'}
                      {o.photos.length > 0 && ` 📷${o.photos.length}`}
                      {o.comments.length > 0 && ` 💬${o.comments.length}`}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )
      ) : plans === undefined ? (
        <p className="muted">Chargement des plans…</p>
      ) : plans.length === 0 ? (
        <div className="empty">
          <p>Aucun plan PDF ou image.</p>
          <p className="muted">Ajoutez un plan dans l'onglet Plans 2D et 3D pour y placer les observations.</p>
        </div>
      ) : (
        <div className="obs-plans">
          <div className="toolbar">
            <select
              value={currentPlan?.id}
              onChange={(e) => {
                setPlanId(e.target.value)
                setPage(1)
                setDraft(undefined)
              }}
              aria-label="Plan"
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({items.filter((o) => o.pin?.docId === p.id).length})
                </option>
              ))}
            </select>
            {plan && plan.numPages > 1 && (
              <>
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} aria-label="Page précédente">
                  ‹
                </button>
                <span>
                  Page {page} / {plan.numPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(plan.numPages, p + 1))}
                  disabled={page >= plan.numPages}
                  aria-label="Page suivante"
                >
                  ›
                </button>
              </>
            )}
            <span className="spacer" />
            {placing ? (
              <button onClick={cancelPlacing}>Annuler</button>
            ) : (
              <button className="primary" onClick={() => setPlacing(true)}>
                📍 Placer un repère
              </button>
            )}
          </div>

          {(placing || draft) && (
            <div className="place-bar card">
              {draft ? (
                <>
                  <span>{moving ? 'Déplacer le repère ici ?' : 'Créer une observation à cet endroit ?'}</span>
                  <span className="spacer" />
                  <button className="primary" onClick={confirmDraft}>
                    {moving ? 'Déplacer' : 'Créer'}
                  </button>
                  <button onClick={cancelPlacing}>Annuler</button>
                </>
              ) : (
                <span>
                  {moving
                    ? `Touchez le plan pour placer l'observation ${formatNumber(items.find((o) => o.id === moving)?.number ?? 0)}.`
                    : 'Touchez le plan à l’endroit concerné.'}
                </span>
              )}
            </div>
          )}

          {planError ? (
            <p className="error">Impossible d'ouvrir ce plan : {planError}</p>
          ) : plan ? (
            <PlanCanvas
              plan={plan}
              page={Math.min(page, plan.numPages)}
              pins={pins}
              placing={placing}
              draft={draft}
              onPlace={(x, y) => setDraft({ x, y })}
              onPinClick={(id) => onOpen(id)}
            />
          ) : (
            <p className="muted">Ouverture du plan…</p>
          )}
        </div>
      )}
    </div>
  )
}
