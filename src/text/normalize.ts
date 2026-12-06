/** Met en minuscules et retire les accents d'un caractère (« É » → « e », « œ » → « oe », « ² » → « 2 »). */
export function normalizeChar(c: string): string {
  return c
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace('œ', 'oe')
    .replace('æ', 'ae')
}

/** Met en minuscules et retire les accents, sans changer l'ordre des caractères. */
export function normalize(text: string): string {
  return Array.from(text, normalizeChar).join('')
}
