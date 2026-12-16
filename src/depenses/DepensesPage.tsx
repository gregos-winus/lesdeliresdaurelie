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

      <div className="card summary">
        <div>
          <span className="muted">Dépensé</span>
          <strong>{formatEuros(t.spent)}</strong>
        </div>
        <div>
          <span className="muted">Reste à payer</span>
          <strong>{formatEuros(t.remaining)}</strong>
        </div>
        <div>
          <span className="muted">Prévision</span>
          <strong>{formatEuros(t.forecast)}</strong>
        </div>
        {budget !== undefined && (
          <div>
            <span className="muted">Budget</span>
            <strong className={t.forecast > budget ? 'late-text' : 'ok'}>{formatEuros(budget)}</strong>
          </div>
        )}
        {budget !== undefined && <BudgetBar spent={t.spent} forecast={t.forecast} budget={budget} />}
        {budget !== undefined && (
          <p className={t.forecast > budget ? 'late-note' : 'muted budget-note'}>
            {t.forecast > budget
              ? `⚠️ Dépassement prévu de ${formatEuros(t.forecast - budget)}`
              : `Il reste ${formatEuros(budget - t.forecast)} de budget après les dépenses prévues.`}
          </p>
        )}
        {budget === undefined && (
          <p className="muted budget-note">
            <button className="link-button" onClick={() => onOpen('reglages')}>
              Fixer un budget
            </button>{' '}
            pour suivre ce qu'il reste.
          </p>
        )}
      </div>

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
