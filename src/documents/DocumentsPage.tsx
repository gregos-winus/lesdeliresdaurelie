import { useMemo, useRef, useState, type DragEvent } from 'react'
import DocumentViewer from './DocumentViewer'
import RenameField from './RenameField'
import {
  CATEGORIES,
  categoryLabel,
  formatSize,
  isPlan,
  previewKind,
  tabOf,
  type CategoryId,
  type DocumentItem,
} from './model'
import { useDocuments } from './store'

type Filter = CategoryId | 'toutes'

const ICONS = { pdf: '📄', image: '🖼️', link: '🔗', none: '📎' } as const

interface Props {
  /** Document ouvert (piloté par l'adresse de la page). */
  openId?: string
  onOpen(id: string | undefined): void
}

export default function DocumentsPage({ openId, onOpen }: Props) {
  const { items, error, clearError, add, update, remove } = useDocuments()
  const [filter, setFilter] = useState<Filter>('toutes')
  const [search, setSearch] = useState('')
  const [dragging, setDragging] = useState(false)
  const [renamingId, setRenamingId] = useState<string | undefined>()
  const [imported, setImported] = useState<DocumentItem[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (items ?? [])
      .filter((d) => !isPlan(d))
      .filter((d) => filter === 'toutes' || d.category === filter)
      .filter((d) => !q || d.name.toLowerCase().includes(q) || d.notes?.toLowerCase().includes(q))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [items, filter, search])

  const importFiles = (files: FileList | null) => {
    if (!files?.length) return
    void add(Array.from(files)).then(setImported)
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    importFiles(e.dataTransfer.files)
  }

  const open = items?.find((d) => d.id === openId)
  if (open) {
    return (
      <DocumentViewer
        key={open.id}
        doc={open}
        onClose={() => onOpen(undefined)}
        onUpdate={(changes) => void update(open.id, changes)}
        onRemove={() => {
          onOpen(undefined)
          void remove(open)
        }}
      />
    )
  }

  return (
    <div
      className={dragging ? 'documents dragging' : 'documents'}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <div className="page-header">
        <h2>Documents</h2>
        <button className="primary" onClick={() => inputRef.current?.click()}>
          + Ajouter
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            importFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {error && (
        <p className="error" role="alert">
          {error} <button onClick={clearError}>OK</button>
        </p>
      )}

      {imported.length > 0 && (
        <div className="card import-notice" role="status">
          <div className="import-notice-header">
            <strong>
              {imported.length === 1 ? 'Fichier rangé' : `${imported.length} fichiers rangés`} automatiquement
            </strong>
            <button onClick={() => setImported([])} aria-label="Fermer">
              ✕
            </button>
          </div>
          <ul>
            {imported.map((d) => {
              const current = items?.find((i) => i.id === d.id)
              if (!current) return null
              return (
                <li key={d.id}>
                  <button className="link" onClick={() => onOpen(d.id)}>
                    {current.name}
                  </button>{' '}
                  → <strong>{categoryLabel(current.category)}</strong>
                  {tabOf(current) !== 'documents' && (
                    <span className="muted"> (onglet {tabOf(current) === 'plans' ? 'Plans' : 'Inspirations'})</span>
                  )}
                  {current.autoReasons?.length ? (
                    <span className="muted"> (mots repérés : {current.autoReasons.join(', ')})</span>
                  ) : null}
                </li>
              )
            })}
          </ul>
          <p className="muted">Pour corriger, ouvrez le fichier et changez sa catégorie.</p>
        </div>
      )}

      <input
        className="search"
        type="search"
        placeholder="Rechercher un document…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="chips" role="tablist">
        {[{ id: 'toutes' as const, label: 'Tous' }, ...CATEGORIES.filter((c) => !isPlan({ category: c.id }))].map(
          (c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={filter === c.id}
              className={filter === c.id ? 'chip active' : 'chip'}
              onClick={() => setFilter(c.id)}
            >
              {c.label}
              {c.id !== 'toutes' && items && (
                <span className="count">{items.filter((d) => d.category === c.id).length}</span>
              )}
            </button>
          ),
        )}
      </div>

      {items === undefined ? (
        <p className="muted">Chargement…</p>
      ) : visible.length === 0 ? (
        <div className="empty">
          <p>Aucun document{filter !== 'toutes' ? ` dans « ${categoryLabel(filter)} »` : ''}.</p>
          <p className="muted">
            Ajoutez des plans, des PDF ou des photos avec le bouton « Ajouter » ou en les glissant ici.
          </p>
        </div>
      ) : (
        <ul className="doc-list">
          {visible.map((d) => (
            <li key={d.id}>
              {renamingId === d.id ? (
                <div className="doc-row renaming">
                  <RenameField
                    name={d.name}
                    onRename={(name) => void update(d.id, { name })}
                    onDone={() => setRenamingId(undefined)}
                  />
                </div>
              ) : (
                <div className="doc-row-wrap">
                  <button className="doc-row" onClick={() => onOpen(d.id)}>
                    <span className="doc-icon" aria-hidden>
                      {ICONS[previewKind(d.mimeType, d.name)]}
                    </span>
                    <span className="doc-text">
                      <span className="doc-name">{d.name}</span>
                      <span className="muted">
                        {categoryLabel(d.category)} · {d.fileId ? formatSize(d.size) : 'lien'} ·{' '}
                        {new Date(d.createdAt).toLocaleDateString('fr-FR')}
                      </span>
                    </span>
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Renommer ${d.name}`}
                    title="Renommer"
                    onClick={() => setRenamingId(d.id)}
                  >
                    ✏️
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
