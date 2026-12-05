import { lazy, Suspense, useEffect, useState } from 'react'
import RenameField from './RenameField'
import { CATEGORIES, formatSize, previewKind, type CategoryId, type DocumentItem } from './model'
import { getDocumentFile } from './store'

const PdfViewer = lazy(() => import('./PdfViewer'))

interface Props {
  doc: DocumentItem
  onClose(): void
  onUpdate(changes: Partial<Pick<DocumentItem, 'name' | 'category' | 'notes'>>): void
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
        {doc.autoReasons && (
          <span className="muted">
            Rangé automatiquement{doc.autoReasons.length ? ` (${doc.autoReasons.join(', ')})` : ''}
          </span>
        )}
        <span className="muted">
          {formatSize(doc.size)} · ajouté le {new Date(doc.createdAt).toLocaleDateString('fr-FR')}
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
            Aperçu indisponible pour ce type de fichier. Les plans 3D (IFC, glTF, OBJ) seront affichables
            dans une prochaine version.
          </p>
        )}
      </div>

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
