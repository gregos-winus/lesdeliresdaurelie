import { useState } from 'react'

/**
 * Bouton corbeille d'une ligne de liste : un premier appui demande confirmation,
 * le second supprime. Rien n'est effacé sur un appui accidentel.
 */
export function DeleteButton({ label, onConfirm }: { label: string; onConfirm(): void }) {
  const [confirm, setConfirm] = useState(false)
  if (confirm) {
    return (
      <span className="delete-confirm" role="group" aria-label={`Confirmer la suppression de ${label}`}>
        <button type="button" className="danger" onClick={onConfirm}>
          Supprimer
        </button>
        <button type="button" onClick={() => setConfirm(false)}>
          Annuler
        </button>
      </span>
    )
  }
  return (
    <button
      type="button"
      className="icon-button delete-button"
      aria-label={`Supprimer ${label}`}
      title="Supprimer"
      onClick={() => setConfirm(true)}
    >
      🗑️
    </button>
  )
}

interface SelectionBarProps {
  count: number
  total: number
  onSelectAll(): void
  onClear(): void
  onDelete(): void
  onDone(): void
}

/** Barre du mode sélection : choisir plusieurs éléments et les supprimer d'un coup. */
export function SelectionBar({ count, total, onSelectAll, onClear, onDelete, onDone }: SelectionBarProps) {
  const [confirm, setConfirm] = useState(false)
  const plural = count > 1 ? 's' : ''
  return (
    <div className="selection-bar" role="toolbar" aria-label="Sélection">
      <strong>
        {count} sélectionné{plural}
      </strong>
      {count < total ? (
        <button type="button" className="link-button" onClick={onSelectAll}>
          Tout sélectionner
        </button>
      ) : (
        <button type="button" className="link-button" onClick={onClear}>
          Tout désélectionner
        </button>
      )}
      <span className="selection-actions">
        {confirm ? (
          <>
            <button
              type="button"
              className="danger"
              onClick={() => {
                setConfirm(false)
                onDelete()
              }}
            >
              Supprimer définitivement {count} élément{plural}
            </button>
            <button type="button" onClick={() => setConfirm(false)}>
              Annuler
            </button>
          </>
        ) : (
          <>
            <button type="button" className="danger-outline" disabled={count === 0} onClick={() => setConfirm(true)}>
              🗑️ Supprimer
            </button>
            <button type="button" onClick={onDone}>
              Terminé
            </button>
          </>
        )}
      </span>
    </div>
  )
}
