import { useState } from 'react'
import { centsToInput } from '../echeancier/model'
import { categoryIcon, formatEuros, parseEuros, type Budget, type Projet } from './model'

interface Props {
  projets: Projet[]
  budgets: Budget[]
  categories: string[]
  onSaveProjet(id: string | undefined, fields: Omit<Projet, 'id' | 'createdAt' | 'updatedAt'>): void
  onRemoveProjet(id: string): void
  onSetBudget(category: string | undefined, amount: number | undefined): void
  onClose(): void
}

/** Champ montant qui enregistre quand on le quitte. */
function AmountField({ value, onCommit, label }: { value?: number; onCommit(v: number | undefined): void; label: string }) {
  const [text, setText] = useState(centsToInput(value))
  const parsed = parseEuros(text)
  const invalid = text.trim() !== '' && (parsed === undefined || parsed < 0)
  return (
    <input
      aria-label={label}
      className={invalid ? 'invalid' : ''}
      inputMode="decimal"
      placeholder="—"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        if (invalid || parsed === value) return
        onCommit(parsed)
      }}
    />
  )
}

function ProjetRow({ p, onSave, onRemove }: { p: Projet; onSave: Props['onSaveProjet']; onRemove(): void }) {
  const [name, setName] = useState(p.name)
  const [confirm, setConfirm] = useState(false)
  return (
    <li className={`settings-row${p.archived ? ' archived' : ''}`}>
      <input
        aria-label="Nom du projet"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name.trim() && name.trim() !== p.name && onSave(p.id, { ...p, name: name.trim() })}
      />
      <AmountField label={`Budget de ${p.name}`} value={p.budget} onCommit={(budget) => onSave(p.id, { ...p, budget })} />
      <button type="button" onClick={() => onSave(p.id, { ...p, archived: !p.archived })}>
        {p.archived ? 'Réactiver' : 'Terminer'}
      </button>
      {confirm ? (
        <button type="button" className="danger" onClick={onRemove}>
          Confirmer
        </button>
      ) : (
        <button type="button" className="icon-button" aria-label="Supprimer le projet" onClick={() => setConfirm(true)}>
          🗑️
        </button>
      )}
    </li>
  )
}

/** Projets (étapes de la maison) et budgets : global et par catégorie. */
export default function SettingsPanel({ projets, budgets, categories, onSaveProjet, onRemoveProjet, onSetBudget, onClose }: Props) {
  const [newName, setNewName] = useState('')
  const global = budgets.find((b) => !b.category)

  return (
    <div className="card form depense-settings">
      <div className="toolbar">
        <button type="button" onClick={onClose}>
          ‹ Retour
        </button>
        <h3>Projets et budgets</h3>
      </div>

      <section>
        <h4>Budget total de la maison</h4>
        <div className="settings-row">
          <span>🏠 Budget global (€)</span>
          <AmountField label="Budget global" value={global?.amount} onCommit={(v) => onSetBudget(undefined, v)} />
        </div>
        {global && <p className="muted">Actuellement {formatEuros(global.amount)}. Videz le champ pour le retirer.</p>}
      </section>

      <section>
        <h4>Projets</h4>
        <p className="muted">
          Découpez la maison en projets ou étapes (gros œuvre, cuisine, salle de bain, jardin…), chacun avec son budget. « Terminer »
          un projet le retire des choix sans effacer ses dépenses.
        </p>
        <ul className="settings-list">
          <li className="settings-row settings-head muted">
            <span>Nom</span>
            <span>Budget (€)</span>
          </li>
          {projets.map((p) => (
            <ProjetRow key={p.id} p={p} onSave={onSaveProjet} onRemove={() => onRemoveProjet(p.id)} />
          ))}
        </ul>
        <form
          className="settings-row"
          onSubmit={(e) => {
            e.preventDefault()
            if (!newName.trim()) return
            onSaveProjet(undefined, { name: newName.trim() })
            setNewName('')
          }}
        >
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nouveau projet, ex. : cuisine" />
          <button type="submit" className="primary">
            + Ajouter
          </button>
        </form>
      </section>

      <section>
        <h4>Budgets par catégorie</h4>
        <ul className="settings-list">
          {categories.map((c) => (
            <li key={c} className="settings-row">
              <span>
                {categoryIcon(c)} {c}
              </span>
              <AmountField
                label={`Budget ${c}`}
                value={budgets.find((b) => b.category === c)?.amount}
                onCommit={(v) => onSetBudget(c, v)}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
