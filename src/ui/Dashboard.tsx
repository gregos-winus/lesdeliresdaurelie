import type { ReactNode } from 'react'

/**
 * Briques communes des tableaux de bord affichés en haut de chaque onglet :
 * chiffres clés (Kpi), blocs (Panel), barres horizontales (BarList), histogramme (ColumnChart)
 * et jauge (Meter). Tout est en HTML et CSS, sans bibliothèque de graphiques.
 */

export type Tone = 'neutral' | 'accent' | 'good' | 'warning' | 'danger'

export function Dashboard({ children, label }: { children: ReactNode; label: string }) {
  return (
    <section className="dash" aria-label={label}>
      {children}
    </section>
  )
}

export function KpiRow({ children }: { children: ReactNode }) {
  return <div className="kpi-row">{children}</div>
}

interface KpiProps {
  label: string
  value: ReactNode
  icon?: string
  /** Petite ligne sous la valeur. */
  hint?: ReactNode
  tone?: Tone
  /** Jauge sous la valeur, de 0 à 1. */
  progress?: number
  /** Couleur propre (statuts du chantier). */
  color?: string
  active?: boolean
  onClick?(): void
}

export function Kpi({ label, value, icon, hint, tone = 'neutral', progress, color, active, onClick }: KpiProps) {
  const body = (
    <>
      <span className="kpi-top">
        {icon && (
          <span className="kpi-icon" aria-hidden>
            {icon}
          </span>
        )}
        <span className="kpi-label">{label}</span>
      </span>
      <strong className="kpi-value">{value}</strong>
      {progress !== undefined && <Meter value={progress} tone={tone} />}
      {hint && <span className="kpi-hint">{hint}</span>}
    </>
  )
  const className = `kpi tone-${tone}${active ? ' active' : ''}`
  const style = color ? { ['--kpi-color' as string]: color } : undefined
  return onClick ? (
    <button type="button" className={className + ' clickable'} style={style} aria-pressed={active} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={className} style={style}>
      {body}
    </div>
  )
}

export function PanelGrid({ children }: { children: ReactNode }) {
  return <div className="panel-grid">{children}</div>
}

export function Panel({
  title,
  action,
  children,
  wide,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div className={wide ? 'panel wide' : 'panel'}>
      <div className="panel-head">
        <h3>{title}</h3>
        {action}
      </div>
      {children}
    </div>
  )
}

export function Meter({ value, secondary, tone = 'accent', label }: { value: number; secondary?: number; tone?: Tone; label?: string }) {
  const pct = (v: number) => `${Math.round(Math.min(1, Math.max(0, v)) * 100)}%`
  return (
    <span
      className={`meter tone-${tone}`}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.min(1, Math.max(0, value)) * 100)}
      aria-label={label}
    >
      <span className="meter-fill" style={{ width: pct(value) }} />
      {secondary !== undefined && secondary > value && (
        <span className="meter-fill secondary" style={{ left: pct(value), width: pct(secondary - value) }} />
      )}
    </span>
  )
}

export interface BarItem {
  key: string
  label: string
  value: number
  /** Valeur affichée (montant formaté…). Par défaut le nombre. */
  display?: string
  hint?: string
}

/** Classement en barres horizontales, cliquable pour filtrer la liste en dessous. */
export function BarList({
  items,
  selected,
  onSelect,
  limit = 6,
  empty = 'Rien à afficher.',
}: {
  items: BarItem[]
  selected?: string
  onSelect?(key: string): void
  limit?: number
  empty?: string
}) {
  if (!items.length) return <p className="muted">{empty}</p>
  const shown = items.slice(0, limit)
  const rest = items.slice(limit)
  const list = rest.length
    ? [
        ...shown,
        {
          key: '__autres',
          label: `${rest.length} autre${rest.length > 1 ? 's' : ''}`,
          value: rest.reduce((s, i) => s + i.value, 0),
          display: undefined,
        } as BarItem,
      ]
    : shown
  const max = Math.max(1, ...list.map((i) => Math.abs(i.value)))
  return (
    <ul className="bar-list">
      {list.map((i) => {
        const clickable = onSelect && i.key !== '__autres'
        const content = (
          <>
            <span className="bar-label">
              <span className="bar-name">{i.label}</span>
              <span className="bar-value">{i.display ?? i.value.toLocaleString('fr-FR')}</span>
            </span>
            <span className="bar-track">
              <span className="bar-fill" style={{ width: `${Math.max(2, (Math.abs(i.value) / max) * 100)}%` }} />
            </span>
            {i.hint && <span className="bar-hint">{i.hint}</span>}
          </>
        )
        return (
          <li key={i.key} className={selected === i.key ? 'selected' : undefined}>
            {clickable ? (
              <button type="button" aria-pressed={selected === i.key} onClick={() => onSelect(i.key)}>
                {content}
              </button>
            ) : (
              <div>{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Histogramme vertical (par mois), avec la valeur au survol. */
export function ColumnChart({ items, label }: { items: BarItem[]; label: string }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  const peak = items.reduce<BarItem | undefined>((best, i) => (!best || i.value > best.value ? i : best), undefined)
  return (
    <div className="column-chart" role="img" aria-label={label}>
      <div className="columns">
        {items.map((i) => (
          <div key={i.key} className="column" title={`${i.label} : ${i.display ?? i.value}`}>
            <span className="column-tip">
              <b>{i.display ?? i.value}</b>
              {i.label}
            </span>
            <span className="column-bar" style={{ height: `${Math.max(i.value > 0 ? 3 : 0, (i.value / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="column-axis" aria-hidden>
        {items.map((i) => (
          <span key={i.key}>{i.hint ?? i.label}</span>
        ))}
      </div>
      {peak && peak.value > 0 && (
        <p className="muted column-note">
          Mois le plus élevé : {peak.label} ({peak.display ?? peak.value})
        </p>
      )}
    </div>
  )
}

/** Petite liste d'éléments (prochaines échéances, derniers ajouts). */
export function MiniList({ children, empty }: { children: ReactNode[]; empty: string }) {
  if (!children.length) return <p className="muted">{empty}</p>
  return <ul className="mini-list">{children}</ul>
}
