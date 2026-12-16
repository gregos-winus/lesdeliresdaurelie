import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { NO_ROOM, ROOMS, isLink, renamed, type DocumentItem } from '../documents/model'
import { getDocumentFile, useDocuments } from '../documents/store'
import { firstUrl, guessRoom, siteName } from './rooms'
import { priceSummary } from './references'
import { formatEuros } from '../echeancier/model'
import { BarList, Dashboard, Kpi, KpiRow, Panel, PanelGrid } from '../ui/Dashboard'
import { SelectionBar } from '../ui/DeleteControls'
import { useSelection } from '../ui/useSelection'

export interface SharedLink {
  url?: string
  title?: string
  text?: string
}

interface Props {
  onOpen(docId: string): void
  /** Lien reçu par le menu « Partager » du téléphone, à proposer à l'ouverture. */
  shared?: SharedLink
  onSharedHandled(): void
}

function Thumbnail({ doc }: { doc: DocumentItem }) {
  const [src, setSrc] = useState<string | undefined>()
  useEffect(() => {
    if (!doc.mimeType.startsWith('image/')) return
    let url: string | undefined
    let cancelled = false
    void getDocumentFile(doc).then((blob) => {
      if (cancelled || !blob) return
      url = URL.createObjectURL(blob)
      setSrc(url)
    })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [doc])
  if (src) return <img src={src} alt="" loading="lazy" />
  return (
    <span className="thumb-placeholder" aria-hidden>
      {isLink(doc) ? '🔗' : '📄'}
      {doc.url && <small>{siteName(doc.url)}</small>}
    </span>
  )
}

function LinkForm({
  initial,
  defaultRoom,
  onSave,
  onCancel,
}: {
  initial?: SharedLink
  defaultRoom?: string
  onSave(link: { url: string; name: string; room?: string; notes?: string }, photo?: File): void
  onCancel(): void
}) {
  const sharedUrl = initial?.url || firstUrl(initial?.text)
  const sharedText = initial?.text?.replace(sharedUrl ?? '', '').trim()
  const [url, setUrl] = useState(sharedUrl ?? '')
  const [name, setName] = useState(initial?.title || sharedText || '')
  const [room, setRoom] = useState(defaultRoom ?? guessRoom(initial?.title, initial?.text) ?? '')
  const [notes, setNotes] = useState('')
  const [photo, setPhoto] = useState<File | undefined>()
  const urlValid = /^https?:\/\/\S+$/.test(url.trim())

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!urlValid) return
    const cleanUrl = url.trim()
    onSave(
      {
        url: cleanUrl,
        name: name.trim() || `Inspiration ${siteName(cleanUrl) ?? ''}`.trim(),
        room: room || guessRoom(name) || undefined,
        notes: notes.trim() || undefined,
      },
      photo,
    )
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h3>Ajouter un lien d'inspiration</h3>
      <label>
        Lien (Instagram, Pinterest, site marchand…)
        <input
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.instagram.com/p/…"
          autoFocus={!sharedUrl}
        />
      </label>
      {url && !urlValid && <p className="field-error">Le lien doit commencer par https://</p>}
      <label>
        Titre
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. : cuisine bois et blanc" />
      </label>
      <label>
        Pièce
        <select value={room} onChange={(e) => setRoom(e.target.value)}>
          <option value="">Sans pièce</option>
          {ROOMS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </label>
      <label>
        Capture d'écran (facultatif, pour voir l'image sans ouvrir le lien)
        <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0])} />
      </label>
      <label>
        Notes
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ce qui plaît : couleur, matière…"
        />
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

export default function InspirationsPage({ onOpen, shared, onSharedHandled }: Props) {
  const { items, error, clearError, add, addLink, update, remove } = useDocuments()
  const selection = useSelection()
  const [room, setRoom] = useState<string>('toutes')
  const [linkForm, setLinkForm] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)

  const inspirations = useMemo(
    () =>
      (items ?? []).filter((d) => d.category === 'inspiration').sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [items],
  )
  const counts = useMemo(() => {
    const c = new Map<string, number>()
    for (const d of inspirations) c.set(d.room ?? NO_ROOM, (c.get(d.room ?? NO_ROOM) ?? 0) + 1)
    return c
  }, [inspirations])
  const stats = useMemo(() => {
    const refs = inspirations.reduce((n, d) => n + (d.references?.length ?? 0), 0)
    const priced = inspirations.map((d) => priceSummary(d.references ?? []).best?.price).filter((p): p is number => p !== undefined)
    const sites = new Map<string, number>()
    for (const d of inspirations) {
      const site = d.url ? siteName(d.url) : undefined
      if (site) sites.set(site, (sites.get(site) ?? 0) + 1)
    }
    return {
      refs,
      priced: priced.length,
      budget: priced.reduce((s, p) => s + p, 0),
      rooms: [...counts.entries()]
        .map(([key, value]) => ({ key, label: key, value }))
        .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, 'fr')),
      sites: [...sites.entries()].map(([key, value]) => ({ key, label: key, value })).sort((a, b) => b.value - a.value),
    }
  }, [inspirations, counts])
  const visible = room === 'toutes' ? inspirations : inspirations.filter((d) => (d.room ?? NO_ROOM) === room)
  const roomForNew = room === 'toutes' || room === NO_ROOM ? undefined : room

  if (linkForm || shared) {
    return (
      <LinkForm
        initial={shared}
        defaultRoom={roomForNew}
        onCancel={() => {
          setLinkForm(false)
          onSharedHandled()
        }}
        onSave={(link, photo) => {
          setLinkForm(false)
          onSharedHandled()
          void (async () => {
            if (!photo) {
              await addLink({ ...link, category: 'inspiration' })
              return
            }
            // La capture devient le document ; il garde le lien, le titre et les notes saisis.
            const [doc] = await add([photo], { category: 'inspiration', room: link.room, url: link.url })
            if (doc) await update(doc.id, { name: renamed(doc.name, link.name) ?? doc.name, notes: link.notes })
          })()
        }}
      />
    )
  }

  return (
    <div className="inspirations">
      <div className="page-header">
        <h2>Inspirations déco</h2>
        <div className="header-actions">
          <button className="primary" onClick={() => photoInput.current?.click()}>
            + Photo
          </button>
          <button onClick={() => setLinkForm(true)}>+ Lien</button>
        </div>
        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files ?? [])
            e.target.value = ''
            if (files.length) void add(files, { category: 'inspiration', room: roomForNew })
          }}
        />
      </div>

      {error && (
        <p className="error" role="alert">
          {error} <button onClick={clearError}>OK</button>
        </p>
      )}

      {inspirations.length > 0 && (
        <Dashboard label="Tableau de bord des inspirations">
          <KpiRow>
            <Kpi icon="💡" label="Inspirations" value={inspirations.length} />
            <Kpi
              icon="🛋️"
              label="Pièces concernées"
              value={stats.rooms.filter((r) => r.key !== NO_ROOM).length}
              hint={counts.get(NO_ROOM) ? `${counts.get(NO_ROOM)} sans pièce` : undefined}
            />
            <Kpi icon="🏷️" label="Produits repérés" value={stats.refs} hint={`pour ${stats.priced} inspiration${stats.priced > 1 ? 's' : ''} avec un prix`} />
            <Kpi
              icon="💶"
              label="Budget au meilleur prix"
              value={stats.priced ? formatEuros(stats.budget) : '—'}
              tone="accent"
              hint={stats.priced ? 'total des produits les moins chers' : 'Ajoutez des références de prix'}
            />
          </KpiRow>
          <PanelGrid>
            <Panel
              title="Par pièce"
              action={
                room !== 'toutes' && (
                  <button className="link-button" onClick={() => setRoom('toutes')}>
                    Toutes
                  </button>
                )
              }
            >
              <BarList items={stats.rooms} selected={room} onSelect={(r) => setRoom(room === r ? 'toutes' : r)} />
            </Panel>
            {stats.sites.length > 0 && (
              <Panel title="Sources">
                <BarList items={stats.sites} limit={5} />
              </Panel>
            )}
          </PanelGrid>
        </Dashboard>
      )}

      <div className="section-head">
        <h3 className="section-title">Galerie</h3>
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

      <div className="chips" role="tablist">
        {['toutes', ...ROOMS, NO_ROOM]
          .filter((r) => r === 'toutes' || counts.has(r) || r === room)
          .map((r) => (
            <button
              key={r}
              role="tab"
              aria-selected={room === r}
              className={room === r ? 'chip active' : 'chip'}
              onClick={() => setRoom(r)}
            >
              {r === 'toutes' ? 'Toutes' : r}
              {r !== 'toutes' && <span className="count">{counts.get(r) ?? 0}</span>}
            </button>
          ))}
        <select
          className="chip"
          aria-label="Autre pièce"
          value=""
          onChange={(e) => e.target.value && setRoom(e.target.value)}
        >
          <option value="">+ Pièce…</option>
          {ROOMS.filter((r) => !counts.has(r)).map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {items === undefined ? (
        <p className="muted">Chargement…</p>
      ) : visible.length === 0 ? (
        <div className="empty">
          <p>Aucune inspiration{room !== 'toutes' ? ` pour « ${room} »` : ''}.</p>
          <p className="muted">
            Ajoutez des photos ou des captures d'écran, ou collez un lien Instagram ou Pinterest. Sur Android, vous
            pouvez aussi utiliser le bouton « Partager » d'Instagram ou de Pinterest une fois l'app installée.
          </p>
        </div>
      ) : (
        <ul className="gallery">
          {visible.map((d) => (
            <li key={d.id}>
              <button
                className={selection.ids.has(d.id) ? 'gallery-item selected' : 'gallery-item'}
                aria-pressed={selection.active ? selection.ids.has(d.id) : undefined}
                onClick={() => (selection.active ? selection.toggle(d.id) : onOpen(d.id))}
              >
                <span className="thumb">
                  {selection.active && (
                    <span className="select-mark" aria-hidden>
                      {selection.ids.has(d.id) ? '✓' : ''}
                    </span>
                  )}
                  <Thumbnail doc={d} />
                </span>
                <span className="gallery-caption">
                  <span className="doc-name">{d.name.replace(/\.[a-z0-9]{2,5}$/i, '')}</span>
                  <span className="muted">
                    {d.room ?? NO_ROOM}
                    {d.url ? ` · ${siteName(d.url)}` : ''}
                  </span>
                  <BestPrice doc={d} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function BestPrice({ doc }: { doc: DocumentItem }) {
  const best = priceSummary(doc.references ?? []).best
  if (!best || best.price === undefined) return null
  return (
    <span className="best-price">
      dès {formatEuros(best.price)} · {best.merchant}
    </span>
  )
}
