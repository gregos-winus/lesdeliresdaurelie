import { describe, expect, it } from 'vitest'
import {
  applyFilter,
  countByStatus,
  describeChanges,
  distinctValues,
  isOverdue,
  nextNumber,
  statsByLot,
  toCsv,
  type Observation,
} from './model'

function obs(partial: Partial<Observation>): Observation {
  return {
    id: crypto.randomUUID(),
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    number: 1,
    title: 'Fissure',
    status: 'ouvert',
    photos: [],
    comments: [],
    history: [],
    ...partial,
  }
}

describe('observations de chantier', () => {
  it('numérote à la suite du plus grand numéro', () => {
    expect(nextNumber([])).toBe(1)
    expect(nextNumber([{ number: 3 }, { number: 7 }])).toBe(8)
  })

  it("décrit les changements pour l'historique", () => {
    const lines = describeChanges(
      { title: 'Fissure', status: 'ouvert', lot: undefined },
      { title: 'Fissure', status: 'termine', lot: 'Gros œuvre', pin: { docId: 'p', page: 1, x: 0.5, y: 0.5 } },
    )
    expect(lines).toEqual(['Statut : Ouvert → Terminé', 'Lot : — → Gros œuvre', 'Repère placé sur un plan'])
    expect(describeChanges({ title: 'A', description: '' }, { title: 'A', description: undefined })).toEqual([])
  })

  it('compte par statut et par lot', () => {
    const items = [
      obs({ status: 'ouvert', lot: 'Électricité' }),
      obs({ status: 'termine', lot: 'Électricité' }),
      obs({ status: 'ferme', lot: 'Peinture' }),
      obs({ status: 'en_cours' }),
    ]
    expect(countByStatus(items).map((c) => c.count)).toEqual([1, 1, 1, 1])
    const lots = statsByLot(items)
    expect(lots[0]).toMatchObject({ lot: 'Électricité', open: 1, resolved: 1, rate: 0.5 })
    expect(lots.find((l) => l.lot === 'Sans lot')).toMatchObject({ open: 1 })
    expect(lots.find((l) => l.lot === 'Peinture')).toMatchObject({ rate: 1 })
  })

  it('filtre les observations', () => {
    const a = obs({ status: 'ouvert', lot: 'Peinture', intervenant: 'Dupont', pin: { docId: 'p1', page: 1, x: 0, y: 0 } })
    const b = obs({ status: 'ferme', lot: 'Peinture' })
    const c = obs({ status: 'en_cours' })
    expect(applyFilter([a, b, c], { status: 'actives' })).toEqual([a, c])
    expect(applyFilter([a, b, c], { lot: 'Sans lot' })).toEqual([c])
    expect(applyFilter([a, b, c], { intervenant: 'Dupont' })).toEqual([a])
    expect(applyFilter([a, b, c], { docId: 'p1' })).toEqual([a])
  })

  it('repère les observations en retard', () => {
    expect(isOverdue({ status: 'ouvert', dueDate: '2026-12-01' }, '2026-12-15')).toBe(true)
    expect(isOverdue({ status: 'termine', dueDate: '2026-12-01' }, '2026-12-15')).toBe(false)
    expect(isOverdue({ status: 'ouvert' }, '2026-12-15')).toBe(false)
  })

  it('propose les valeurs déjà saisies', () => {
    expect(distinctValues(['Dupont', ' Dupont ', undefined, 'Albert'], ['Zoé'])).toEqual(['Albert', 'Dupont', 'Zoé'])
  })

  it('exporte un CSV lisible par Excel', () => {
    const csv = toCsv([obs({ number: 2, title: 'Prise "salon"; manquante', lot: 'Électricité' })], () => 'RDC.pdf')
    expect(csv.startsWith('﻿N°;Titre;Statut')).toBe(true)
    expect(csv).toContain('2;"Prise ""salon""; manquante";Ouvert;Électricité')
  })
})
