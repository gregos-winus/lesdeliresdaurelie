import { describe, expect, it } from 'vitest'
import { buildIndex, makeSnippet, normalize, search, type SearchEntry } from './searchIndex'

const entries: SearchEntry[] = [
  {
    key: 'document:1',
    type: 'document',
    refId: '1',
    title: 'Plan de masse.pdf',
    subtitle: 'Plans du promoteur',
    body: 'Implantation de la maison sur la parcelle. Surface plancher 112 m². Façade sud orientée jardin.',
  },
  {
    key: 'echeance:2',
    type: 'echeance',
    refId: '2',
    title: 'Fondations',
    subtitle: 'Travaux · Maçon Dupont',
    body: '',
  },
  {
    key: 'echeance:3',
    type: 'echeance',
    refId: '3',
    title: 'RDV choix carrelage et faïence',
    subtitle: 'Autres',
    body: 'Showroom Saint-Étienne',
  },
]

const index = buildIndex(entries)
const keys = (q: string) => search(index, q).map((h) => h.entry.key)

describe('recherche', () => {
  it('ignore les majuscules et les accents', () => {
    expect(normalize('Façade ÉTÉ Œuvre')).toBe('facade ete oeuvre')
    expect(keys('FONDATIONS')).toEqual(['echeance:2'])
    expect(keys('faience')).toEqual(['echeance:3'])
    expect(keys('saint etienne')).toEqual(['echeance:3'])
    expect(keys('facade')).toEqual(['document:1'])
  })

  it('tolère les fautes d’orthographe', () => {
    expect(keys('fondasions')).toEqual(['echeance:2'])
    expect(keys('carlage')).toEqual(['echeance:3'])
    expect(keys('implentation')).toEqual(['document:1'])
  })

  it('trouve un mot commencé', () => {
    expect(keys('fonda')).toEqual(['echeance:2'])
  })

  it('exige tous les mots, sinon au moins un', () => {
    expect(keys('plan masse')).toEqual(['document:1'])
    expect(keys('carrelage zzzzzz')).toEqual(['echeance:3'])
  })

  it('ignore les petits mots', () => {
    expect(keys('plan de masse')).toEqual(['document:1'])
  })

  it('montre un extrait du texte avec les mots trouvés', () => {
    const hit = search(index, 'facade')[0]
    const found = hit.snippet!.filter((s) => s.match).map((s) => s.text)
    expect(found).toEqual(['Façade'])
  })

  it('ne renvoie rien pour une recherche vide', () => {
    expect(search(index, '   ')).toEqual([])
  })
})

describe('makeSnippet', () => {
  it('coupe un long texte autour du mot trouvé', () => {
    const text = 'a'.repeat(200) + ' cuisine ' + 'b'.repeat(200)
    const s = makeSnippet(text, ['cuisine'], 10)!
    expect(s[0].text.startsWith('…')).toBe(true)
    expect(s.at(-1)!.text.endsWith('…')).toBe(true)
    expect(s.find((x) => x.match)!.text).toBe('cuisine')
  })
})
