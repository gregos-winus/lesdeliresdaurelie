import { formatDate } from '../echeancier/model'
import { categoryIcon, formatEuros, payStatus, payStatusLabel, remainingAmount, type Depense } from './model'

interface Props {
  d: Depense
  projectName?: string
  onOpen(): void
  onPayRest?(): void
}

export default function DepenseRow({ d, projectName, onOpen, onPayRest }: Props) {
  const status = payStatus(d)
  const refund = d.kind === 'remboursement'
  return (
    <div className={`depense-row status-${status}`}>
      <button className="echeance-main" onClick={onOpen}>
        <span className="doc-name">
          {categoryIcon(d.category)} {d.title}
          {d.receipts.length > 0 && <span title="Reçu joint"> 📎</span>}
          {(d.recurrence || d.seriesId) && <span title="Dépense récurrente"> 🔁</span>}
        </span>
        <span className="muted">
          {[formatDate(d.date), d.category, projectName, d.merchant, d.payer && `payé par ${d.payer}`].filter(Boolean).join(' · ')}
        </span>
        {status !== 'paye' && !refund && <span className="pay-status">{payStatusLabel(d)}</span>}
      </button>
      <span className={`amount${refund ? ' refund' : ''}`}>
        {refund ? '−' : ''}
        {formatEuros(d.amount)}
        {d.foreign && (
          <small className="muted">
            {(d.foreign.amount / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} {d.foreign.currency}
          </small>
        )}
      </span>
      {onPayRest && status !== 'paye' && !refund && (
        <button className="pay-rest" onClick={onPayRest} title={`Marquer les ${formatEuros(remainingAmount(d))} restants comme payés`}>
          Payer
        </button>
      )}
    </div>
  )
}
