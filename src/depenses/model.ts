import type { Entity } from '../storage/types'
import { formatEuros, parseEuros } from '../echeancier/model'
import { normalize } from '../text/normalize'

export { formatEuros, parseEuros }

/** Catégories proposées par défaut pour un projet de maison. On peut en créer d'autres librement. */
export const DEFAULT_CATEGORIES = [
  { id: 'Gros œuvre', icon: '🧱' },
  { id: 'Matériaux', icon: '🪵' },
  { id: "Main d'œuvre", icon: '👷' },
  { id: 'Plomberie', icon: '🚰' },
  { id: 'Électricité', icon: '💡' },
  { id: 'Menuiseries', icon: '🚪' },
  { id: 'Sols et murs', icon: '🎨' },
  { id: 'Cuisine', icon: '🍳' },
  { id: 'Salle de bain', icon: '🛁' },
  { id: 'Mobilier et déco', icon: '🛋️' },
  { id: 'Électroménager', icon: '🔌' },
  { id: 'Jardin et extérieur', icon: '🌳' },
  { id: 'Outillage', icon: '🛠️' },
  { id: 'Frais et taxes', icon: '🧾' },
  { id: 'Autre', icon: '📌' },
] as const

export function categoryIcon(category: string): string {
  return DEFAULT_CATEGORIES.find((c) => c.id === category)?.icon ?? '🏷️'
}

/** Catégories par défaut, puis celles créées par l'utilisateur (dans l'ordre alphabétique). */
export function allCategories(items: Pick<Depense, 'category'>[], extra: string[] = []): string[] {
  const defaults: string[] = DEFAULT_CATEGORIES.map((c) => c.id)
  const custom = [...new Set([...items.map((d) => d.category), ...extra])]
    .filter((c) => c && !defaults.includes(c))
    .sort((a, b) => a.localeCompare(b, 'fr'))
  return [...defaults, ...custom]
}

export type DepenseKind = 'depense' | 'remboursement'

export const RECURRENCES = [
  { id: 'semaine', label: 'Chaque semaine' },
  { id: 'mois', label: 'Chaque mois' },
  { id: 'trimestre', label: 'Chaque trimestre' },
  { id: 'an', label: 'Chaque année' },
] as const

export type RecurrenceEvery = (typeof RECURRENCES)[number]['id']

export interface Recurrence {
  every: RecurrenceEvery
  /** Dernière date possible, au format AAAA-MM-JJ. */
  until?: string
}

export interface Payment {
  id: string
  /** AAAA-MM-JJ */
  date: string
  /** Centimes, en euros. */
  amount: number
  payer?: string
}

export interface Receipt {
  fileId: string
  name: string
}

export interface Depense extends Entity {
  kind: DepenseKind
  title: string
  /** Date de l'achat (ou date prévue), AAAA-MM-JJ. */
  date: string
  /** Montant total en centimes d'euros (toujours positif, même pour un remboursement). */
  amount: number
  category: string
  projectId?: string
  /** Magasin, artisan… */
  merchant?: string
  /** Personne qui a payé (ou reçu le remboursement). */
  payer?: string
  /** Versements effectués. Une dépense prévue n'en a aucun, un acompte en a un partiel. */
  payments: Payment[]
  /** Achat en devise étrangère : montant d'origine et taux de change appliqué (1 devise = rate €). */
  foreign?: { currency: string; amount: number; rate: number }
  /** Dépense qui se répète (abonnement, loyer, crédit…). */
  recurrence?: Recurrence
  /** Pour une occurrence créée automatiquement : identifiant de la dépense récurrente d'origine. */
  seriesId?: string
  /** Sur une dépense récurrente : dates d'occurrences supprimées, à ne pas recréer. */
  skippedDates?: string[]
  receipts: Receipt[]
  notes?: string
}

/** Étape ou poste du projet (cuisine, salle de bain…), avec un budget facultatif. */
export interface Projet extends Entity {
  name: string
  /** Centimes. */
  budget?: number
  archived?: boolean
}

/** Budget global (category absent) ou d'une catégorie. */
export interface Budget extends Entity {
  category?: string
  /** Centimes. */
  amount: number
}

export type NewPayment = Omit<Payment, 'id'>

export function newPayment(p: NewPayment): Payment {
  return { id: crypto.randomUUID(), ...p }
}

// ---------- Calculs ----------

export function paidAmount(d: Depense): number {
  if (d.kind === 'remboursement') return d.amount
  return d.payments.reduce((s, p) => s + p.amount, 0)
}

export function remainingAmount(d: Depense): number {
  if (d.kind === 'remboursement') return 0
  return Math.max(0, d.amount - paidAmount(d))
}

export type PayStatus = 'paye' | 'acompte' | 'a_payer' | 'rembourse'

export function payStatus(d: Depense): PayStatus {
  if (d.kind === 'remboursement') return 'rembourse'
  const paid = paidAmount(d)
  if (paid >= d.amount) return 'paye'
  return paid > 0 ? 'acompte' : 'a_payer'
}

export function payStatusLabel(d: Depense): string {
  switch (payStatus(d)) {
    case 'paye':
      return 'Payé'
    case 'rembourse':
      return 'Remboursement'
    case 'acompte':
      return `Acompte ${formatEuros(paidAmount(d))}, reste ${formatEuros(remainingAmount(d))}`
    case 'a_payer':
      return 'À payer'
  }
}

export interface Totals {
  /** Payé, remboursements déduits. */
  spent: number
  /** Restes à payer des achats prévus et des acomptes. */
  remaining: number
  /** Dépensé + reste à payer. */
  forecast: number
  refunds: number
  count: number
}

export function totals(items: Depense[]): Totals {
  let paid = 0
  let refunds = 0
  let remaining = 0
  for (const d of items) {
    if (d.kind === 'remboursement') refunds += d.amount
    else {
      paid += paidAmount(d)
      remaining += remainingAmount(d)
    }
  }
  const spent = paid - refunds
  return { spent, remaining, forecast: spent + remaining, refunds, count: items.length }
}

export interface Group {
  key: string
  label: string
  totals: Totals
  items: Depense[]
}

/** Regroupe les dépenses selon une clé, du groupe le plus coûteux au moins coûteux. */
export function groupBy(items: Depense[], keyOf: (d: Depense) => string, labelOf: (key: string) => string = (k) => k): Group[] {
  const map = new Map<string, Depense[]>()
  for (const d of items) {
    const k = keyOf(d)
    map.set(k, [...(map.get(k) ?? []), d])
  }
  return [...map.entries()]
    .map(([key, list]) => ({ key, label: labelOf(key), totals: totals(list), items: sortByDate(list) }))
    .sort((a, b) => b.totals.forecast - a.totals.forecast || a.label.localeCompare(b.label, 'fr'))
}

/** Plus récentes d'abord. */
export function sortByDate(items: Depense[]): Depense[] {
  return [...items].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

/** Regroupe par mois (« 2027-03 »), du plus récent au plus ancien. */
export function groupByMonth(items: Depense[]): Group[] {
  return groupBy(items, (d) => d.date.slice(0, 7)).sort((a, b) => b.key.localeCompare(a.key))
}

/** Qui a payé : les versements comptent pour leur payeur, sinon le payeur de la dépense. */
export function byPayer(items: Depense[]): { payer: string; amount: number }[] {
  const map = new Map<string, number>()
  const add = (who: string | undefined, amount: number) => {
    const k = who?.trim() || 'Non précisé'
    map.set(k, (map.get(k) ?? 0) + amount)
  }
  for (const d of items) {
    if (d.kind === 'remboursement') add(d.payer, -d.amount)
    else for (const p of d.payments) add(p.payer ?? d.payer, p.amount)
  }
  return [...map.entries()].map(([payer, amount]) => ({ payer, amount })).sort((a, b) => b.amount - a.amount)
}

/** Part du budget consommée (prévision comprise), plafonnée à 1 pour l'affichage. */
export function budgetUse(forecast: number, budget: number | undefined): { ratio: number; over: boolean; left: number } | undefined {
  if (!budget) return undefined
  return { ratio: Math.min(1, Math.max(0, forecast / budget)), over: forecast > budget, left: budget - forecast }
}

// ---------- Dépenses récurrentes ----------

function addPeriod(iso: string, every: RecurrenceEvery, n: number, day: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (every === 'semaine') {
    const date = new Date(Date.UTC(y, m - 1, d + 7 * n))
    return date.toISOString().slice(0, 10)
  }
  const months = every === 'mois' ? n : every === 'trimestre' ? 3 * n : 12 * n
  const total = m - 1 + months
  const year = y + Math.floor(total / 12)
  const month = total % 12
  // Le 31 devient le dernier jour des mois plus courts.
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(Math.min(day, lastDay)).padStart(2, '0')}`
}

/** Dates des occurrences suivantes d'une dépense récurrente, jusqu'à `until` compris. */
export function occurrencesUntil(start: string, recurrence: Recurrence, until: string): string[] {
  const end = recurrence.until && recurrence.until < until ? recurrence.until : until
  const day = Number(start.slice(8, 10))
  const dates: string[] = []
  for (let n = 1; n < 1000; n++) {
    const next = addPeriod(start, recurrence.every, n, day)
    if (next > end) break
    dates.push(next)
  }
  return dates
}

export function nextOccurrence(d: Depense, after: string): string | undefined {
  if (!d.recurrence) return undefined
  const day = Number(d.date.slice(8, 10))
  for (let n = 1; n < 1000; n++) {
    const next = addPeriod(d.date, d.recurrence.every, n, day)
    if (d.recurrence.until && next > d.recurrence.until) return undefined
    if (next > after) return next
  }
  return undefined
}

/**
 * Occurrences à créer pour les dépenses récurrentes, jusqu'à aujourd'hui.
 * Chaque occurrence reprend la dépense d'origine ; elle est payée si l'origine l'était.
 */
export function missingOccurrences(items: Depense[], today: string): Omit<Depense, 'id' | 'createdAt' | 'updatedAt'>[] {
  const result: Omit<Depense, 'id' | 'createdAt' | 'updatedAt'>[] = []
  for (const tpl of items) {
    if (!tpl.recurrence || tpl.seriesId) continue
    const existing = new Set([...items.filter((d) => d.seriesId === tpl.id).map((d) => d.date), ...(tpl.skippedDates ?? [])])
    const wasPaid = payStatus(tpl) === 'paye'
    for (const date of occurrencesUntil(tpl.date, tpl.recurrence, today)) {
      if (existing.has(date)) continue
      result.push({
        kind: tpl.kind,
        title: tpl.title,
        date,
        amount: tpl.amount,
        category: tpl.category,
        projectId: tpl.projectId,
        merchant: tpl.merchant,
        payer: tpl.payer,
        payments: wasPaid && tpl.kind === 'depense' ? [newPayment({ date, amount: tpl.amount, payer: tpl.payer })] : [],
        foreign: tpl.foreign,
        seriesId: tpl.id,
        receipts: [],
        notes: tpl.notes,
      })
    }
  }
  return result
}

// ---------- Lecture des reçus ----------

const AMOUNT_RE = /(\d{1,3}(?:[ .  ]\d{3})*|\d+)[,.](\d{2})(?!\d)/g
const TOTAL_WORDS = /(total|ttc|net\s*a\s*payer|a\s*payer|montant|carte|cb|paiement|somme)/

/** Trouve le montant total et la date dans le texte lu sur la photo d'un ticket ou d'une facture. */
export function parseReceipt(text: string): { amount?: number; date?: string } {
  const lines = text.split(/\r?\n/)
  const amountsIn = (line: string) =>
    [...line.matchAll(AMOUNT_RE)].map((m) => Number(m[1].replace(/[ .  ]/g, '')) * 100 + Number(m[2]))

  let amount: number | undefined
  // Les lignes « TOTAL », « TTC », « Net à payer »… en priorité ; le plus grand montant parmi elles.
  const totalLines = lines.filter((l) => TOTAL_WORDS.test(normalize(l)) && !/\bht\b|tva/.test(normalize(l)))
  const fromTotals = totalLines.flatMap(amountsIn)
  if (fromTotals.length) amount = Math.max(...fromTotals)
  else {
    const all = lines.flatMap(amountsIn)
    if (all.length) amount = Math.max(...all)
  }

  let date: string | undefined
  const dm = text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/)
  if (dm) {
    const d = Number(dm[1])
    const m = Number(dm[2])
    let y = Number(dm[3])
    if (y < 100) y += 2000
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  } else {
    const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/)
    if (iso) date = iso[0]
  }
  return { amount, date }
}

// ---------- Export et import tableur ----------

function csvCell(value: string | number | undefined): string {
  if (value === undefined || value === '') return ''
  const s = String(value)
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function centsCell(cents: number | undefined): string | undefined {
  return cents === undefined ? undefined : (cents / 100).toFixed(2).replace('.', ',')
}

export const CSV_HEADER = [
  'Date',
  'Intitulé',
  'Type',
  'Catégorie',
  'Lot',
  'Fournisseur',
  'Payé par',
  'Montant',
  'Payé',
  'Reste à payer',
  'Devise',
  'Montant en devise',
  'Taux',
  'Récurrence',
  'Reçus',
  'Notes',
]

/** Tableur (séparateur « ; », compatible Excel en français). Les remboursements ont un montant négatif. */
export function toCsv(items: Depense[], projectName: (id: string) => string | undefined): string {
  const rows = [...items]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => {
      const sign = d.kind === 'remboursement' ? -1 : 1
      return [
        d.date.split('-').reverse().join('/'),
        d.title,
        d.kind === 'remboursement' ? 'Remboursement' : 'Dépense',
        d.category,
        d.projectId ? projectName(d.projectId) : undefined,
        d.merchant,
        d.payer,
        centsCell(sign * d.amount),
        centsCell(sign * paidAmount(d)),
        centsCell(remainingAmount(d)),
        d.foreign?.currency,
        d.foreign ? centsCell(d.foreign.amount) : undefined,
        d.foreign ? String(d.foreign.rate).replace('.', ',') : undefined,
        d.recurrence ? RECURRENCES.find((r) => r.id === d.recurrence!.every)?.label : undefined,
        d.receipts.length || undefined,
        d.notes,
      ]
    })
  return '﻿' + [CSV_HEADER, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n'
}

/** Découpe un texte CSV (séparateur « ; », « , » ou tabulation, guillemets gérés). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const firstLine = src.split(/\r?\n/, 1)[0] ?? ''
  const counts = [';', ',', '\t'].map((s) => [s, firstLine.split(s).length] as const)
  const sep = counts.sort((a, b) => b[1] - a[1])[0][0]
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === sep) {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

/** Lit une date « 31/12/2026 », « 31-12-26 » ou « 2026-12-31 ». */
export function parseDate(input: string): string | undefined {
  const s = input.trim()
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/)
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  }
  return undefined
}

export interface ImportedRow {
  kind: DepenseKind
  title: string
  date: string
  amount: number
  /** Montant payé ; absent si la colonne n'existe pas (tout est considéré payé). */
  paid?: number
  category: string
  project?: string
  merchant?: string
  payer?: string
  notes?: string
}

const COLUMNS: Record<keyof Omit<ImportedRow, 'kind'>, string[]> = {
  date: ['date'],
  title: ['intitule', 'libelle', 'description', 'titre', 'nom', 'objet'],
  amount: ['montant', 'prix', 'total', 'somme', 'cout'],
  paid: ['paye'],
  category: ['categorie', 'poste'],
  project: ['lot', 'projet', 'etape', 'piece'],
  merchant: ['fournisseur', 'magasin', 'artisan', 'entreprise', 'commercant'],
  payer: ['paye par', 'payeur', 'qui'],
  notes: ['notes', 'note', 'commentaire', 'commentaires', 'remarque'],
}

/** Transforme un tableur en dépenses. Les lignes sans date ni montant lisibles sont ignorées et comptées. */
export function importCsv(text: string): { rows: ImportedRow[]; skipped: number } {
  const [header, ...lines] = parseCsv(text)
  if (!header) return { rows: [], skipped: 0 }
  const names = header.map((h) => normalize(h).replace(/[^a-z ]/g, '').trim())
  const col = (key: keyof typeof COLUMNS) => {
    // Correspondance exacte d'abord (« payé » ≠ « payé par »), puis début du nom.
    const exact = names.findIndex((n) => COLUMNS[key].includes(n))
    if (exact >= 0) return exact
    if (key === 'paid') return -1
    return names.findIndex((n) => COLUMNS[key].some((c) => n.startsWith(c)) && !(key === 'amount' && n.includes('devise')))
  }
  const idx = Object.fromEntries(Object.keys(COLUMNS).map((k) => [k, col(k as keyof typeof COLUMNS)])) as Record<
    keyof typeof COLUMNS,
    number
  >
  const typeIdx = names.indexOf('type')
  const get = (row: string[], i: number) => (i >= 0 ? row[i]?.trim() || undefined : undefined)

  const rows: ImportedRow[] = []
  let skipped = 0
  for (const line of lines) {
    const date = parseDate(get(line, idx.date) ?? '')
    const raw = parseEuros(get(line, idx.amount) ?? '')
    if (!date || raw === undefined) {
      skipped++
      continue
    }
    const refund = raw < 0 || /rembours/i.test(get(line, typeIdx) ?? '')
    const paidRaw = parseEuros(get(line, idx.paid) ?? '')
    rows.push({
      kind: refund ? 'remboursement' : 'depense',
      title: get(line, idx.title) ?? get(line, idx.merchant) ?? 'Dépense importée',
      date,
      amount: Math.abs(raw),
      paid: paidRaw === undefined ? undefined : Math.abs(paidRaw),
      category: get(line, idx.category) ?? 'Autre',
      project: get(line, idx.project),
      merchant: get(line, idx.merchant),
      payer: get(line, idx.payer),
      notes: get(line, idx.notes),
    })
  }
  return { rows, skipped }
}
