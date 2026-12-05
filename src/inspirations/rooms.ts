import { ROOMS } from '../documents/model'
import { normalize } from '../text/normalize'

const ROOM_KEYWORDS: Record<(typeof ROOMS)[number], string[]> = {
  Salon: ['salon', 'sejour', 'living', 'canape'],
  'Salle à manger': ['salle a manger', 'dining'],
  Cuisine: ['cuisine', 'kitchen', 'credence', 'ilot'],
  Chambre: ['chambre', 'bedroom', 'tete de lit', 'dressing'],
  'Chambre enfant': ['chambre enfant', 'chambre bebe', 'kids', 'nursery'],
  'Salle de bain': ['salle de bain', 'salle d eau', 'sdb', 'bathroom', 'douche', 'baignoire', 'vasque'],
  WC: ['wc', 'toilettes'],
  Entrée: ['entree', 'hall', 'couloir'],
  Bureau: ['bureau', 'office'],
  Buanderie: ['buanderie', 'cellier', 'laundry'],
  'Extérieur et jardin': ['jardin', 'terrasse', 'exterieur', 'piscine', 'garden', 'pergola'],
  Façade: ['facade', 'portail', 'cloture', 'bardage'],
}

/** Devine la pièce d'après un nom de fichier, un titre ou un lien. Les expressions les plus longues gagnent. */
export function guessRoom(...texts: (string | undefined)[]): string | undefined {
  const hay = ` ${normalize(texts.filter(Boolean).join(' ')).replace(/[^a-z0-9]+/g, ' ')} `
  let best: { room: string; length: number } | undefined
  for (const [room, keywords] of Object.entries(ROOM_KEYWORDS)) {
    for (const k of keywords) {
      if (hay.includes(` ${k} `) && (!best || k.length > best.length)) best = { room, length: k.length }
    }
  }
  return best?.room
}

/** Premier lien trouvé dans un texte (les applis Instagram ou Pinterest partagent souvent « texte + lien »). */
export function firstUrl(text: string | undefined): string | undefined {
  return text?.match(/https?:\/\/[^\s<>"]+/)?.[0]
}

export function siteName(url: string): string | undefined {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '')
    if (/instagram\.com$/.test(host)) return 'Instagram'
    if (/pinterest\.[a-z.]+$|pin\.it$/.test(host)) return 'Pinterest'
    if (/houzz\.[a-z.]+$/.test(host)) return 'Houzz'
    return host
  } catch {
    return undefined
  }
}
