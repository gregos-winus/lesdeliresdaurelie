import { useState, type FormEvent } from 'react'
import { DownloadError, directDownloadUrl, downloadPlan, viewerSite } from './importFromUrl'

interface Props {
  onFile(file: File): Promise<void>
  onLink(link: { url: string; name: string; notes?: string }): Promise<void>
  onCancel(): void
}

type State = { step: 'idle' } | { step: 'loading' } | { step: 'failed'; message: string; provider?: string }

export default function AddPlanFromLink({ onFile, onLink, onCancel }: Props) {
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const [state, setState] = useState<State>({ step: 'idle' })
  const valid = /^https?:\/\/\S+$/.test(url.trim())
  const site = valid ? viewerSite(url) : undefined

  const saveAsLink = () =>
    onLink({
      url: url.trim(),
      name: name.trim() || (site ? `Visite 3D ${site}` : 'Plan en ligne'),
    })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    if (site) {
      await saveAsLink()
      return
    }
    setState({ step: 'loading' })
    try {
      let file = await downloadPlan(url)
      if (name.trim()) {
        const ext = /\.[a-z0-9]+$/i.exec(file.name)?.[0] ?? ''
        file = new File([file], name.trim().replace(/\.[a-z0-9]{1,5}$/i, '') + ext, { type: file.type })
      }
      await onFile(file)
    } catch (err) {
      setState({
        step: 'failed',
        message: err instanceof DownloadError ? err.message : String(err),
        provider: directDownloadUrl(url).provider,
      })
    }
  }

  return (
    <form className="card form" onSubmit={(e) => void submit(e)}>
      <h3>Ajouter un plan depuis un lien</h3>
      <label>
        Lien du fichier (IFC, glTF, OBJ, PDF ou image) ou de la visite 3D
        <input
          type="url"
          required
          autoFocus
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            setState({ step: 'idle' })
          }}
          placeholder="https://www.dropbox.com/… ou https://exemple.fr/maison.ifc"
        />
      </label>
      <label>
        Nom (facultatif)
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. : maquette promoteur v2" />
      </label>
      {site && (
        <p className="muted">
          Lien {site} : c'est une visite 3D en ligne. Elle sera gardée dans la liste des plans et s'ouvrira à part.
        </p>
      )}
      {state.step === 'failed' && (
        <div className="error" role="alert">
          <p>
            <strong>Impossible de récupérer le fichier.</strong> {state.message}
          </p>
          {state.provider === 'Google Drive' || state.provider === 'OneDrive' ? (
            <p>
              {state.provider} ne permet pas aux applications web de télécharger ses fichiers. Téléchargez le fichier
              sur l'appareil puis ajoutez-le avec « + Fichier », ou partagez-le par Dropbox.
            </p>
          ) : (
            <p>Vous pouvez télécharger le fichier puis l'ajouter avec « + Fichier », ou garder simplement le lien.</p>
          )}
          <button type="button" onClick={() => void saveAsLink()}>
            Garder le lien
          </button>
        </div>
      )}
      <div className="form-actions">
        <button type="submit" className="primary" disabled={!valid || state.step === 'loading'}>
          {state.step === 'loading' ? 'Téléchargement…' : site ? 'Enregistrer le lien' : 'Ajouter le plan'}
        </button>
        <button type="button" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  )
}
