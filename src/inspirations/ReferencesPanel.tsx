import { useState, type FormEvent } from 'react'
import type { DocumentItem, ProductRef } from '../documents/model'
import { centsToInput, formatEuros, parseEuros } from '../echeancier/model'
import VisualSearch from './VisualSearch'
import { SEARCH_SITES, merchantFromUrl, priceSummary, searchQuery, sortByPrice } from './references'

interface Props {
  doc: DocumentItem
  /** Photo de l'inspiration, pour la recherche par image. */
  image?: Blob
  imageUrl?: string
  onChange(references: ProductRef[]): void
  onAttachImage(file: File): void
}

function RefForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: ProductRef
  onSave(r: ProductRef): void
  onCancel(): void
}) {
  const [url, setUrl] = useState(initial?.url ?? '')
  const [merchant, setMerchant] = useState(initial?.merchant ?? '')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [price, setPrice] = useState(centsToInput(initial?.price))
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const cents = parseEuros(price)
  const priceInvalid = price.trim() !== '' && cents === undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const shop = merchant.trim() || (url ? merchantFromUrl(url.trim()) : undefined)
    if (!shop || priceInvalid) return
    onSave({
      id: initial?.id ?? crypto.randomUUID(),
      merchant: shop,
      title: title.trim() || undefined,
      price: cents,
      url: url.trim() || undefined,
      notes: notes.trim() || undefined,
      addedAt: initial?.addedAt ?? new Date().toISOString(),
    })
  }

  return (
    <form className="ref-form form" onSubmit={submit}>
      <label>
        Lien du produit
        <input
          type="url"
          value={url}
          autoFocus
          placeholder="Collez le lien de la page produit"
          onChange={(e) => {
            setUrl(e.target.value)
            if (!merchant) setMerchant(merchantFromUrl(e.target.value) ?? '')
          }}
        />
      </label>
      <div className="row">
        <label>
          Marchand
          <input required value={merchant} onChange={(e) => setMerchant(e.target.value)} placeholder="Ex. : IKEA" />
        </label>
        <label>
          Prix (€)
          <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" />
        </label>
      </div>
      {priceInvalid && <p className="field-error">Prix invalide (ex. : 129,90).</p>}
      <label>
        Désignation
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. : suspension rotin Ø 50 cm" />
      </label>
      <label>
        Notes
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Livraison, coloris, délai…" />
      </label>
      <div className="form-actions">
        <button type="submit" className="primary">
          Enregistrer
        </button>
        <button type="button" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  )
}

/** Bloc « Références et prix » d'une inspiration : recherche chez les marchands et comparateur. */
export default function ReferencesPanel({ doc, image, imageUrl, onChange, onAttachImage }: Props) {
  const refs = doc.references ?? []
  const [editing, setEditing] = useState<string | 'new' | undefined>()
  const [query, setQuery] = useState(searchQuery(doc))
  const summary = priceSummary(refs)

  const save = (r: ProductRef) => {
    onChange(refs.some((x) => x.id === r.id) ? refs.map((x) => (x.id === r.id ? r : x)) : [...refs, r])
    setEditing(undefined)
  }

  return (
    <section className="card references">
      <h3>Références et prix</h3>

      <h4>Par la photo</h4>
      <VisualSearch image={image} imageUrl={imageUrl} onAttach={onAttachImage} />

      <details className="keyword-search">
        <summary>Ou par mots-clés</summary>
        <label className="ref-query">
          Rechercher
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ce que vous cherchez" />
        </label>
        <div className="search-sites">
          {SEARCH_SITES.map((s) => (
            <a
              key={s.name}
              className="chip button"
              href={s.url(query)}
              target="_blank"
              rel="noreferrer noopener"
              aria-disabled={!query.trim()}
            >
              {s.name} ↗
            </a>
          ))}
        </div>
      </details>
      <p className="muted">Trouvez le produit, puis ajoutez-le ci-dessous avec son prix pour comparer.</p>

      {summary.best && (
        <p className="ref-summary">
          Meilleur prix : <strong>{formatEuros(summary.best.price!)}</strong> chez {summary.best.merchant}
          {summary.spread !== undefined && summary.spread > 0 && (
            <span className="muted"> · jusqu'à {formatEuros(summary.spread)} d'écart</span>
          )}
        </p>
      )}

      {refs.length > 0 && (
        <ul className="ref-list">
          {sortByPrice(refs).map((r) =>
            editing === r.id ? (
              <li key={r.id}>
                <RefForm initial={r} onSave={save} onCancel={() => setEditing(undefined)} />
              </li>
            ) : (
              <li key={r.id} className={r.id === summary.best?.id && refs.length > 1 ? 'ref best' : 'ref'}>
                <div className="ref-main">
                  <strong>{r.merchant}</strong>
                  {r.title && <span className="ref-title">{r.title}</span>}
                  {r.notes && <span className="muted">{r.notes}</span>}
                </div>
                <div className="ref-side">
                  <span className="amount">{r.price !== undefined ? formatEuros(r.price) : '—'}</span>
                  <span className="ref-actions">
                    {r.url && (
                      <a href={r.url} target="_blank" rel="noreferrer noopener" aria-label={`Voir chez ${r.merchant}`}>
                        Voir ↗
                      </a>
                    )}
                    <button className="link" onClick={() => setEditing(r.id)}>
                      Modifier
                    </button>
                    <button className="link danger-link" onClick={() => onChange(refs.filter((x) => x.id !== r.id))}>
                      Retirer
                    </button>
                  </span>
                </div>
              </li>
            ),
          )}
        </ul>
      )}

      {editing === 'new' ? (
        <RefForm onSave={save} onCancel={() => setEditing(undefined)} />
      ) : (
        <button onClick={() => setEditing('new')}>+ Ajouter une référence</button>
      )}
    </section>
  )
}
