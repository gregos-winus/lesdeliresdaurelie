import type { Entity } from '../storage/types'

export const KINDS = [
  { id: 'travaux', label: 'Travaux', icon: '🏗️' },
  { id: 'paiement', label: 'Paiements', icon: '💶' },
  { id: 'autre', label: 'Autres', icon: '📌' },
] as const

export type Kind = (typeof KINDS)[number]['id']
export type Status = 'prevu' | 'en_cours' | 'termine'

export interface Echeance extends Entity {
  kind: Kind
  title: string
  /** Date d'échéance ou de début, au format AAAA-MM-JJ. */
  date: string
  /** Date de fin pour les travaux, au format AAAA-MM-JJ. */
  endDate?: string
  /** Montant en centimes. */
  amount?: number
  status: Status
  /** Qui est concerné : entreprise, promoteur, banque… */
  who?: string
  notes?: string
}

export function kindInfo(kind: Kind) {
  return KINDS.find((k) => k.id === kind) ?? KINDS[2]
}

export function statusLabel(kind: Kind, status: Status): string {
  if (kind === 'paiement') return status === 'termine' ? 'Payé' : status === 'en_cours' ? 'En cours' : 'À payer'
  return status === 'termine' ? 'Terminé' : status === 'en_cours' ? 'En cours' : 'Prévu'
}

/** Convertit une saisie comme « 12 500,50 » ou « 12500.5 » en centimes. Renvoie undefined si vide ou invalide. */
export function parseEuros(input: string): number | undefined {
  const cleaned = input.replace(/[\s  €]/g, '').replace(',', '.')
  if (!cleaned) return undefined
  if (!/^-?\d+(\.\d{0,2})?$/.test(cleaned)) return undefined
  return Math.round(Number(cleaned) * 100)
}

const euroFormat = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

export function formatEuros(cents: number): string {
  return euroFormat.format(cents / 100)
}

/** Valeur à afficher dans le champ de saisie, ex. « 12500,50 ». */
export function centsToInput(cents: number | undefined): string {
  if (cents === undefined) return ''
  return (cents / 100).toFixed(2).replace(/\.00$/, '').replace('.', ',')
}

export function todayIso(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function isLate(e: Echeance, today: string): boolean {
  if (e.status === 'termine') return false
  return (e.kind === 'travaux' && e.endDate ? e.endDate : e.date) < today
}

export interface PaymentSummary {
  total: number
  paid: number
  remaining: number
  late: number
}

export function paymentSummary(items: Echeance[], today: string): PaymentSummary {
  const payments = items.filter((e) => e.kind === 'paiement' && e.amount !== undefined)
  const total = payments.reduce((s, e) => s + (e.amount ?? 0), 0)
  const paid = payments.filter((e) => e.status === 'termine').reduce((s, e) => s + (e.amount ?? 0), 0)
  const late = payments.filter((e) => isLate(e, today)).reduce((s, e) => s + (e.amount ?? 0), 0)
  return { total, paid, remaining: total - paid, late }
}

/** Regroupe les échéances par mois (« 2027-03 »), dans l'ordre chronologique. */
export function groupByMonth(items: Echeance[]): { month: string; items: Echeance[] }[] {
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
  const groups: { month: string; items: Echeance[] }[] = []
  for (const e of sorted) {
    const month = e.date.slice(0, 7)
    const last = groups.at(-1)
    if (last?.month === month) last.items.push(e)
    else groups.push({ month, items: [e] })
  }
  return groups
}

export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  const label = new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}
