import { useState, type FormEvent } from 'react'
import type { NewEntity } from '../storage/types'
import { KINDS, centsToInput, parseEuros, statusLabel, todayIso, type Echeance, type Kind, type Status } from './model'

interface Props {
  initial?: Echeance
  defaultKind: Kind
  onSave(data: NewEntity<Echeance>): void
  onCancel(): void
  onRemove?(): void
}

const STATUSES: Status[] = ['prevu', 'en_cours', 'termine']

export default function EcheanceForm({ initial, defaultKind, onSave, onCancel, onRemove }: Props) {
  const [kind, setKind] = useState<Kind>(initial?.kind ?? defaultKind)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [date, setDate] = useState(initial?.date ?? todayIso())
  const [endDate, setEndDate] = useState(initial?.endDate ?? '')
  const [amount, setAmount] = useState(centsToInput(initial?.amount))
  const [status, setStatus] = useState<Status>(initial?.status ?? 'prevu')
  const [who, setWho] = useState(initial?.who ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const amountCents = parseEuros(amount)
  const amountInvalid = amount.trim() !== '' && amountCents === undefined
  const endBeforeStart = kind === 'travaux' && endDate !== '' && endDate < date

  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    if (!title.trim() || !date || amountInvalid || endBeforeStart) return
    onSave({
      kind,
      title: title.trim(),
      date,
      endDate: kind === 'travaux' && endDate ? endDate : undefined,
      amount: amountCents,
      status,
      who: who.trim() || undefined,
      notes: notes.trim() || undefined,
    })
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h3>{initial ? "Modifier l'échéance" : 'Nouvelle échéance'}</h3>

      <div className="segmented" role="radiogroup" aria-label="Type">
        {KINDS.map((k) => (
          <button
            type="button"
            key={k.id}
            role="radio"
            aria-checked={kind === k.id}
            className={kind === k.id ? 'active' : ''}
            onClick={() => setKind(k.id)}
          >
            {k.icon} {k.label}
          </button>
        ))}
      </div>

      <label>
        Intitulé
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            kind === 'paiement' ? 'Ex. : appel de fonds hors d’eau' : kind === 'travaux' ? 'Ex. : fondations' : 'Ex. : RDV choix carrelage'
          }
        />
      </label>

      <div className="row">
        <label>
          {kind === 'travaux' ? 'Début' : 'Date'}
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        {kind === 'travaux' && (
          <label>
            Fin prévue
            <input type="date" value={endDate} min={date} onChange={(e) => setEndDate(e.target.value)} />
          </label>
        )}
      </div>
      {endBeforeStart && <p className="field-error">La fin doit être après le début.</p>}

      <div className="row">
        <label>
          Montant (€){kind !== 'paiement' && <span className="muted"> facultatif</span>}
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
        </label>
        <label>
          Statut
          <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(kind, s)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {amountInvalid && <p className="field-error">Montant invalide (ex. : 12 500,50).</p>}

      <label>
        {kind === 'paiement' ? 'Payé à / payé par' : 'Qui ?'}
        <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="Ex. : promoteur, banque, plombier…" />
      </label>

      <label>
        Notes
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>

      <div className="form-actions">
        <button type="submit" className="primary">
          Enregistrer
        </button>
        <button type="button" onClick={onCancel}>
          Annuler
        </button>
        <span className="spacer" />
        {onRemove &&
          (confirmDelete ? (
            <button type="button" className="danger" onClick={onRemove}>
              Confirmer la suppression
            </button>
          ) : (
            <button type="button" className="danger-outline" onClick={() => setConfirmDelete(true)}>
              Supprimer
            </button>
          ))}
      </div>
    </form>
  )
}
