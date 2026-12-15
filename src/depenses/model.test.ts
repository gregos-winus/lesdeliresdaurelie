import { describe, expect, it } from 'vitest'
import {
  allCategories,
  byPayer,
  budgetUse,
  groupBy,
  importCsv,
  missingOccurrences,
  nextOccurrence,
  occurrencesUntil,
  parseDate,
  parseReceipt,
  payStatus,
  toCsv,
  totals,
  type Depense,
} from './model'

function d(partial: Partial<Depense>): Depense {
  return {
    id: crypto.randomUUID(),
    createdAt: '',
    updatedAt: '',
    kind: 'depense',
    title: 'x',
    date: '2027-01-15',
    amount: 10000,
    category: 'Autre',
    payments: [],
    receipts: [],
    ...partial,
  }
}

const pay = (amount: number, payer?: string) => ({ id: crypto.randomUUID(), date: '2027-01-15', amount, payer })

describe('totaux', () => {
  it('distingue dépensé, reste à payer et prévision, remboursements déduits', () => {
    const items = [
      d({ amount: 10000, payments: [pay(10000)] }),
      d({ amount: 50000, payments: [pay(20000)] }), // acompte
      d({ amount: 30000 }), // prévu
      d({ kind: 'remboursement', amount: 2500 }),
    ]
    expect(totals(items)).toEqual({ spent: 27500, remaining: 60000, forecast: 87500, refunds: 2500, count: 4 })
    expect(items.map(payStatus)).toEqual(['paye', 'acompte', 'a_payer', 'rembourse'])
  })

  it('regroupe par catégorie, du plus coûteux au moins coûteux', () => {
    const groups = groupBy(
      [d({ category: 'Cuisine', amount: 100 }), d({ category: 'Plomberie', amount: 500 }), d({ category: 'Cuisine', amount: 200 })],
      (x) => x.category,
    )
    expect(groups.map((g) => [g.key, g.totals.forecast])).toEqual([
      ['Plomberie', 500],
      ['Cuisine', 300],
    ])
  })

  it('compte ce que chacun a payé', () => {
    const items = [
      d({ payer: 'Aurélie', amount: 300, payments: [pay(100), pay(200, 'Grégoire')] }),
      d({ kind: 'remboursement', payer: 'Aurélie', amount: 50 }),
    ]
    expect(byPayer(items)).toEqual([
      { payer: 'Grégoire', amount: 200 },
      { payer: 'Aurélie', amount: 50 },
    ])
  })

  it('mesure le budget consommé', () => {
    expect(budgetUse(1500, 1000)).toEqual({ ratio: 1, over: true, left: -500 })
    expect(budgetUse(250, 1000)).toEqual({ ratio: 0.25, over: false, left: 750 })
    expect(budgetUse(250, undefined)).toBeUndefined()
  })

  it('ajoute les catégories personnalisées après celles par défaut', () => {
    const cats = allCategories([d({ category: 'Piscine' }), d({ category: 'Cuisine' })], ['Abri'])
    expect(cats.slice(-2)).toEqual(['Abri', 'Piscine'])
    expect(cats.filter((c) => c === 'Cuisine')).toHaveLength(1)
  })
})

describe('dépenses récurrentes', () => {
  it('calcule les dates suivantes, fin de mois comprise', () => {
    expect(occurrencesUntil('2027-01-31', { every: 'mois' }, '2027-04-30')).toEqual(['2027-02-28', '2027-03-31', '2027-04-30'])
    expect(occurrencesUntil('2027-01-01', { every: 'trimestre', until: '2027-08-01' }, '2028-01-01')).toEqual([
      '2027-04-01',
      '2027-07-01',
    ])
    expect(occurrencesUntil('2027-01-01', { every: 'semaine' }, '2027-01-15')).toEqual(['2027-01-08', '2027-01-15'])
  })

  it('crée les occurrences manquantes jusqu’à aujourd’hui', () => {
    const tpl = d({ date: '2027-01-10', recurrence: { every: 'mois' }, payments: [pay(10000)] })
    const already = d({ date: '2027-02-10', seriesId: tpl.id })
    const missing = missingOccurrences([tpl, already], '2027-04-05')
    expect(missing.map((m) => m.date)).toEqual(['2027-03-10'])
    expect(missing[0].seriesId).toBe(tpl.id)
    expect(missing[0].payments[0].amount).toBe(10000)
    expect(nextOccurrence(tpl, '2027-04-05')).toBe('2027-04-10')
  })
})

describe('lecture des reçus', () => {
  it('trouve le total et la date d’un ticket', () => {
    const text = `LEROY BRICO
12/03/2027 14:32
VIS INOX x100      12,90
PEINTURE BLANCHE   45,00
TOTAL HT           48,25
TVA 20%             9,65
TOTAL TTC          57,90
CB                 57,90`
    expect(parseReceipt(text)).toEqual({ amount: 5790, date: '2027-03-12' })
  })

  it('prend le plus grand montant faute de ligne « total »', () => {
    expect(parseReceipt('Facture 1 250,00\nRemise 50,00')).toEqual({ amount: 125000, date: undefined })
  })
})

describe('tableur', () => {
  it('lit les dates françaises et ISO', () => {
    expect(parseDate('03/02/2027')).toBe('2027-02-03')
    expect(parseDate('3-2-27')).toBe('2027-02-03')
    expect(parseDate('2027-02-03')).toBe('2027-02-03')
    expect(parseDate('demain')).toBeUndefined()
  })

  it('relit ce qu’il exporte', () => {
    const items = [
      d({ title: 'Évier; inox', amount: 25050, payments: [pay(10000)], payer: 'Aurélie', category: 'Cuisine', projectId: 'p1' }),
      d({ kind: 'remboursement', title: 'Retour magasin', amount: 1200, date: '2027-02-01' }),
    ]
    const csv = toCsv(items, (id) => (id === 'p1' ? 'Rez-de-chaussée' : undefined))
    const { rows, skipped } = importCsv(csv)
    expect(skipped).toBe(0)
    expect(rows).toEqual([
      {
        kind: 'depense',
        title: 'Évier; inox',
        date: '2027-01-15',
        amount: 25050,
        paid: 10000,
        category: 'Cuisine',
        project: 'Rez-de-chaussée',
        merchant: undefined,
        payer: 'Aurélie',
        notes: undefined,
      },
      expect.objectContaining({ kind: 'remboursement', amount: 1200, date: '2027-02-01' }),
    ])
  })

  it('accepte un tableur venu d’ailleurs, séparé par des virgules', () => {
    const { rows, skipped } = importCsv('Libellé,Date,Prix\n"Carrelage",2027-05-02,"1 200,50"\nLigne vide,,\n')
    expect(skipped).toBe(1)
    expect(rows[0]).toMatchObject({ title: 'Carrelage', date: '2027-05-02', amount: 120050, category: 'Autre' })
  })
})
