import { useEffect, useRef, useState, type FormEvent } from 'react'
import { EXAMPLE_PROJECT_ID, PROJECT_ICONS, type ProjectInfo } from './projects'

interface SwitcherProps {
  projects: ProjectInfo[]
  current: ProjectInfo
  onSelect(id: string): void
  onCreate(name: string, icon: string): void
  onManage(): void
  /** Ouvre le projet exemple (le crée au premier appel). */
  onExample(): void
}

/** Choix du projet ouvert, avec création rapide d'un nouveau projet. */
export function ProjectSwitcher({ projects, current, onSelect, onCreate, onManage, onExample }: SwitcherProps) {
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="project-switcher" ref={ref}>
      <button
        className="project-switcher-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Projet ouvert : ${current.name}. Changer de projet`}
        onClick={() => {
          setCreating(false)
          setOpen((o) => !o)
        }}
      >
        <span className="project-icon" aria-hidden>
          {current.icon}
        </span>
        <span className="project-switcher-text">
          <span className="project-switcher-kicker">Projet</span>
          <span className="project-switcher-name">{current.name}</span>
        </span>
        <span className="caret" aria-hidden>
          ▾
        </span>
      </button>
      {open && (
        <div className="project-menu" role="menu">
          <ul>
            {projects.map((p) => (
              <li key={p.id} role="none">
                <button
                  role="menuitemradio"
                  aria-checked={p.id === current.id}
                  className={p.id === current.id ? 'active' : ''}
                  onClick={() => {
                    setOpen(false)
                    onSelect(p.id)
                  }}
                >
                  <span aria-hidden>{p.icon}</span>
                  <span className="project-menu-name">{p.name}</span>
                  {p.id === current.id && <span aria-hidden>✓</span>}
                </button>
              </li>
            ))}
          </ul>
          <hr />
          {creating ? (
            <NewProjectForm
              onCancel={() => setCreating(false)}
              onCreate={(name, icon) => {
                setOpen(false)
                onCreate(name, icon)
              }}
            />
          ) : (
            <ul>
              <li role="none">
                <button role="menuitem" onClick={() => setCreating(true)}>
                  <span aria-hidden>＋</span> Nouveau projet
                </button>
              </li>
              {!projects.some((p) => p.id === EXAMPLE_PROJECT_ID) && (
                <li role="none">
                  <button
                    role="menuitem"
                    onClick={() => {
                      setOpen(false)
                      onExample()
                    }}
                  >
                    <span aria-hidden>✨</span> Découvrir le projet exemple
                  </button>
                </li>
              )}
              <li role="none">
                <button
                  role="menuitem"
                  onClick={() => {
                    setOpen(false)
                    onManage()
                  }}
                >
                  <span aria-hidden>⚙️</span> Gérer les projets
                </button>
              </li>
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function IconPicker({ value, onChange }: { value: string; onChange(icon: string): void }) {
  return (
    <select className="project-icon-picker" aria-label="Icône du projet" value={value} onChange={(e) => onChange(e.target.value)}>
      {PROJECT_ICONS.map((i) => (
        <option key={i} value={i}>
          {i}
        </option>
      ))}
    </select>
  )
}

function NewProjectForm({ onCreate, onCancel }: { onCreate(name: string, icon: string): void; onCancel(): void }) {
  const [name, setName] = useState('')
  const [icon, setIcon] = useState<string>(PROJECT_ICONS[1])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim()) onCreate(name.trim(), icon)
  }
  return (
    <form className="project-new" onSubmit={submit}>
      <div className="project-new-row">
        <IconPicker value={icon} onChange={setIcon} />
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nom du projet (ex. Maison de Lyon)"
          aria-label="Nom du nouveau projet"
        />
      </div>
      <div className="project-new-actions">
        <button type="button" onClick={onCancel}>
          Annuler
        </button>
        <button type="submit" className="primary" disabled={!name.trim()}>
          Créer et ouvrir
        </button>
      </div>
    </form>
  )
}

interface ManagerProps {
  projects: ProjectInfo[]
  currentId: string
  onClose(): void
  onSelect(id: string): void
  onCreate(name: string, icon: string): void
  onUpdate(id: string, changes: Partial<Pick<ProjectInfo, 'name' | 'icon'>>): void
  onDelete(project: ProjectInfo): void
  /** Crée le projet exemple, ou le remet dans son état d'origine (reset). */
  onExample(reset: boolean): void
  /** Chargement du projet exemple en cours. */
  exampleBusy?: boolean
}

/** Fenêtre de gestion : renommer, changer l'icône, ouvrir, créer et supprimer des projets. */
export function ProjectManager({
  projects,
  currentId,
  onClose,
  onSelect,
  onCreate,
  onUpdate,
  onDelete,
  onExample,
  exampleBusy,
}: ManagerProps) {
  const hasExample = projects.some((p) => p.id === EXAMPLE_PROJECT_ID)
  const ref = useRef<HTMLDialogElement>(null)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal?.()
  }, [])

  return (
    <dialog
      ref={ref}
      className="project-manager"
      aria-labelledby="project-manager-title"
      onClose={onClose}
      onCancel={onClose}
    >
      <header>
        <h2 id="project-manager-title">Mes projets</h2>
        <button className="icon-only" aria-label="Fermer" onClick={onClose}>
          ✕
        </button>
      </header>
      <p className="muted">
        Chaque projet a ses propres documents, échéances, dépenses, suivi de chantier, inspirations et plans. La
        recherche ne porte que sur le projet ouvert.
      </p>
      <ul className="project-manager-list">
        {projects.map((p) => (
          <li key={p.id} className={p.id === currentId ? 'current' : ''}>
            <IconPicker value={p.icon} onChange={(icon) => onUpdate(p.id, { icon })} />
            <input
              defaultValue={p.name}
              aria-label={`Nom du projet ${p.name}`}
              onBlur={(e) => {
                if (e.target.value.trim() && e.target.value.trim() !== p.name) onUpdate(p.id, { name: e.target.value })
                else e.target.value = p.name
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
            />
            {p.id === currentId ? (
              <span className="pill">Ouvert</span>
            ) : (
              <>
                <button onClick={() => onSelect(p.id)}>Ouvrir</button>
                <button
                  className="danger-outline"
                  aria-label={`Supprimer le projet ${p.name}`}
                  title="Supprimer le projet et toutes ses données"
                  onClick={() => onDelete(p)}
                >
                  🗑
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      {adding ? (
        <NewProjectForm
          onCancel={() => setAdding(false)}
          onCreate={(name, icon) => {
            setAdding(false)
            onCreate(name, icon)
          }}
        />
      ) : (
        <button className="primary" onClick={() => setAdding(true)}>
          ＋ Nouveau projet
        </button>
      )}
      <p className="muted small">Le projet ouvert ne peut pas être supprimé : ouvrez-en un autre d'abord.</p>
      <section className="project-example">
        <span className="project-example-icon" aria-hidden>
          ✨
        </span>
        <div>
          <h3>Projet exemple</h3>
          <p className="muted small">
            Une maison de 140 m² construite par un promoteur entre janvier 2027 et juin 2028, pour 900 000 € : documents,
            échéancier, dépenses, suivi de chantier, inspirations, plans et maquette 3D déjà remplis.
          </p>
        </div>
        <button disabled={exampleBusy} onClick={() => onExample(hasExample)}>
          {exampleBusy ? 'Chargement…' : hasExample ? 'Remettre à zéro' : 'Ajouter'}
        </button>
      </section>
    </dialog>
  )
}
