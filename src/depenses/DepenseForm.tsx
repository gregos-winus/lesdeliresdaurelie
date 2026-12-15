import { useEffect, useMemo, useState, type FormEvent } from 'react'
import PhotoThumb from '../chantier/PhotoThumb'
import { centsToInput, formatDate, todayIso } from '../echeancier/model'
import type { DepenseFields } from './store'
import {
  RECURRENCES,
  categoryIcon,
  formatEuros,
  newPayment,
  parseEuros,
  parseReceipt,
  type Depense,
  type DepenseKind,
  type Payment,
  type Projet,
  type Receipt,
  type RecurrenceEvery,
} from './model'

interface Props {
  initial?: Depense
  projets: Projet[]
  categories: string[]
  payers: string[]
  merchants: string[]
  defaultProjectId?: string
  onSave(fields: DepenseFields, newPhotos: File[], keptReceipts: Receipt[]): void
  onCancel(): void
  onRemove?(): void
}

type PayChoice = 'paye' | 'acompte' | 'a_payer'

const NEW_CATEGORY = '__new__'

/** Lit le texte d'une photo de reçu (reconnaissance de texte dans le navigateur). */
async function readReceipt(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 2000 / bitmap.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const { recognize } = await import('../documents/ocr')
  return recognize(canvas)
}

function NewPhoto({ file, onRemove }: { file: File; onRemove(): void }) {
  const url = useMemo(() => URL.createObjectURL(file), [file])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  return (
    <div className="obs-photo-wrap">
      <figure className="obs-photo">
        <img src={url} alt={file.name} />
      </figure>
      <button type="button" className="icon-button" aria-label="Retirer la photo" onClick={onRemove}>
        ✕
      </button>
    </div>
  )
}

export default function DepenseForm({
  initial,
  projets,
  categories,
  payers,
  merchants,
  defaultProjectId,
  onSave,
  onCancel,
  onRemove,
}: Props) {
  const [kind, setKind] = useState<DepenseKind>(initial?.kind ?? 'depense')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [amount, setAmount] = useState(centsToInput(initial?.amount))
  const [date, setDate] = useState(initial?.date ?? todayIso())
  const [category, setCategory] = useState(initial?.category ?? 'Matériaux')
  const [newCategory, setNewCategory] = useState('')
  const [projectId, setProjectId] = useState(initial?.projectId ?? defaultProjectId ?? '')
  const [merchant, setMerchant] = useState(initial?.merchant ?? '')
  const [payer, setPayer] = useState(initial?.payer ?? '')
  const [payChoice, setPayChoice] = useState<PayChoice>('paye')
  const [deposit, setDeposit] = useState('')
  const [payments, setPayments] = useState<Payment[]>(initial?.payments ?? [])
  const [newPayAmount, setNewPayAmount] = useState('')
  const [newPayDate, setNewPayDate] = useState(todayIso())
  const [foreignOn, setForeignOn] = useState(!!initial?.foreign)
  const [currency, setCurrency] = useState(initial?.foreign?.currency ?? 'USD')
  const [foreignAmount, setForeignAmount] = useState(centsToInput(initial?.foreign?.amount))
  const [rate, setRate] = useState(initial?.foreign ? String(initial.foreign.rate).replace('.', ',') : '')
  const [recurrence, setRecurrence] = useState<RecurrenceEvery | ''>(initial?.recurrence?.every ?? '')
  const [until, setUntil] = useState(initial?.recurrence?.until ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [kept, setKept] = useState<Receipt[]>(initial?.receipts ?? [])
  const [photos, setPhotos] = useState<File[]>([])
  const [reading, setReading] = useState(false)
  const [readMessage, setReadMessage] = useState<string | undefined>()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const isNew = !initial
  const refund = kind === 'remboursement'

  // Montant en devise × taux → montant en euros.
  const foreignCents = parseEuros(foreignAmount)
  const rateValue = Number(rate.replace(',', '.'))
  const rateValid = rate.trim() !== '' && Number.isFinite(rateValue) && rateValue > 0
  const foreignEuros = foreignOn && foreignCents !== undefined && rateValid ? Math.round(foreignCents * rateValue) : undefined

  const amountCents = foreignEuros ?? parseEuros(amount)
  const amountInvalid = foreignEuros === undefined && amount.trim() !== '' && (amountCents === undefined || amountCents < 0)
  const depositCents = parseEuros(deposit)
  const depositInvalid = payChoice === 'acompte' && (depositCents === undefined || depositCents <= 0)
  const paidSoFar = payments.reduce((s, p) => s + p.amount, 0)
  const categoryValue = category === NEW_CATEGORY ? newCategory.trim() : category

  const addPhotos = (list: FileList | null) => {
    if (list?.length) setPhotos((p) => [...p, ...Array.from(list)])
  }

  const runOcr = async () => {
    const file = photos[0]
    if (!file) return
    setReading(true)
    setReadMessage(undefined)
    try {
      const found = parseReceipt(await readReceipt(file))
      if (found.amount !== undefined) setAmount(centsToInput(found.amount))
      if (found.date) setDate(found.date)
      setReadMessage(
        found.amount === undefined && !found.date
          ? 'Rien trouvé sur la photo : saisissez le montant à la main.'
          : `Lu sur le reçu : ${[found.amount !== undefined && formatEuros(found.amount), found.date && formatDate(found.date)]
              .filter(Boolean)
              .join(', ')}. Vérifiez avant d'enregistrer.`,
      )
    } catch (e) {
      setReadMessage(`Lecture impossible : ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setReading(false)
    }
  }

  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    if (!title.trim() || !date || amountCents === undefined || amountInvalid || !categoryValue) return
    if (!refund && isNew && depositInvalid) return

    let finalPayments: Payment[] = []
    if (!refund) {
      if (isNew) {
        const first = payChoice === 'paye' ? amountCents : payChoice === 'acompte' ? Math.min(depositCents!, amountCents) : 0
        if (first > 0) finalPayments = [newPayment({ date, amount: first, payer: payer.trim() || undefined })]
      } else finalPayments = payments
    }

    onSave(
      {
        kind,
        title: title.trim(),
        date,
        amount: amountCents,
        category: categoryValue,
        projectId: projectId || undefined,
        merchant: merchant.trim() || undefined,
        payer: payer.trim() || undefined,
        payments: finalPayments,
        foreign:
          foreignOn && foreignCents !== undefined && rateValid
            ? { currency: currency.trim().toUpperCase() || 'USD', amount: foreignCents, rate: rateValue }
            : undefined,
        recurrence: recurrence ? { every: recurrence, until: until || undefined } : undefined,
        seriesId: initial?.seriesId,
        notes: notes.trim() || undefined,
      },
      photos,
      kept,
    )
  }

  const activeProjets = projets.filter((p) => !p.archived || p.id === initial?.projectId)

  return (
    <form className="card form" onSubmit={submit}>
      <h3>{initial ? (refund ? 'Modifier le remboursement' : 'Modifier la dépense') : refund ? 'Nouveau remboursement' : 'Nouvelle dépense'}</h3>

      <div className="segmented" role="radiogroup" aria-label="Type">
        {(
          [
            ['depense', '💸 Dépense'],
            ['remboursement', '↩️ Remboursement'],
          ] as const
        ).map(([id, label]) => (
          <button
            type="button"
            key={id}
            role="radio"
            aria-checked={kind === id}
            className={kind === id ? 'active' : ''}
            onClick={() => setKind(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {refund && <p className="muted">Un remboursement (retour en magasin, avoir, aide…) est déduit du total dépensé.</p>}

      <fieldset className="receipts">
        <legend>Reçus et factures</legend>
        <div className="obs-photos">
          {kept.map((r) => (
            <div key={r.fileId} className="obs-photo-wrap">
              <PhotoThumb fileId={r.fileId} />
              <button
                type="button"
                className="icon-button"
                aria-label="Retirer le reçu"
                onClick={() => setKept((k) => k.filter((x) => x.fileId !== r.fileId))}
              >
                ✕
              </button>
            </div>
          ))}
          {photos.map((f, i) => (
            <NewPhoto key={`${f.name}-${i}`} file={f} onRemove={() => setPhotos((p) => p.filter((_, j) => j !== i))} />
          ))}
        </div>
        <div className="form-actions">
          <label className="button">
            📷 Photographier
            <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => (addPhotos(e.target.files), (e.target.value = ''))} />
          </label>
          <label className="button">
            🖼️ Galerie
            <input type="file" accept="image/*" multiple hidden onChange={(e) => (addPhotos(e.target.files), (e.target.value = ''))} />
          </label>
          {photos.length > 0 && (
            <button type="button" onClick={() => void runOcr()} disabled={reading}>
              {reading ? 'Lecture…' : '🔍 Lire le montant et la date'}
            </button>
          )}
        </div>
        {readMessage && <p className="muted">{readMessage}</p>}
      </fieldset>

      <label>
        Intitulé
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={refund ? 'Ex. : retour carrelage en trop' : 'Ex. : carrelage salle de bain'}
        />
      </label>

      <div className="row">
        <label>
          Montant (€)
          <input
            required
            inputMode="decimal"
            value={foreignEuros !== undefined ? centsToInput(foreignEuros) : amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0,00"
            readOnly={foreignEuros !== undefined}
          />
        </label>
        <label>
          Date
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      {amountInvalid && <p className="field-error">Montant invalide (ex. : 1 250,50).</p>}

      <label className="check-line">
        <input type="checkbox" checked={foreignOn} onChange={(e) => setForeignOn(e.target.checked)} /> Payé dans une autre
        devise
      </label>
      {foreignOn && (
        <div className="row">
          <label>
            Devise
            <input value={currency} onChange={(e) => setCurrency(e.target.value)} placeholder="USD, GBP, CHF…" maxLength={3} />
          </label>
          <label>
            Montant en {currency.toUpperCase() || 'devise'}
            <input inputMode="decimal" value={foreignAmount} onChange={(e) => setForeignAmount(e.target.value)} />
          </label>
          <label>
            Taux (1 {currency.toUpperCase() || 'devise'} = … €)
            <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0,92" />
          </label>
        </div>
      )}

      <div className="row">
        <label>
          Catégorie
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => (
              <option key={c} value={c}>
                {categoryIcon(c)} {c}
              </option>
            ))}
            <option value={NEW_CATEGORY}>➕ Nouvelle catégorie…</option>
          </select>
        </label>
        <label>
          Projet
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">Aucun</option>
            {activeProjets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {category === NEW_CATEGORY && (
        <label>
          Nom de la nouvelle catégorie
          <input required value={newCategory} onChange={(e) => setNewCategory(e.target.value)} autoFocus />
        </label>
      )}

      <div className="row">
        <label>
          {refund ? 'De la part de' : 'Fournisseur'}
          <input value={merchant} onChange={(e) => setMerchant(e.target.value)} list="depense-merchants" placeholder="Magasin, artisan…" />
        </label>
        <label>
          {refund ? 'Reçu par' : 'Payé par'}
          <input value={payer} onChange={(e) => setPayer(e.target.value)} list="depense-payers" placeholder="Ex. : Aurélie" />
        </label>
      </div>
      <datalist id="depense-merchants">
        {merchants.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
      <datalist id="depense-payers">
        {payers.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      {!refund && isNew && (
        <>
          <div className="segmented" role="radiogroup" aria-label="Paiement">
            {(
              [
                ['paye', '✓ Payé'],
                ['acompte', '½ Acompte'],
                ['a_payer', '🕒 À payer / prévu'],
              ] as const
            ).map(([id, label]) => (
              <button
                type="button"
                key={id}
                role="radio"
                aria-checked={payChoice === id}
                className={payChoice === id ? 'active' : ''}
                onClick={() => setPayChoice(id)}
              >
                {label}
              </button>
            ))}
          </div>
          {payChoice === 'acompte' && (
            <label>
              Acompte versé (€)
              <input inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} placeholder="0,00" />
            </label>
          )}
          {payChoice === 'acompte' && deposit !== '' && depositInvalid && <p className="field-error">Acompte invalide.</p>}
        </>
      )}

      {!refund && !isNew && (
        <fieldset className="payments">
          <legend>
            Versements{' '}
            <span className="muted">
              · payé {formatEuros(paidSoFar)}
              {amountCents !== undefined && amountCents > paidSoFar ? `, reste ${formatEuros(amountCents - paidSoFar)}` : ''}
            </span>
          </legend>
          {payments.length === 0 && <p className="muted">Aucun versement : la dépense est prévue, à payer.</p>}
          <ul className="payment-list">
            {payments.map((p) => (
              <li key={p.id}>
                <span>{formatDate(p.date)}</span>
                <span>{p.payer ?? ''}</span>
                <strong>{formatEuros(p.amount)}</strong>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Supprimer le versement"
                  onClick={() => setPayments((list) => list.filter((x) => x.id !== p.id))}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <div className="row payment-add">
            <label>
              Montant
              <input
                inputMode="decimal"
                value={newPayAmount}
                onChange={(e) => setNewPayAmount(e.target.value)}
                placeholder={amountCents !== undefined && amountCents > paidSoFar ? centsToInput(amountCents - paidSoFar) : '0,00'}
              />
            </label>
            <label>
              Date
              <input type="date" value={newPayDate} onChange={(e) => setNewPayDate(e.target.value)} />
            </label>
            <button
              type="button"
              onClick={() => {
                const rest = amountCents !== undefined ? amountCents - paidSoFar : 0
                const value = newPayAmount.trim() ? parseEuros(newPayAmount) : rest
                if (!value || value <= 0) return
                setPayments((list) => [...list, newPayment({ date: newPayDate, amount: value, payer: payer.trim() || undefined })])
                setNewPayAmount('')
              }}
            >
              + Versement
            </button>
          </div>
        </fieldset>
      )}

      {!initial?.seriesId && (
        <div className="row">
          <label>
            Répétition
            <select value={recurrence} onChange={(e) => setRecurrence(e.target.value as RecurrenceEvery | '')}>
              <option value="">Une seule fois</option>
              {RECURRENCES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          {recurrence && (
            <label>
              Jusqu'au <span className="muted">facultatif</span>
              <input type="date" value={until} min={date} onChange={(e) => setUntil(e.target.value)} />
            </label>
          )}
        </div>
      )}
      {recurrence && !initial?.seriesId && (
        <p className="muted">Les prochaines occurrences seront ajoutées automatiquement à chaque échéance.</p>
      )}
      {initial?.seriesId && <p className="muted">🔁 Occurrence d'une dépense récurrente.</p>}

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
