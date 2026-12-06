import { describe, expect, it } from 'vitest'
import type { ProductRef } from '../documents/model'
import { SEARCH_SITES, merchantFromUrl, priceSummary, searchQuery, sortByPrice } from './references'

const ref = (merchant: string, price?: number): ProductRef => ({ id: merchant, merchant, price, addedAt: '' })

describe('références et prix', () => {
  it('reconnaît le marchand', () => {
    expect(merchantFromUrl('https://www.leroymerlin.fr/produits/suspension-rotin-123.html')).toBe('Leroy Merlin')
    expect(merchantFromUrl('https://www.ikea.com/fr/fr/p/lampe-123/')).toBe('IKEA')
    expect(merchantFromUrl('https://boutique.exemple-deco.fr/p/1')).toBe('Exemple-deco')
    expect(merchantFromUrl('pas un lien')).toBeUndefined()
  })

  it('cherche ce que dit la note, sinon le titre', () => {
    expect(searchQuery({ name: 'IMG_1.jpg', notes: '\nSuspension rotin diamètre 50 cm\nà voir' })).toBe(
      'Suspension rotin diamètre 50 cm',
    )
    expect(searchQuery({ name: 'Tête de lit cannage.png' })).toBe('Tête de lit cannage')
  })

  it('prépare les liens de recherche', () => {
    const google = SEARCH_SITES.find((s) => s.name === 'Google Shopping')!
    expect(google.url('suspension rotin')).toBe('https://www.google.fr/search?tbm=shop&q=suspension%20rotin')
  })

  it('compare les prix', () => {
    const refs = [ref('A', 12900), ref('B'), ref('C', 8990), ref('D', 15000)]
    expect(sortByPrice(refs).map((r) => r.merchant)).toEqual(['C', 'A', 'D', 'B'])
    expect(priceSummary(refs)).toMatchObject({ best: { merchant: 'C' }, worst: { merchant: 'D' }, spread: 6010 })
    expect(priceSummary([ref('A', 100)]).spread).toBeUndefined()
    expect(priceSummary([]).best).toBeUndefined()
  })
})
