import type { DocumentItem, ProductRef } from '../documents/model'

/** Sites où chercher une référence ; le texte de la note est ajouté à la recherche. */
export const SEARCH_SITES: { name: string; url: (q: string) => string }[] = [
  { name: 'Google Shopping', url: (q) => `https://www.google.fr/search?tbm=shop&q=${encodeURIComponent(q)}` },
  { name: 'Idealo', url: (q) => `https://www.idealo.fr/prechcat.html?q=${encodeURIComponent(q)}` },
  { name: 'Leroy Merlin', url: (q) => `https://www.leroymerlin.fr/recherche=${encodeURIComponent(q)}` },
  { name: 'Castorama', url: (q) => `https://www.castorama.fr/search?term=${encodeURIComponent(q)}` },
  { name: 'IKEA', url: (q) => `https://www.ikea.com/fr/fr/search/?q=${encodeURIComponent(q)}` },
  { name: 'Maisons du Monde', url: (q) => `https://www.maisonsdumonde.com/FR/fr/search?q=${encodeURIComponent(q)}` },
  { name: 'ManoMano', url: (q) => `https://www.manomano.fr/recherche/${encodeURIComponent(q)}` },
  { name: 'Amazon', url: (q) => `https://www.amazon.fr/s?k=${encodeURIComponent(q)}` },
]

const MERCHANTS: Record<string, string> = {
  'leroymerlin.fr': 'Leroy Merlin',
  'castorama.fr': 'Castorama',
  'ikea.com': 'IKEA',
  'maisonsdumonde.com': 'Maisons du Monde',
  'manomano.fr': 'ManoMano',
  'amazon.fr': 'Amazon',
  'amazon.com': 'Amazon',
  'but.fr': 'BUT',
  'conforama.fr': 'Conforama',
  'laredoute.fr': 'La Redoute',
  'ampm.fr': 'AM.PM',
  'westwing.fr': 'Westwing',
  'zarahome.com': 'Zara Home',
  'hm.com': 'H&M Home',
  'boulanger.com': 'Boulanger',
  'darty.com': 'Darty',
  'cdiscount.com': 'Cdiscount',
  'fnac.com': 'Fnac',
  'bricodepot.fr': 'Brico Dépôt',
  'bricomarche.com': 'Bricomarché',
  'mr-bricolage.fr': 'Mr.Bricolage',
  'lapeyre.fr': 'Lapeyre',
  'kavehome.com': 'Kave Home',
  'madeindesign.com': 'Made in Design',
  'habitat.fr': 'Habitat',
  'alinea.com': 'Alinéa',
  'sklum.com': 'Sklum',
  'saint-maclou.com': 'Saint Maclou',
  'tikamoon.com': 'Tikamoon',
  'idealo.fr': 'Idealo',
  'etsy.com': 'Etsy',
  'leboncoin.fr': 'leboncoin',
}

/** Marchand d'après le lien du produit (« leroymerlin.fr » → « Leroy Merlin »). */
export function merchantFromUrl(url: string): string | undefined {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '')
    const known = Object.keys(MERCHANTS).find((h) => host === h || host.endsWith(`.${h}`))
    if (known) return MERCHANTS[known]
    const main = host.split('.').slice(-2, -1)[0]
    return main ? main.charAt(0).toUpperCase() + main.slice(1) : undefined
  } catch {
    return undefined
  }
}

/** Texte à chercher : la note (ce qui intéresse), sinon le titre de l'inspiration. */
export function searchQuery(doc: Pick<DocumentItem, 'name' | 'notes'>): string {
  const note = doc.notes
    ?.split('\n')
    .find((l) => l.trim())
    ?.trim()
  return note || doc.name.replace(/\.[a-z0-9]{2,5}$/i, '')
}

/** Références triées du moins cher au plus cher ; celles sans prix à la fin. */
export function sortByPrice(refs: ProductRef[]): ProductRef[] {
  return [...refs].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
}

export interface PriceSummary {
  best?: ProductRef
  worst?: ProductRef
  /** Écart entre le plus cher et le moins cher, en centimes. */
  spread?: number
}

export function priceSummary(refs: ProductRef[] | undefined): PriceSummary {
  const priced = sortByPrice(refs ?? []).filter((r) => r.price !== undefined)
  if (!priced.length) return {}
  const best = priced[0]
  const worst = priced.at(-1)!
  return { best, worst, spread: priced.length > 1 ? worst.price! - best.price! : undefined }
}
