import { useState, type FormEvent } from 'react'
import PhotoThumb from './PhotoThumb'
import {
  OBS_STATUSES,
  formatDateTime,
  formatNumber,
  type Observation,
  type ObservationFields,
  type ObsStatus,
  type PlanPin,
} from './model'

interface Props {
  initial?: Observation
  /** Repère posé avant d'ouvrir le formulaire (nouvelle observation). */
  pin?: PlanPin
  planName(docId: string): string | undefined
  lots: string[]
  intervenants: string[]
  onSave(fields: ObservationFields, photos: File[]): void
  onCancel(): void
  onRemove?(): void
  onAddPhotos?(files: File[]): void
  onRemovePhoto?(fileId: string): void
  onAddComment?(text: string): void
  onRemoveComment?(id: string): void
  /** Ouvre le plan sur le repère, ou propose de le placer / déplacer. */
  onShowOnPlan?(): void
  onMovePin?(): void
  onRemovePin?(): void
}

export default function ObservationForm(props: Props) {
  const { initial, planName, lots, intervenants } = props
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [status, setStatus] = useState<ObsStatus>(initial?.status ?? 'ouvert')
  const [lot, setLot] = useState(initial?.lot ?? '')
  const [intervenant, setIntervenant] = useState(initial?.intervenant ?? '')
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? '')
  const [newPhotos, setNewPhotos] = useState<File[]>([])
  const [comment, setComment] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const pin = initial ? initial.pin : props.pin

  const fields = (): ObservationFields => ({
    title: title.trim(),
    description: description.trim() || undefined,
    status,
    lot: lot.trim() || undefined,
    intervenant: intervenant.trim() || undefined,
    dueDate: dueDate || undefined,
    pin,
  })

  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    if (!title.trim()) return
    props.onSave(fields(), newPhotos)
  }

  const pickPhotos = (list: FileList | null) => {
    const files = [...(list ?? [])]
    if (!files.length) return
    if (props.onAddPhotos) props.onAddPhotos(files)
    else setNewPhotos((prev) => [...prev, ...files])
  }

  return (
    <form className="card form observation-form" onSubmit={submit}>
      <h3>{initial ? `Observation ${formatNumber(initial.number)}` : 'Nouvelle observation'}</h3>

      <label>
        Titre
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex. : fissure sur l'enduit, prise manquante…"
        />
      </label>

      <div className="segmented status-picker" role="radiogroup" aria-label="Statut">
        {OBS_STATUSES.map((s) => (
          <button
            type="button"
            key={s.id}
            role="radio"
            aria-checked={status === s.id}
            className={status === s.id ? 'active' : ''}
            style={status === s.id ? { background: s.color, borderColor: s.color, color: '#fff' } : undefined}
            onClick={() => setStatus(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="row">
        <label>
          Lot
          <input list="obs-lots" value={lot} onChange={(e) => setLot(e.target.value)} placeholder="Ex. : Électricité" />
          <datalist id="obs-lots">
            {lots.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </label>
        <label>
          Intervenant
          <input
            list="obs-intervenants"
            value={intervenant}
            onChange={(e) => setIntervenant(e.target.value)}
            placeholder="Qui doit agir ?"
          />
          <datalist id="obs-intervenants">
            {intervenants.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </label>
      </div>

      <label>
        Échéance <span className="muted">facultatif</span>
        <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
      </label>

      <label>
        Description
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ce qui ne va pas, ce qu'il faut faire…"
        />
      </label>

      <div className="obs-section">
        <strong>📍 Plan</strong>
        {pin ? (
          <span>
            {planName(pin.docId) ?? 'Plan supprimé'}
            {pin.page > 1 ? `, page ${pin.page}` : ''}
          </span>
        ) : (
          <span className="muted">Pas de repère sur un plan.</span>
        )}
        <div className="viewer-actions">
          {pin && props.onShowOnPlan && (
            <button type="button" onClick={props.onShowOnPlan}>
              Voir sur le plan
            </button>
          )}
          {props.onMovePin && (
            <button type="button" onClick={props.onMovePin}>
              {pin ? 'Déplacer le repère' : 'Placer sur un plan'}
            </button>
          )}
          {pin && props.onRemovePin && (
            <button type="button" onClick={props.onRemovePin}>
              Retirer du plan
            </button>
          )}
        </div>
      </div>

      <div className="obs-section">
        <strong>📷 Photos</strong>
        <div className="obs-photos">
          {initial?.photos.map((p) => (
            <div key={p.fileId} className="obs-photo-wrap">
              <PhotoThumb fileId={p.fileId} caption={formatDateTime(p.takenAt)} />
              {props.onRemovePhoto && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Supprimer la photo"
                  onClick={() => props.onRemovePhoto!(p.fileId)}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          {newPhotos.map((f, i) => (
            <div key={i} className="obs-photo-wrap">
              <span className="muted">📷 {f.name}</span>
            </div>
          ))}
        </div>
        <div className="viewer-actions">
          <label className="button">
            Prendre une photo
            <input
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => {
                pickPhotos(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
          <label className="button">
            Ajouter depuis la galerie
            <input
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                pickPhotos(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </div>

      {initial && props.onAddComment && (
        <div className="obs-section">
          <strong>💬 Commentaires</strong>
          {initial.comments.length > 0 && (
            <ul className="obs-comments">
              {initial.comments.map((c) => (
                <li key={c.id}>
                  <span className="muted">{formatDateTime(c.at)}</span>
                  <span className="obs-comment-text">{c.text}</span>
                  {props.onRemoveComment && (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Supprimer le commentaire"
                      onClick={() => props.onRemoveComment!(c.id)}
                    >
                      ✕
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="obs-comment-add">
            <input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Ajouter un commentaire"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (comment.trim()) {
                    props.onAddComment!(comment)
                    setComment('')
                  }
                }
              }}
            />
            <button
              type="button"
              disabled={!comment.trim()}
              onClick={() => {
                props.onAddComment!(comment)
                setComment('')
              }}
            >
              Ajouter
            </button>
          </div>
        </div>
      )}

      {initial && initial.history.length > 0 && (
        <details className="obs-section">
          <summary>
            <strong>🕑 Historique</strong> <span className="muted">({initial.history.length})</span>
          </summary>
          <ul className="obs-history">
            {[...initial.history].reverse().map((h, i) => (
              <li key={i}>
                <span className="muted">{formatDateTime(h.at)}</span> {h.text}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="form-actions">
        <button type="submit" className="primary">
          Enregistrer
        </button>
        <button type="button" onClick={props.onCancel}>
          Annuler
        </button>
        <span className="spacer" />
        {props.onRemove &&
          (confirmDelete ? (
            <button type="button" className="danger" onClick={props.onRemove}>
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
