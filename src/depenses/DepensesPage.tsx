import { useMemo, useRef, useState, type ReactNode } from 'react'
import { formatDate, monthLabel, todayIso } from '../echeancier/model'
import DepenseForm from './DepenseForm'
import DepenseReport from './DepenseReport'
import DepenseRow from './DepenseRow'
import SettingsPanel from './SettingsPanel'
import { download } from './download'
import {
  allCategories,
  budgetUse,
  byPayer,
  categoryIcon,
  formatEuros,
  groupBy,
  groupByMonth,
  importCsv,
  nextOccurrence,
  payStatus,
  remainingAmount,
  toCsv,
  totals,
  type Depense,
  type Group,
} from './model'
import { useDepenses } from './store'
import { BarList, ColumnChart, Dashboard, Kpi, KpiRow, Meter, Panel, PanelGrid } from '../ui/Dashboard'

type View = 'mois' | 'categories' | 'projets' | 'payeurs' | 'recurrentes'

const VIEWS: { id: View; label: string }[] = [
  { id: 'mois', label: 'Par date' },
  { id: 'categories', label: 'Par catégorie' },
  { id: 'projets', label: 'Par projet' },
  { id: 'payeurs', label: 'Par payeur' },
  { id: 'recurrentes', label: 'Récurrentes' },
]

/** Toutes les dépenses, un projet en particulier, ou celles sans projet. */
type Scope = 'tout' | 'sans' | string

interface Props {
  /** Dépense ouverte, « new », « rapport » ou « reglages » (piloté par l'adresse de la page). */
  openId?: string
  onOpen(id: string | undefined): void
}

/** De 6 à 12 mois jusqu'au mois en cours (ou au dernier mois prévu), du plus ancien au plus récent. */
function lastMonths(items: Depense[], today: string) {
  const byMonth = new Map(groupByMonth(items).map((g) => [g.key, g.totals.forecast]))
  const keys = [...byMonth.keys()].sort()
  const end = keys.at(-1) && keys.at(-1)! > today.slice(0, 7) ? keys.at(-1)! : today.slice(0, 7)
  const [ey, em] = end.split('-').map(Number)
  const first = keys[0] ?? end
  const span = Math.min(12, Math.max(6, (ey - Number(first.slice(0, 4))) * 12 + em - Number(first.slice(5, 7)) + 1))
  const out = []
  for (let i = span - 1; i >= 0; i--) {
    const d = new Date(ey, em - 1 - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const value = Math.max(0, byMonth.get(key) ?? 0)
    out.push({
      key,
      label: monthLabel(key),
      value,
      display: formatEuros(value),
      hint: d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''),
    })
  }
  return out
}

function BudgetBar({ spent, forecast, budget }: { spent: number; forecast: number; budget?: number }) {
  const use = budgetUse(forecast, budget)
  if (!use || !budget) return null
  return (
    <div className={`budget-bar${use.over ? ' over' : ''}`} aria-label="Budget consommé">
      <span className="paid" style={{ width: `${Math.min(100, Math.max(0, (spent / budget) * 100))}%` }} />
      <span className="planned" style={{ width: `${Math.max(0, use.ratio * 100 - Math.max(0, (spent / budget) * 100))}%` }} />
    </div>
  )
}

export default function DepensesPage({ openId, onOpen }: Props) {
  const { data, error, clearError, save, remove, payRest, saveProjet, removeProjet, setBudget, importRows } = useDepenses()
  const [scope, setScope] = useState<Scope>('tout')
  const [view, setView] = useState<View>('mois')
  const [onlyUnpaid, setOnlyUnpaid] = useState(false)
  const [notice, setNotice] = useState<string | undefined>()
  const fileInput = useRef<HTMLInputElement>(null)
  const today = todayIso()

  const all = useMemo(() => data?.depenses ?? [], [data])
  const projets = useMemo(() => data?.projets ?? [], [data])
  const budgets = useMemo(() => data?.budgets ?? [], [data])
  const categories = useMemo(() => allCategories(all), [all])
  const projectName = (id: string) => projets.find((p) => p.id === id)?.name

  const inScope = useMemo(
    () => all.filter((d) => scope === 'tout' || (scope === 'sans' ? !d.projectId : d.projectId === scope)),
    [all, scope],
  )
  const visible = useMemo(() => inScope.filter((d) => !onlyUnpaid || remainingAmount(d) > 0), [inScope, onlyUnpaid])
  const t = totals(inScope)
  const scopeProjet = projets.find((p) => p.id === scope)
  const budget = scope === 'tout' ? budgets.find((b) => !b.category)?.amount : scopeProjet?.budget
  const scopeLabel = scope === 'tout' ? 'Toute la maison' : scope === 'sans' ? 'Dépenses sans projet' : (scopeProjet?.name ?? '')

  const payers = useMemo(() => [...new Set(all.map((d) => d.payer).filter((x): x is string => !!x))].sort(), [all])
  const merchants = useMemo(() => [...new Set(all.map((d) => d.merchant).filter((x): x is string => !!x))].sort(), [all])

  if (data === undefined) return <p className="muted">{error ?? 'Chargement…'}</p>

  if (openId === 'reglages') {
    return (
      <SettingsPanel
        projets={projets}
        budgets={budgets}
        categories={categories}
        onSaveProjet={(id, f) => void saveProjet(id, f)}
        onRemoveProjet={(id) => {
          if (scope === id) setScope('tout')
          void removeProjet(id)
        }}
        onSetBudget={(c, a) => void setBudget(c, a)}
        onClose={() => onOpen(undefined)}
      />
    )
  }

  if (openId === 'rapport') {
    return (
      <DepenseReport
        items={visible}
        scopeLabel={scopeLabel + (onlyUnpaid ? ', restes à payer' : '')}
        budget={budget}
        projectName={projectName}
        onClose={() => onOpen(undefined)}
      />
    )
  }

  const editing = openId === 'new' ? 'new' : all.find((d) => d.id === openId)
  if (editing) {
    const initial = editing === 'new' ? undefined : editing
    return (
      <DepenseForm
        key={initial?.id ?? 'new'}
        initial={initial}
        projets={projets}
        categories={categories}
        payers={payers}
        merchants={merchants}
        defaultProjectId={scope !== 'tout' && scope !== 'sans' ? scope : undefined}
        onCancel={() => onOpen(undefined)}
        onSave={(fields, photos, kept) => {
          onOpen(undefined)
          void save(initial?.id, fields, photos, kept)
        }}
        onRemove={
          initial
            ? () => {
                onOpen(undefined)
                void remove(initial)
              }
            : undefined
        }
      />
    )
  }

  const onImport = async (file: File | undefined) => {
    if (!file) return
    const { rows, skipped } = importCsv(await file.text())
    if (!rows.length) {
      setNotice("Aucune dépense trouvée dans ce fichier. Il faut au moins une colonne « Date » et une colonne « Montant ».")
      return
    }
    await importRows(rows)
    setNotice(
      `${rows.length} dépense${rows.length > 1 ? 's' : ''} importée${rows.length > 1 ? 's' : ''}` +
        (skipped ? `, ${skipped} ligne${skipped > 1 ? 's' : ''} ignorée${skipped > 1 ? 's' : ''} (date ou montant illisible).` : '.'),
    )
  }

  const row = (d: Depense) => (
    <li key={d.id}>
      <DepenseRow
        d={d}
        projectName={scope === 'tout' && d.projectId ? projectName(d.projectId) : undefined}
        onOpen={() => onOpen(d.id)}
        onPayRest={() => void payRest(d, remainingAmount(d))}
      />
    </li>
  )

  const groupSection = (g: Group, extra?: ReactNode, open = false) => (
    <details key={g.key} className="depense-group" open={open}>
      <summary>
        <span className="group-title">{g.label}</span>
        <span className="group-total">
          <strong>{formatEuros(g.totals.forecast)}</strong>
          {g.totals.remaining > 0 && <small className="muted">dont {formatEuros(g.totals.remaining)} à payer</small>}
        </span>
        {extra}
      </summary>
      <ul className="doc-list">{g.items.map(row)}</ul>
    </details>
  )

  let content: ReactNode
  if (visible.length === 0) {
    content = (
      <div className="empty">
        <p>{all.length ? 'Aucune dépense ici.' : 'Aucune dépense pour le moment.'}</p>
        <p className="muted">
          Notez chaque achat, facture d'artisan ou acompte, avec la photo du reçu. Les achats prévus et les acomptes donnent une
          prévision du coût final.
        </p>
      </div>
    )
  } else if (view === 'mois') {
    content = groupByMonth(visible).map((g) => (
      <section key={g.key} className="month">
        <h3>
          {monthLabel(g.key)} <span className="muted">· {formatEuros(g.totals.forecast)}</span>
        </h3>
        <ul className="doc-list">{g.items.map(row)}</ul>
      </section>
    ))
  } else if (view === 'categories') {
    content = groupBy(visible, (d) => d.category, (c) => `${categoryIcon(c)} ${c}`).map((g) => {
      const b = budgets.find((x) => x.category === g.key)?.amount
      return groupSection(
        g,
        b ? (
          <span className="group-budget">
            <BudgetBar spent={g.totals.spent} forecast={g.totals.forecast} budget={b} />
            <small className={g.totals.forecast > b ? 'late-text' : 'muted'}>
              {g.totals.forecast > b ? `+${formatEuros(g.totals.forecast - b)} sur ` : ''}budget {formatEuros(b)}
            </small>
          </span>
        ) : undefined,
      )
    })
  } else if (view === 'projets') {
    content = groupBy(visible, (d) => d.projectId ?? '', (id) => (id ? (projectName(id) ?? 'Projet supprimé') : 'Sans projet')).map(
      (g) => {
        const b = projets.find((p) => p.id === g.key)?.budget
        return groupSection(
          g,
          b ? (
            <span className="group-budget">
              <BudgetBar spent={g.totals.spent} forecast={g.totals.forecast} budget={b} />
              <small className={g.totals.forecast > b ? 'late-text' : 'muted'}>budget {formatEuros(b)}</small>
            </span>
          ) : undefined,
        )
      },
    )
  } else if (view === 'payeurs') {
    const list = byPayer(visible)
    const max = Math.max(1, ...list.map((p) => Math.abs(p.amount)))
    content = (
      <ul className="payer-list card">
        {list.map((p) => (
          <li key={p.payer}>
            <span>{p.payer}</span>
            <strong>{formatEuros(p.amount)}</strong>
            <div className="mini-progress">
              <span style={{ width: `${(Math.abs(p.amount) / max) * 100}%` }} />
            </div>
          </li>
        ))}
        {list.length === 0 && <li className="muted">Aucun paiement enregistré.</li>}
      </ul>
    )
  } else {
    const recurring = visible.filter((d) => d.recurrence && !d.seriesId)
    content = recurring.length ? (
      <ul className="doc-list">
        {recurring.map((d) => {
          const next = nextOccurrence(d, today)
          const count = all.filter((x) => x.seriesId === d.id).length + 1
          return (
            <li key={d.id}>
              <DepenseRow d={d} onOpen={() => onOpen(d.id)} />
              <p className="muted recurring-note">
                {count} occurrence{count > 1 ? 's' : ''} · {next ? `prochaine le ${formatDate(next)}` : 'terminée'}
              </p>
            </li>
          )
        })}
      </ul>
    ) : (
      <div className="empty">
        <p>Aucune dépense récurrente.</p>
        <p className="muted">Assurance, crédit, location de matériel… choisissez « Répétition » dans une dépense.</p>
      </div>
    )
  }

  const unpaidCount = inScope.filter((d) => payStatus(d) === 'a_payer' || payStatus(d) === 'acompte').length
  const byCategory = groupBy(inScope, (d) => d.category, (c) => `${categoryIcon(c)} ${c}`).map((g) => ({
    key: g.key,
    label: g.label,
    value: g.totals.forecast,
    display: formatEuros(g.totals.forecast),
  }))
  const payersList = byPayer(inScope).map((p) => ({ key: p.payer, label: p.payer, value: p.amount, display: formatEuros(p.amount) }))
  const monthly = lastMonths(inScope, today)

  return (
    <div className="depenses">
      <div className="page-header">
        <h2>Dépenses</h2>
        <div className="header-actions">
          <button onClick={() => onOpen('reglages')} title="Projets et budgets">
            ⚙️ Budgets
          </button>
          <button onClick={() => onOpen('rapport')} disabled={!visible.length}>
            🖨️ Rapport
          </button>
          <button className="primary" onClick={() => onOpen('new')}>
            + Dépense
          </button>
        </div>
      </div>

      {error && (
        <p className="error" role="alert">
          {error} <button onClick={clearError}>OK</button>
        </p>
      )}
      {notice && (
        <p className="import-notice" role="status">
          {notice} <button onClick={() => setNotice(undefined)}>OK</button>
        </p>
      )}

      <div className="chips" role="tablist" aria-label="Projet">
        {[
          { id: 'tout', label: '🏠 Tout' },
          ...projets.filter((p) => !p.archived || p.id === scope).map((p) => ({ id: p.id, label: p.name })),
          ...(projets.length && all.some((d) => !d.projectId) ? [{ id: 'sans', label: 'Sans projet' }] : []),
        ].map((s) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={scope === s.id}
            className={scope === s.id ? 'chip active' : 'chip'}
            onClick={() => setScope(s.id)}
          >
            {s.label}
          </button>
        ))}
        <button className="chip" onClick={() => onOpen('reglages')}>
          + Projet
        </button>
      </div>

      <Dashboard label="Tableau de bord des dépenses">
        <KpiRow>
          <Kpi icon="💳" label="Dépensé" value={formatEuros(t.spent)} hint={`${t.count} opération${t.count > 1 ? 's' : ''}`} />
          <Kpi
            icon="⏳"
            label="Reste à payer"
            value={formatEuros(t.remaining)}
            tone={t.remaining > 0 ? 'warning' : 'neutral'}
            hint={unpaidCount ? `${unpaidCount} dépense${unpaidCount > 1 ? 's' : ''} à régler` : 'Rien en attente'}
            active={onlyUnpaid}
            onClick={() => setOnlyUnpaid((v) => !v)}
          />
          <Kpi icon="🔮" label="Coût prévu" value={formatEuros(t.forecast)} hint="dépensé + reste à payer" />
          {budget !== undefined ? (
            <Kpi
              icon="🎯"
              label="Budget"
              value={formatEuros(budget)}
              tone={t.forecast > budget ? 'danger' : 'good'}
              progress={budget ? t.forecast / budget : undefined}
              hint={
                t.forecast > budget
                  ? `⚠️ Dépassement prévu de ${formatEuros(t.forecast - budget)}`
                  : `${formatEuros(budget - t.forecast)} restants`
              }
            />
          ) : (
            <Kpi icon="🎯" label="Budget" value="—" hint="Aucun budget fixé" onClick={() => onOpen('reglages')} />
          )}
        </KpiRow>
        {inScope.length > 0 && (
          <PanelGrid>
            <Panel title="Par mois" wide={monthly.length > 6}>
              <ColumnChart items={monthly} label="Dépenses prévues par mois" />
            </Panel>
            <Panel
              title="Par catégorie"
              action={
                <button className="link-button" onClick={() => setView('categories')}>
                  Détail
                </button>
              }
            >
              <BarList items={byCategory} />
            </Panel>
            {budget !== undefined && (
              <Panel title="Budget">
                <div className="kpi-value">
                  {Math.round((t.forecast / Math.max(1, budget)) * 100)} % <small>du budget engagé</small>
                </div>
                <Meter value={t.spent / Math.max(1, budget)} secondary={t.forecast / Math.max(1, budget)} tone={t.forecast > budget ? 'danger' : 'accent'} label="Budget consommé" />
                <div className="figures">
                  <span>
                    <span className="muted">Payé</span>
                    <b>{formatEuros(t.spent)}</b>
                  </span>
                  <span>
                    <span className="muted">Engagé à payer</span>
                    <b>{formatEuros(t.remaining)}</b>
                  </span>
                  <span>
                    <span className="muted">{t.forecast > budget ? 'Dépassement' : 'Disponible'}</span>
                    <b className={t.forecast > budget ? 'late-text' : 'ok'}>{formatEuros(Math.abs(budget - t.forecast))}</b>
                  </span>
                </div>
              </Panel>
            )}
            {payersList.length > 1 && (
              <Panel title="Qui a payé">
                <BarList items={payersList} limit={4} />
              </Panel>
            )}
          </PanelGrid>
        )}
      </Dashboard>

      <h3 className="section-title">Toutes les dépenses</h3>

      <div className="chips view-chips">
        <select className="inline-select" value={view} onChange={(e) => setView(e.target.value as View)} aria-label="Affichage">
          {VIEWS.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
        <label className="chip toggle">
          <input type="checkbox" checked={onlyUnpaid} onChange={(e) => setOnlyUnpaid(e.target.checked)} /> À payer
          {unpaidCount > 0 && <span className="count">{unpaidCount}</span>}
        </label>
        <span className="spacer" />
        <button className="chip" onClick={() => fileInput.current?.click()}>
          ⬆️ Importer
        </button>
        <button
          className="chip"
          disabled={!visible.length}
          onClick={() => download(`depenses-${today}.csv`, toCsv(visible, projectName), 'text/csv;charset=utf-8')}
        >
          ⬇️ Exporter
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,text/csv,text/plain"
          hidden
          onChange={(e) => {
            void onImport(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>

      {content}
    </div>
  )
}
