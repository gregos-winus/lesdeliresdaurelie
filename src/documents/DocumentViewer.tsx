import { lazy, Suspense, useEffect, useState } from 'react'
import RenameField from './RenameField'
import { CATEGORIES, formatSize, isLink, previewKind, ROOMS, type CategoryId, type DocumentItem } from './model'
import { attachImage, getDocumentFile, type DocumentChanges } from './store'
import { siteName } from '../inspirations/rooms'
import ReferencesPanel from '../inspirations/ReferencesPanel'

const PdfViewer = lazy(() => import('./PdfViewer'))

interface Props {
  doc: DocumentItem
  onClose(): void
  onUpdate(changes: DocumentChanges): void
  onRemove(): void
}

export default function DocumentViewer({ doc, onClose, onUpdate, onRemove }: Props) {
  const [blob, setBlob] = useState<Blob | undefined>()
  const [url, setUrl] = useState<string | undefined>()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const kind = previewKind(doc.mimeType, doc.name)

  useEffect(() => {
    let objectUrl: string | undefined
    let cancelled = false
    void getDocumentFile(doc).then((b) => {
      if (cancelled || !b) return
      objectUrl = URL.createObjectURL(b)
      setBlob(b)
      setUrl(objectUrl)
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [doc])

  return (
    <div className="viewer">
      <div className="viewer-header">
        <button onClick={onClose}>‹ Retour</button>
        {renaming ? (
          <RenameField name={doc.name} onRename={(name) => onUpdate({ name })} onDone={() => setRenaming(false)} />
        ) : (
          <>
            <h2 className="viewer-title">{doc.name}</h2>
            <button onClick={() => setRenaming(true)}>✏️ Renommer</button>
          </>
        )}
      </div>

      <div className="viewer-meta">
        <label>
          Catégorie{' '}
          <select value={doc.category} onChange={(e) => onUpdate({ category: e.target.value as CategoryId })}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {(doc.category === 'inspiration' || doc.room) && (
          <label>
            Pièce{' '}
            <select value={doc.room ?? ''} onChange={(e) => onUpdate({ room: e.target.value || undefined })}>
              <option value="">Sans pièce</option>
              {ROOMS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
        )}
        {doc.autoReasons && (
          <span className="muted">
            Rangé automatiquement{doc.autoReasons.length ? ` (${doc.autoReasons.join(', ')})` : ''}
          </span>
        )}
        <span className="muted">
          {isLink(doc) ? 'Lien' : formatSize(doc.size)} · ajouté le{' '}
          {new Date(doc.createdAt).toLocaleDateString('fr-FR')}
        </span>
      </div>

      <textarea
        className="notes"
        placeholder="Notes (ex. : version du 12/11, à valider avec le promoteur)"
        defaultValue={doc.notes ?? ''}
        onBlur={(e) => {
          if (e.target.value !== (doc.notes ?? '')) onUpdate({ notes: e.target.value })
        }}
      />

      {doc.category === 'inspiration' && (
        <ReferencesPanel
          doc={doc}
          image={kind === 'image' ? blob : undefined}
          imageUrl={kind === 'image' ? url : undefined}
          onChange={(references) => onUpdate({ references })}
          onAttachImage={(file) => void attachImage(doc, file)}
        />
      )}

      {doc.url && (
        <a className="button link-out" href={doc.url} target="_blank" rel="noreferrer noopener">
          🔗 Ouvrir sur {siteName(doc.url) ?? 'le site'}
        </a>
      )}

      {!isLink(doc) && (
        <div className="viewer-body">
          {!blob && <p className="muted">Chargement…</p>}
          {blob && kind === 'pdf' && (
            <Suspense fallback={<p className="muted">Chargement du lecteur PDF…</p>}>
              <PdfViewer blob={blob} />
            </Suspense>
          )}
          {url && kind === 'image' && <img className="image-preview" src={url} alt={doc.name} />}
          {blob && kind === 'none' && (
            <p className="muted">
              Aperçu indisponible pour ce type de fichier. Les plans 3D (IFC, glTF, OBJ) s'affichent dans l'onglet 3D.
            </p>
          )}
        </div>
      )}

      <div className="viewer-actions">
        {url && (
          <a className="button" href={url} download={doc.name}>
            Télécharger
          </a>
        )}
        {confirmDelete ? (
          <>
            <button className="danger" onClick={onRemove}>
              Confirmer la suppression
            </button>
            <button onClick={() => setConfirmDelete(false)}>Annuler</button>
          </>
        ) : (
          <button className="danger-outline" onClick={() => setConfirmDelete(true)}>
            Supprimer
          </button>
        )}
      </div>
    </div>
  )
}
