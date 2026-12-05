import { describe, expect, it } from 'vitest'
import { classifyDocument } from './classify'

const cat = (name: string, mime = 'application/pdf', text?: string) => classifyDocument(name, mime, text).category

describe('rangement automatique', () => {
  it('range d’après le nom du fichier', () => {
    expect(cat('maison.ifc', '')).toBe('plans3d')
    expect(cat('Devis plomberie.pdf')).toBe('devis')
    expect(cat('Facture_2026-11.pdf')).toBe('devis')
    expect(cat('Implantation cuisine.pdf')).toBe('cuisine')
    expect(cat('plan de masse.pdf')).toBe('plans')
    expect(cat('Plan_RDC-v2.pdf')).toBe('plans')
    expect(cat('Echéancier appels de fonds.pdf')).toBe('echeancier')
    expect(cat('CCMI signé.pdf')).toBe('contrats')
    expect(cat('Bornage géomètre.pdf')).toBe('terrain')
    expect(cat('Screenshot_20261201_Instagram.jpg', 'image/jpeg')).toBe('inspiration')
  })

  it('range d’après le texte du PDF quand le nom ne dit rien', () => {
    expect(
      cat(
        'scan_0042.pdf',
        'application/pdf',
        'SARL Plomberie Martin — DEVIS n°1234. Fourniture et pose. Total HT 4 200,00 €. TVA 10 %. Total TTC 4 620,00 €. Bon pour accord.',
      ),
    ).toBe('devis')
    expect(
      cat(
        'doc.pdf',
        'application/pdf',
        'Appel de fonds n°3 — Achèvement des fondations : 15 % du prix convenu, soit 37 500 €.',
      ),
    ).toBe('echeancier')
    expect(
      cat('doc2.pdf', 'application/pdf', 'Projet cuisine. Meubles hauts, plan de travail quartz, hotte îlot, évier.'),
    ).toBe('cuisine')
  })

  it('donne la priorité au nom sur le texte', () => {
    expect(cat('Devis cuisine.pdf', 'application/pdf', 'cuisine cuisine cuisine hotte évier')).toBe('cuisine')
    expect(cat('Devis.pdf', 'application/pdf', 'plan plan plan')).toBe('devis')
  })

  it('ne se trompe pas sur des bouts de mots', () => {
    // « explanation » contient « plan » mais pas le mot « plan »
    expect(cat('notes.pdf', 'application/pdf', 'explanation complanter')).toBe('autres')
  })

  it('range les photos sans indice dans les photos de chantier', () => {
    expect(cat('IMG_1234.jpg', 'image/jpeg')).toBe('photos')
    expect(cat('document.pdf', 'application/pdf', '')).toBe('autres')
  })

  it('explique son choix', () => {
    expect(classifyDocument('Devis plomberie.pdf', 'application/pdf').reasons).toContain('devis')
  })
})
