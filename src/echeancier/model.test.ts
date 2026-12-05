import { describe, expect, it } from 'vitest'
import {
  centsToInput,
  groupByMonth,
  isLate,
  parseEuros,
  paymentSummary,
  statusLabel,
  type Echeance,
} from './model'

function e(partial: Partial<Echeance>): Echeance {
  return {
    id: crypto.randomUUID(),
    createdAt: '',
    updatedAt: '',
    kind: 'paiement',
    title: 'x',
    date: '2027-01-01',
    status: 'prevu',
    ...partial,
  }
}

describe('montants', () => {
  it('lit les montants saisis à la française', () => {
    expect(parseEuros('12 500,50')).toBe(1250050)
    expect(parseEuros('12500.5')).toBe(1250050)
    expect(parseEuros('3 000 €')).toBe(300000)
    expect(parseEuros('')).toBeUndefined()
    expect(parseEuros('abc')).toBeUndefined()
    expect(parseEuros('1,234')).toBeUndefined()
  })

  it('réaffiche un montant dans le champ', () => {
    expect(centsToInput(1250050)).toBe('12500,50')
    expect(centsToInput(300000)).toBe('3000')
    expect(centsToInput(undefined)).toBe('')
  })
})

describe('échéances', () => {
  it('repère les retards', () => {
    expect(isLate(e({ date: '2027-01-01' }), '2027-01-02')).toBe(true)
    expect(isLate(e({ date: '2027-01-01', status: 'termine' }), '2027-01-02')).toBe(false)
    expect(isLate(e({ date: '2027-01-03' }), '2027-01-02')).toBe(false)
    // pour des travaux, c'est la date de fin qui compte
    expect(isLate(e({ kind: 'travaux', date: '2027-01-01', endDate: '2027-02-01' }), '2027-01-15')).toBe(false)
  })

  it('calcule le total payé et le reste à payer', () => {
    const items = [
      e({ amount: 10000, status: 'termine' }),
      e({ amount: 5000, date: '2027-01-01' }),
      e({ amount: 2000, date: '2027-06-01' }),
      e({ kind: 'travaux', amount: 99999 }),
    ]
    expect(paymentSummary(items, '2027-02-01')).toEqual({ total: 17000, paid: 10000, remaining: 7000, late: 5000 })
  })

  it('regroupe par mois dans l’ordre', () => {
    const groups = groupByMonth([e({ date: '2027-03-10' }), e({ date: '2027-01-05' }), e({ date: '2027-03-01' })])
    expect(groups.map((g) => [g.month, g.items.map((i) => i.date)])).toEqual([
      ['2027-01', ['2027-01-05']],
      ['2027-03', ['2027-03-01', '2027-03-10']],
    ])
  })

  it('adapte le libellé du statut', () => {
    expect(statusLabel('paiement', 'termine')).toBe('Payé')
    expect(statusLabel('travaux', 'termine')).toBe('Terminé')
    expect(statusLabel('paiement', 'prevu')).toBe('À payer')
  })
})
