import { normalize } from '../text/normalize'
import type { CategoryId } from './model'

/**
 * Rangement automatique d'un document importé, sans IA : on cherche des mots caractéristiques
 * dans le nom du fichier (poids fort) et dans le texte du PDF (poids faible).
 *
 * Limites : une photo n'a pas de texte lisible (seul son nom compte), un PDF scanné non plus,
 * et un document qui parle de tout (ex. un contrat qui contient l'échéancier) peut être mal rangé.
 * La catégorie reste modifiable dans la fiche du document.
 */

interface Rule {
  category: CategoryId
  /** Mots ou expressions, en minuscules et sans accents. */
  keywords: string[]
}

const RULES: Rule[] = [
  {
    category: 'devis',
    keywords: [
      'devis',
      'facture',
      'proposition commerciale',
      'bon pour accord',
      'validite de l offre',
      'offre valable',
      'total ht',
      'total ttc',
      'montant ht',
      'montant ttc',
      'net a payer',
      'acompte',
    ],
  },
  {
    category: 'echeancier',
    keywords: [
      'appel de fonds',
      'appels de fonds',
      'echeancier',
      'calendrier des paiements',
      'calendrier de paiement',
      'achevement des fondations',
      'mise hors d eau',
      'mise hors d air',
      'achevement des cloisons',
      'reception des travaux',
      'du prix convenu',
      'planning',
    ],
  },
  {
    category: 'contrats',
    keywords: [
      'contrat',
      'ccmi',
      'contrat de construction',
      'permis de construire',
      'declaration prealable',
      'notaire',
      'acte de vente',
      'compromis',
      'assurance',
      'dommages ouvrage',
      'garantie de livraison',
      'garantie decennale',
      'offre de pret',
      'pret immobilier',
      'conditions generales',
      'notice descriptive',
    ],
  },
  {
    category: 'terrain',
    keywords: [
      'terrain',
      'cadastre',
      'cadastral',
      'parcelle',
      'bornage',
      'geometre',
      'etude de sol',
      'etude geotechnique',
      'viabilisation',
      'lotissement',
      'servitude',
      'plu',
    ],
  },
  {
    category: 'cuisine',
    keywords: [
      'cuisine',
      'cuisiniste',
      'plan de travail',
      'electromenager',
      'hotte',
      'evier',
      'meuble haut',
      'meubles hauts',
      'meuble bas',
      'ilot',
      'credence',
      'lave vaisselle',
      'plaque de cuisson',
    ],
  },
  {
    category: 'plans',
    keywords: [
      'plan',
      'plans',
      'plan de masse',
      'facade',
      'facades',
      'coupe',
      'rez de chaussee',
      'rdc',
      'etage',
      'combles',
      'vue en plan',
      'echelle',
      'implantation',
      'surface habitable',
      'surface de plancher',
      'toiture',
    ],
  },
  {
    category: 'inspiration',
    keywords: ['inspiration', 'inspi', 'deco', 'decoration', 'pinterest', 'instagram', 'houzz', 'moodboard', 'ambiance'],
  },
  {
    category: 'photos',
    keywords: ['chantier', 'visite', 'avancement', 'reserve', 'reserves'],
  },
]

const MODEL_3D = /\.(ifc|gltf|glb|obj|skp|3ds|fbx|dae|stl|3dm|rvt)$/

export interface Classification {
  category: CategoryId
  /** Mots repérés qui ont décidé du rangement. */
  reasons: string[]
}

function toWords(text: string): string {
  // « Plan_RDC-v2.pdf » → « plan rdc v2 pdf », pour chercher des mots entiers.
  return ` ${normalize(text).replace(/[^a-z0-9]+/g, ' ')} `
}

function countOccurrences(haystack: string, needle: string, max: number): number {
  let count = 0
  let pos = haystack.indexOf(needle)
  while (pos !== -1 && count < max) {
    count++
    pos = haystack.indexOf(needle, pos + needle.length)
  }
  return count
}

const NAME_WEIGHT = 10
const TEXT_MAX_HITS = 5

export function classifyDocument(name: string, mimeType: string, text?: string): Classification {
  if (MODEL_3D.test(name.toLowerCase())) return { category: 'plans3d', reasons: ['fichier 3D'] }

  const nameWords = toWords(name.replace(/\.[a-z0-9]+$/i, ''))
  const textWords = text ? toWords(text) : ''

  let best: { category: CategoryId; score: number; reasons: string[] } | undefined
  for (const rule of RULES) {
    let score = 0
    const reasons: string[] = []
    for (const k of rule.keywords) {
      const needle = ` ${k} `
      const inName = nameWords.includes(needle)
      // Un mot répété compte davantage, mais sans qu'un long document écrase tout.
      const inText = textWords ? countOccurrences(textWords, needle, TEXT_MAX_HITS) : 0
      if (inName || inText) {
        score += (inName ? NAME_WEIGHT : 0) + inText * Math.max(1, k.split(' ').length)
        reasons.push(k)
      }
    }
    if (score > 0 && (!best || score > best.score)) best = { category: rule.category, score, reasons }
  }

  if (best && best.score >= 2) return { category: best.category, reasons: best.reasons.slice(0, 4) }
  if (mimeType.startsWith('image/')) return { category: 'photos', reasons: ['photo'] }
  return { category: 'autres', reasons: [] }
}
