import type { Entity } from '../storage/types'

/** Statuts d'une observation de chantier, dans l'ordre de traitement. */
export const OBS_STATUSES = [
  { id: 'ouvert', label: 'Ouvert', color: '#d32f2f' },
  { id: 'en_cours', label: 'En cours', color: '#ef6c00' },
  { id: 'termine', label: 'Terminé', color: '#2e7d32' },
  { id: 'ferme', label: 'Fermé', color: '#757575' },
] as const

export type ObsStatus = (typeof OBS_STATUSES)[number]['id']

/** Lots proposés par défaut (on peut en saisir d'autres). */
export const DEFAULT_LOTS = [
  'Terrassement et VRD',
  'Gros œuvre',
  'Charpente et couverture',
  'Menuiseries extérieures',
  'Plâtrerie et isolation',
  'Électricité',
  'Plomberie et sanitaires',
  'Chauffage et ventilation',
  'Menuiseries intérieures',
  'Carrelage et faïence',
  'Revêtements de sol',
  'Peinture',
  'Cuisine',
  'Extérieurs',
] as const

/** Repère d'une observation sur un plan. x et y vont de 0 à 1 (part de la largeur et de la hauteur de la page). */
export interface PlanPin {
  docId: string
  page: number
  x: number
  y: number
}

export interface ObsPhoto {
  fileId: string
  /** Date de prise de vue (ou d'ajout), au format ISO. */
  takenAt: string
}

export interface ObsComment {
  id: string
  text: string
  at: string
}

export interface HistoryEntry {
  at: string
  text: string
}

export interface Observation extends Entity {
  /** Numéro affiché (n° 001), attribué à la création. */
  number: number
  title: string
  description?: string
  status: ObsStatus
  lot?: string
  /** Intervenant chargé de l'action : entreprise, promoteur, artisan… */
  intervenant?: string
  /** Date limite, au format AAAA-MM-JJ. */
  dueDate?: string
  pin?: PlanPin
  photos: ObsPhoto[]
  comments: ObsComment[]
  history: HistoryEntry[]
}

export type ObservationFields = Pick<
  Observation,
  'title' | 'description' | 'status' | 'lot' | 'intervenant' | 'dueDate' | 'pin'
>

export function statusInfo(status: ObsStatus) {
  return OBS_STATUSES.find((s) => s.id === status) ?? OBS_STATUSES[0]
}

/** Une observation est « résolue » quand elle est terminée ou fermée. */
export function isResolved(o: Pick<Observation, 'status'>): boolean {
  return o.status === 'termine' || o.status === 'ferme'
}

export function isOverdue(o: Pick<Observation, 'status' | 'dueDate'>, today: string): boolean {
  return !isResolved(o) && !!o.dueDate && o.dueDate < today
}

export function formatNumber(n: number): string {
  return 'n° ' + String(n).padStart(3, '0')
}

export function nextNumber(items: Pick<Observation, 'number'>[]): number {
  return items.reduce((max, o) => Math.max(max, o.number), 0) + 1
}

const FIELD_LABELS: Record<Exclude<keyof ObservationFields, 'pin'>, string> = {
  title: 'Titre',
  description: 'Description',
  status: 'Statut',
  lot: 'Lot',
  intervenant: 'Intervenant',
  dueDate: 'Échéance',
}

function show(field: keyof ObservationFields, value: unknown): string {
  if (value === undefined || value === '') return '—'
  if (field === 'status') return statusInfo(value as ObsStatus).label
  if (field === 'dueDate') return formatShortDate(value as string)
  return String(value)
}

/** Lignes d'historique décrivant ce qui change entre deux versions d'une observation. */
export function describeChanges(before: Partial<ObservationFields>, after: Partial<ObservationFields>): string[] {
  const lines: string[] = []
  for (const field of Object.keys(FIELD_LABELS) as (keyof typeof FIELD_LABELS)[]) {
    if (!(field in after)) continue
    const a = before[field] ?? undefined
    const b = after[field] ?? undefined
    if ((a ?? '') === (b ?? '')) continue
    lines.push(
      field === 'description'
        ? 'Description modifiée'
        : `${FIELD_LABELS[field]} : ${show(field, a)} → ${show(field, b)}`,
    )
  }
  if ('pin' in after) {
    const p = before.pin
    const q = after.pin
    if (!p && q) lines.push('Repère placé sur un plan')
    else if (p && !q) lines.push('Repère retiré du plan')
    else if (p && q && (p.docId !== q.docId || p.page !== q.page || p.x !== q.x || p.y !== q.y))
      lines.push('Repère déplacé')
  }
  return lines
}

export interface StatusCount {
  status: ObsStatus
  label: string
  color: string
  count: number
}

export function countByStatus(items: Pick<Observation, 'status'>[]): StatusCount[] {
  return OBS_STATUSES.map((s) => ({
    status: s.id,
    label: s.label,
    color: s.color,
    count: items.filter((o) => o.status === s.id).length,
  }))
}

export const NO_LOT = 'Sans lot'

export interface LotStats {
  lot: string
  total: number
  open: number
  resolved: number
  /** Part résolue, de 0 à 1. */
  rate: number
}

/** Statistiques de résolution par lot, les lots les plus chargés en premier. */
export function statsByLot(items: Pick<Observation, 'status' | 'lot'>[]): LotStats[] {
  const map = new Map<string, LotStats>()
  for (const o of items) {
    const lot = o.lot?.trim() || NO_LOT
    const s = map.get(lot) ?? { lot, total: 0, open: 0, resolved: 0, rate: 0 }
    s.total++
    if (isResolved(o)) s.resolved++
    else s.open++
    map.set(lot, s)
  }
  return [...map.values()]
    .map((s) => ({ ...s, rate: s.total ? s.resolved / s.total : 0 }))
    .sort((a, b) => b.open - a.open || b.total - a.total || a.lot.localeCompare(b.lot, 'fr'))
}

export interface ObsFilter {
  status?: ObsStatus | 'actives'
  lot?: string
  intervenant?: string
  docId?: string
}

export function applyFilter<T extends Pick<Observation, 'status' | 'lot' | 'intervenant' | 'pin'>>(
  items: T[],
  f: ObsFilter,
): T[] {
  return items.filter(
    (o) =>
      (!f.status || (f.status === 'actives' ? !isResolved(o) : o.status === f.status)) &&
      (!f.lot || (o.lot?.trim() || NO_LOT) === f.lot) &&
      (!f.intervenant || o.intervenant === f.intervenant) &&
      (!f.docId || o.pin?.docId === f.docId),
  )
}

/** Valeurs distinctes déjà saisies (lots, intervenants), pour les proposer à la saisie. */
export function distinctValues(values: (string | undefined)[], defaults: readonly string[] = []): string[] {
  const set = new Set<string>(defaults)
  for (const v of values) if (v?.trim()) set.add(v.trim())
  return [...set].sort((a, b) => a.localeCompare(b, 'fr'))
}

export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
}

function csvCell(value: string | number | undefined): string {
  const s = value === undefined ? '' : String(value)
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/**
 * Export tableur. Séparateur « ; » et BOM UTF-8 pour qu'Excel en français l'ouvre directement
 * avec les accents.
 */
export function toCsv(items: Observation[], planName: (docId: string) => string | undefined): string {
  const header = [
    'N°',
    'Titre',
    'Statut',
    'Lot',
    'Intervenant',
    'Échéance',
    'Plan',
    'Page',
    'Description',
    'Photos',
    'Commentaires',
    'Créée le',
    'Modifiée le',
  ]
  const rows = items.map((o) => [
    o.number,
    o.title,
    statusInfo(o.status).label,
    o.lot,
    o.intervenant,
    o.dueDate,
    o.pin ? planName(o.pin.docId) : undefined,
    o.pin?.page,
    o.description,
    o.photos.length || undefined,
    o.comments.map((c) => `${formatDateTime(c.at)} : ${c.text}`).join('\n') || undefined,
    formatDateTime(o.createdAt),
    formatDateTime(o.updatedAt),
  ])
  return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n'
}
