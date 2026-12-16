import { useState } from 'react'
import PhotoThumb from '../chantier/PhotoThumb'
import { formatDate } from '../echeancier/model'
import {
  byPayer,
  categoryIcon,
  formatEuros,
  groupBy,
  paidAmount,
  payStatusLabel,
  sortByDate,
  toCsv,
  totals,
  type Depense,
} from './model'
import { download } from './download'

interface Props {
  items: Depense[]
  scopeLabel: string
  budget?: number
  projectName(id: string): string | undefined
  onClose(): void
}

/** Rapport imprimable (et enregistrable en PDF depuis la fenêtre d'impression), avec les photos des reçus. */
export default function DepenseReport({ items, scopeLabel, budget, projectName, onClose }: Props) {
  const [withReceipts, setWithReceipts] = useState(true)
  const [now] = useState(() => new Date())
  const t = totals(items)
  const byCategory = groupBy(items, (d) => d.category)
  const byProject = groupBy(items, (d) => d.projectId ?? '', (id) => (id ? (projectName(id) ?? 'Projet supprimé') : 'Sans projet'))
  const payers = byPayer(items)
  const stamp = now.toISOString().slice(0, 10)

  return (
    <div className="report">
      <div className="toolbar no-print">
        <button onClick={onClose}>‹ Retour</button>
        <span className="spacer" />
        <label className="chip toggle">
          <input type="checkbox" checked={withReceipts} onChange={(e) => setWithReceipts(e.target.checked)} /> Photos des reçus
        </label>
        <button onClick={() => download(`depenses-${stamp}.csv`, toCsv(items, projectName), 'text/csv;charset=utf-8')}>
          📊 Excel (CSV)
        </button>
        <button className="primary" onClick={() => window.print()}>
          🖨️ Imprimer / PDF
        </button>
      </div>
      <p className="muted no-print">Pour obtenir un PDF, choisissez « Enregistrer au format PDF » comme imprimante.</p>

      <header className="report-header">
        <h2>Rapport des dépenses</h2>
        <p>
          {scopeLabel} · {items.length} ligne{items.length > 1 ? 's' : ''} · édité le{' '}
          {now.toLocaleDateString('fr-FR', { dateStyle: 'long' })}
        </p>
      </header>

      <section className="report-block">
        <h3>Synthèse</h3>
        <table className="report-table">
          <tbody>
            <tr>
              <th>Dépensé (remboursements déduits)</th>
              <td>{formatEuros(t.spent)}</td>
            </tr>
            {t.refunds > 0 && (
              <tr>
                <th>dont remboursements</th>
                <td>−{formatEuros(t.refunds)}</td>
              </tr>
            )}
            <tr>
              <th>Reste à payer</th>
              <td>{formatEuros(t.remaining)}</td>
            </tr>
            <tr>
              <th>Prévision totale</th>
              <td>{formatEuros(t.forecast)}</td>
            </tr>
            {budget !== undefined && (
              <tr>
                <th>Budget</th>
                <td>
                  {formatEuros(budget)} ({budget - t.forecast >= 0 ? 'reste ' : 'dépassement de '}
                  {formatEuros(Math.abs(budget - t.forecast))})
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="report-block">
        <h3>Par catégorie</h3>
        <table className="report-table">
          <thead>
            <tr>
              <th>Catégorie</th>
              <th>Dépensé</th>
              <th>Reste à payer</th>
              <th>Prévision</th>
            </tr>
          </thead>
          <tbody>
            {byCategory.map((g) => (
              <tr key={g.key}>
                <td>
                  {categoryIcon(g.key)} {g.label}
                </td>
                <td>{formatEuros(g.totals.spent)}</td>
                <td>{formatEuros(g.totals.remaining)}</td>
                <td>{formatEuros(g.totals.forecast)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {byProject.length > 1 && (
        <section className="report-block">
          <h3>Par projet</h3>
          <table className="report-table">
            <thead>
              <tr>
                <th>Projet</th>
                <th>Dépensé</th>
                <th>Prévision</th>
              </tr>
            </thead>
            <tbody>
              {byProject.map((g) => (
                <tr key={g.key}>
                  <td>{g.label}</td>
                  <td>{formatEuros(g.totals.spent)}</td>
                  <td>{formatEuros(g.totals.forecast)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {payers.length > 0 && (
        <section className="report-block">
          <h3>Qui a payé</h3>
          <table className="report-table">
            <tbody>
              {payers.map((p) => (
                <tr key={p.payer}>
                  <td>{p.payer}</td>
                  <td>{formatEuros(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="report-block">
        <h3>Détail</h3>
        <table className="report-table report-detail">
          <thead>
            <tr>
              <th>Date</th>
              <th>Intitulé</th>
              <th>Catégorie</th>
              <th>Montant</th>
              <th>Payé</th>
            </tr>
          </thead>
          <tbody>
            {sortByDate(items)
              .reverse()
              .map((d) => (
                <tr key={d.id}>
                  <td>{d.date.split('-').reverse().join('/')}</td>
                  <td>
                    {d.title}
                    <span className="muted">
                      {[d.merchant, d.projectId && projectName(d.projectId), d.payer && `payé par ${d.payer}`]
                        .filter(Boolean)
                        .map((s) => ` · ${s}`)
                        .join('')}
                    </span>
                  </td>
                  <td>{d.category}</td>
                  <td>
                    {d.kind === 'remboursement' ? '−' : ''}
                    {formatEuros(d.amount)}
                  </td>
                  <td>{d.kind === 'remboursement' ? '' : paidAmount(d) >= d.amount ? 'Oui' : payStatusLabel(d)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>

      {withReceipts && items.some((d) => d.receipts.length) && (
        <section className="report-block">
          <h3>Reçus</h3>
          {sortByDate(items)
            .reverse()
            .filter((d) => d.receipts.length)
            .map((d) => (
              <article key={d.id} className="report-obs">
                <h4>
                  {formatDate(d.date)} – {d.title} – {formatEuros(d.amount)}
                </h4>
                <div className="obs-photos">
                  {d.receipts.map((r) => (
                    <PhotoThumb key={r.fileId} fileId={r.fileId} />
                  ))}
                </div>
              </article>
            ))}
        </section>
      )}
    </div>
  )
}
