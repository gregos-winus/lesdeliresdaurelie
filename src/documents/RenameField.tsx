import { useState } from 'react'
import { renamed } from './model'

interface Props {
  name: string
  onRename(name: string): void
  onDone(): void
}

/** Champ de renommage : Entrée ou « OK » pour valider, Échap ou « Annuler » pour abandonner. */
export default function RenameField({ name, onRename, onDone }: Props) {
  const [value, setValue] = useState(name)
  const save = () => {
    const next = renamed(name, value)
    if (next && next !== name) onRename(next)
    onDone()
  }
  return (
    <form
      className="rename"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <input
        autoFocus
        aria-label="Nouveau nom"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onFocus={(e) => {
          // Sélectionne le nom sans l'extension, comme sur un ordinateur.
          const dot = name.lastIndexOf('.')
          e.target.setSelectionRange(0, dot > 0 ? dot : name.length)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onDone()
        }}
      />
      <button type="submit" className="primary">
        OK
      </button>
      <button type="button" onClick={onDone}>
        Annuler
      </button>
    </form>
  )
}
