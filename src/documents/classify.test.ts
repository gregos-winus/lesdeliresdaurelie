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

describe('reconnaissance des plans', () => {
  const plan =
    'PLAN DU REZ-DE-CHAUSSÉE — Séjour 32,5 m² Cuisine 12 m² Chambre 1 11,2 m² SdB 5 m² WC 1,5 m² Dgt Garage 18 m²'

  it('reconnaît un plan à son contenu même avec un nom quelconque', () => {
    const c = classifyDocument('Maison Dupont.pdf', 'application/pdf', plan)
    expect(c.category).toBe('plans')
    expect(c.reasons[0]).toMatch(/surfaces en m²/)
  })

  it('ne confond pas un devis qui cite des surfaces avec un plan', () => {
    expect(
      cat(
        'scan.pdf',
        'application/pdf',
        'DEVIS n°12 Carrelage séjour 45 m² chambre 12 m² cuisine 10 m² Total HT Total TTC Bon pour accord',
      ),
    ).toBe('devis')
  })

  it('reconnaît une photo de plan dessiné', () => {
    expect(classifyDocument('IMG_2041.jpg', 'image/jpeg', '', { drawing: true, landscape: true }).category).toBe(
      'plans',
    )
    // Une page blanche en portrait sans texte peut être n'importe quel document.
    expect(classifyDocument('IMG_2042.jpg', 'image/jpeg', '', { drawing: true, landscape: false }).category).toBe(
      'photos',
    )
    expect(classifyDocument('IMG_2043.jpg', 'image/jpeg', '', { drawing: false }).category).toBe('photos')
  })

  it('lit le texte d’une photo de plan', () => {
    expect(
      classifyDocument('IMG_2044.jpg', 'image/jpeg', 'Chambre 2 Séjour Cuisine SdB Dgt', { drawing: true }).category,
    ).toBe('plans')
  })
})
