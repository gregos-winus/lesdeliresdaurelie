import { useEffect, useState } from 'react'
import type { DocumentItem } from '../documents/model'
import { getDocumentFile } from '../documents/store'
import PhotoThumb from './PhotoThumb'
import {
  NO_LOT,
  countByStatus,
  formatDateTime,
  formatNumber,
  formatShortDate,
  statsByLot,
  statusInfo,
  toCsv,
  type ObsFilter,
  type Observation,
} from './model'
import { drawPins, loadPlan } from './planRender'

interface Props {
  items: Observation[]
  filter: ObsFilter
  plans: DocumentItem[]
  onClose(): void
}

interface PlanSnapshot {
  key: string
  title: string
  src: string
}

/** Image de chaque page de plan qui porte au moins un repère, avec les repères dessinés. */
async function snapshots(items: Observation[], plans: DocumentItem[]): Promise<PlanSnapshot[]> {
  const result: PlanSnapshot[] = []
  for (const doc of plans) {
    const onPlan = items.filter((o) => o.pin?.docId === doc.id)
    if (!onPlan.length) continue
    const blob = await getDocumentFile(doc)
    if (!blob) continue
    const plan = await loadPlan(blob, doc.mimeType, doc.name)
    try {
      const pages = [...new Set(onPlan.map((o) => o.pin!.page))].sort((a, b) => a - b)
      for (const page of pages) {
        const canvas = await plan.render(page, 1600)
        drawPins(
          canvas,
          onPlan
            .filter((o) => o.pin!.page === page)
            .map((o) => ({ x: o.pin!.x, y: o.pin!.y, label: String(o.number), color: statusInfo(o.status).color })),
        )
        result.push({
          key: `${doc.id}:${page}`,
          title: doc.name + (plan.numPages > 1 ? ` – page ${page}` : ''),
          src: canvas.toDataURL('image/jpeg', 0.85),
        })
      }
    } finally {
      plan.destroy()
    }
  }
  return result
}

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function filterLabel(f: ObsFilter): string {
  const parts = [
    f.status === 'actives' ? 'à traiter' : f.status ? statusInfo(f.status).label.toLowerCase() : undefined,
    f.lot && `lot ${f.lot}`,
    f.intervenant && `intervenant ${f.intervenant}`,
  ].filter(Boolean)
  return parts.length ? `Observations ${parts.join(', ')}` : 'Toutes les observations'
}

/** Rapport de visite imprimable (et enregistrable en PDF depuis la fenêtre d'impression), plus export tableur. */
export default function ReportView({ items, filter, plans, onClose }: Props) {
  const [snaps, setSnaps] = useState<PlanSnapshot[] | undefined>()
  const [error, setError] = useState<string | undefined>()
  const sorted = [...items].sort((a, b) => a.number - b.number)
  const planName = (id: string) => plans.find((p) => p.id === id)?.name
  const [now] = useState(() => new Date())

  useEffect(() => {
    let cancelled = false
    snapshots(items, plans)
      .then((s) => !cancelled && setSnaps(s))
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : String(e))
        setSnaps([])
      })
    return () => {
      cancelled = true
    }
  }, [items, plans])

  const stamp = now.toISOString().slice(0, 10)

  return (
    <div className="report">
      <div className="toolbar no-print">
        <button onClick={onClose}>‹ Retour</button>
        <span className="spacer" />
        <button onClick={() => download(`observations-${stamp}.csv`, toCsv(sorted, planName), 'text/csv;charset=utf-8')}>
          📊 Excel (CSV)
        </button>
        <button className="primary" onClick={() => window.print()} disabled={snaps === undefined}>
          🖨️ Imprimer / PDF
        </button>
      </div>
      <p className="muted no-print">
        Pour obtenir un PDF, choisissez « Enregistrer au format PDF » comme imprimante.
      </p>

      <header className="report-header">
        <h2>Rapport de suivi de chantier</h2>
        <p>
          {filterLabel(filter)} · {sorted.length} observation{sorted.length > 1 ? 's' : ''} · édité le{' '}
          {now.toLocaleDateString('fr-FR', { dateStyle: 'long' })}
        </p>
      </header>

      <section className="report-block">
        <h3>Synthèse</h3>
        <div className="status-tiles">
          {countByStatus(sorted).map((c) => (
            <div key={c.status} className="status-tile" style={{ borderTopColor: c.color }}>
              <strong style={{ color: c.color }}>{c.count}</strong>
              <span>{c.label}</span>
            </div>
          ))}
        </div>
        <table className="report-table">
          <thead>
            <tr>
              <th>Lot</th>
              <th>À traiter</th>
              <th>Résolues</th>
              <th>Avancement</th>
            </tr>
          </thead>
          <tbody>
            {statsByLot(sorted).map((s) => (
              <tr key={s.lot}>
                <td>{s.lot}</td>
                <td>{s.open}</td>
                <td>{s.resolved}</td>
                <td>{Math.round(s.rate * 100)} %</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {error && <p className="error">Plans non inclus : {error}</p>}
      {snaps === undefined ? (
        <p className="muted">Préparation des plans…</p>
      ) : (
        snaps.map((s) => (
          <section key={s.key} className="report-block report-plan">
            <h3>📐 {s.title}</h3>
            <img src={s.src} alt={`Plan ${s.title} avec les repères`} />
          </section>
        ))
      )}

      <section className="report-block">
        <h3>Détail des observations</h3>
        {sorted.map((o) => {
          const info = statusInfo(o.status)
          return (
            <article key={o.id} className="report-obs">
              <h4>
                <span className="obs-badge" style={{ background: info.color }}>
                  {o.number}
                </span>{' '}
                {formatNumber(o.number)} – {o.title}
              </h4>
              <dl>
                <dt>Statut</dt>
                <dd>{info.label}</dd>
                <dt>Lot</dt>
                <dd>{o.lot?.trim() || NO_LOT}</dd>
                {o.intervenant && (
                  <>
                    <dt>Intervenant</dt>
                    <dd>{o.intervenant}</dd>
                  </>
                )}
                {o.dueDate && (
                  <>
                    <dt>Échéance</dt>
                    <dd>{formatShortDate(o.dueDate)}</dd>
                  </>
                )}
                {o.pin && (
                  <>
                    <dt>Plan</dt>
                    <dd>
                      {planName(o.pin.docId) ?? 'Plan supprimé'}
                      {o.pin.page > 1 ? `, page ${o.pin.page}` : ''}
                    </dd>
                  </>
                )}
                <dt>Créée le</dt>
                <dd>{formatDateTime(o.createdAt)}</dd>
              </dl>
              {o.description && <p className="report-desc">{o.description}</p>}
              {o.photos.length > 0 && (
                <div className="obs-photos">
                  {o.photos.map((p) => (
                    <PhotoThumb key={p.fileId} fileId={p.fileId} caption={`Prise le ${formatDateTime(p.takenAt)}`} />
                  ))}
                </div>
              )}
              {o.comments.length > 0 && (
                <ul className="obs-comments">
                  {o.comments.map((c) => (
                    <li key={c.id}>
                      <span className="muted">{formatDateTime(c.at)}</span> <span>{c.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          )
        })}
      </section>
    </div>
  )
}
