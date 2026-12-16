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
import { isAnalyzing, useDocuments } from './store'
import { todayIso } from '../echeancier/model'
import { BarList, Dashboard, Kpi, KpiRow, MiniList, Panel, PanelGrid } from '../ui/Dashboard'
import { DeleteButton, SelectionBar } from '../ui/DeleteControls'
import { useSelection } from '../ui/useSelection'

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
  const selection = useSelection()

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (items ?? [])
      .filter((d) => !isPlan(d))
      .filter((d) => filter === 'toutes' || d.category === filter)
      .filter((d) => !q || d.name.toLowerCase().includes(q) || d.notes?.toLowerCase().includes(q))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [items, filter, search])

  /** Documents rangés dans cet onglet (sans les plans), pour le tableau de bord. */
  const docs = useMemo(
    () => (items ?? []).filter((d) => !isPlan(d)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [items],
  )
  const stats = useMemo(() => {
    const month = todayIso().slice(0, 7)
    const byCategory = CATEGORIES.filter((c) => !isPlan({ category: c.id }))
      .map((c) => ({ key: c.id, label: c.label, value: docs.filter((d) => d.category === c.id).length }))
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value)
    return {
      size: docs.reduce((s, d) => s + (d.fileId ? d.size : 0), 0),
      thisMonth: docs.filter((d) => d.createdAt.startsWith(month)).length,
      links: docs.filter((d) => !d.fileId).length,
      withNotes: docs.filter((d) => d.notes?.trim()).length,
      byCategory,
    }
  }, [docs])

  // Un fichier supprimé juste après l'import disparaît aussi de l'encart « rangés automatiquement ».
  const importedNow = imported.filter((d) => items?.some((i) => i.id === d.id))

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

      {importedNow.length > 0 && (
        <div className="card import-notice" role="status">
          <div className="import-notice-header">
            <strong>
              {importedNow.length === 1 ? 'Fichier rangé' : `${importedNow.length} fichiers rangés`} automatiquement
            </strong>
            <button onClick={() => setImported([])} aria-label="Fermer">
              ✕
            </button>
          </div>
          <ul>
            {importedNow.map((d) => {
              const current = items?.find((i) => i.id === d.id)
              if (!current) return null
              return (
                <li key={d.id}>
                  <button className="link" onClick={() => onOpen(d.id)}>
                    {current.name}
                  </button>{' '}
                  →{' '}
                  <select
                    className="inline-select"
                    aria-label={`Catégorie de ${current.name}`}
                    value={current.category}
                    onChange={(e) => void update(current.id, { category: e.target.value as CategoryId })}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  {tabOf(current) !== 'documents' && (
                    <span className="muted">
                      {' '}
                      (onglet {tabOf(current) === 'plans' ? 'Plans 2D et 3D' : 'Inspirations'})
                    </span>
                  )}
                  {isAnalyzing(current.id) ? (
                    <span className="muted"> · lecture du contenu…</span>
                  ) : current.autoReasons?.length ? (
                    <span className="muted"> (indices : {current.autoReasons.join(', ')})</span>
                  ) : null}
                </li>
              )
            })}
          </ul>
          <p className="muted">
            L'app lit le contenu des fichiers (texte des PDF, scans et photos de documents) et peut les ranger à
            nouveau. Pour corriger, choisissez la catégorie ci-dessus.
          </p>
        </div>
      )}

      {docs.length > 0 && (
        <Dashboard label="Tableau de bord des documents">
          <KpiRow>
            <Kpi icon="📁" label="Documents" value={docs.length} hint={`${stats.byCategory.length} catégorie${stats.byCategory.length > 1 ? 's' : ''}`} />
            <Kpi icon="🆕" label="Ajoutés ce mois-ci" value={stats.thisMonth} tone={stats.thisMonth ? 'accent' : 'neutral'} />
            <Kpi icon="💾" label="Espace utilisé" value={formatSize(stats.size)} hint="sur cet appareil" />
            <Kpi icon="📝" label="Avec des notes" value={stats.withNotes} hint={stats.links ? `${stats.links} lien${stats.links > 1 ? 's' : ''} enregistré${stats.links > 1 ? 's' : ''}` : undefined} />
          </KpiRow>
          <PanelGrid>
            <Panel
              title="Par catégorie"
              action={
                filter !== 'toutes' && (
                  <button className="link-button" onClick={() => setFilter('toutes')}>
                    Tout afficher
                  </button>
                )
              }
            >
              <BarList
                items={stats.byCategory}
                selected={filter}
                onSelect={(id) => setFilter(filter === id ? 'toutes' : (id as CategoryId))}
              />
            </Panel>
            <Panel title="Derniers ajouts">
              <MiniList empty="Aucun document.">
                {docs.slice(0, 5).map((d) => (
                  <li key={d.id}>
                    <button onClick={() => onOpen(d.id)}>
                      <span className="doc-icon" aria-hidden>
                        {ICONS[previewKind(d.mimeType, d.name)]}
                      </span>
                      <span className="mini-text">
                        <span className="mini-title">{d.name}</span>
                        <span className="muted">
                          {categoryLabel(d.category)} · {new Date(d.createdAt).toLocaleDateString('fr-FR')}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </MiniList>
            </Panel>
          </PanelGrid>
        </Dashboard>
      )}

      <div className="section-head">
        <h3 className="section-title">
          Tous les documents <span className="muted">{visible.length}</span>
        </h3>
        {visible.length > 0 && !selection.active && (
          <button className="link-button" onClick={selection.start}>
            Sélectionner
          </button>
        )}
      </div>

      {selection.active && (
        <SelectionBar
          count={selection.ids.size}
          total={visible.length}
          onSelectAll={() => selection.set(visible.map((d) => d.id))}
          onClear={() => selection.set([])}
          onDelete={() => {
            void remove(visible.filter((d) => selection.ids.has(d.id)))
            selection.stop()
          }}
          onDone={selection.stop}
        />
      )}

      <input
        className="search"
        type="search"
        placeholder="Rechercher un document…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="chips" role="tablist">
        {[
          { id: 'toutes' as const, label: 'Tous' },
          // Seules les catégories qui contiennent des documents sont proposées.
          ...CATEGORIES.filter(
            (c) => !isPlan({ category: c.id }) && (c.id === filter || items?.some((d) => d.category === c.id)),
          ),
        ].map((c) => (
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
        ))}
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
              ) : selection.active ? (
                <label className={selection.ids.has(d.id) ? 'doc-row selectable selected' : 'doc-row selectable'}>
                  <input type="checkbox" checked={selection.ids.has(d.id)} onChange={() => selection.toggle(d.id)} />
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
                </label>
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
                  <DeleteButton label={d.name} onConfirm={() => void remove(d)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
