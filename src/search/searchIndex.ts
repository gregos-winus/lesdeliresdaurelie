import MiniSearch, { type SearchResult } from 'minisearch'

export type ResultType = 'document' | 'echeance'

export interface SearchEntry {
  /** Identifiant unique dans l'index, ex. « document:123 ». */
  key: string
  type: ResultType
  /** Identifiant de l'élément dans sa collection. */
  refId: string
  title: string
  subtitle: string
  /** Texte secondaire : notes, contenu du PDF… */
  body: string
}

export interface SearchHit {
  entry: SearchEntry
  score: number
  /** Extrait du texte autour du premier mot trouvé, avec les mots trouvés repérés. */
  snippet?: Segment[]
}

export interface Segment {
  text: string
  match: boolean
}

const STOPWORDS = new Set([
  'a', 'au', 'aux', 'de', 'des', 'du', 'd', 'en', 'et', 'l', 'la', 'le', 'les', 'un', 'une', 'pour', 'par', 'sur', 'dans',
])

/** Met en minuscules et retire les accents, caractère par caractère. */
function normalizeChar(c: string): string {
  return c
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace('œ', 'oe')
    .replace('æ', 'ae')
}

export function normalize(text: string): string {
  return Array.from(text, normalizeChar).join('')
}

function processTerm(term: string): string | null {
  const t = normalize(term)
  return t && !STOPWORDS.has(t) ? t : null
}

/** Tolérance aux fautes : 0 faute jusqu'à 3 lettres, 1 jusqu'à 6, 2 au-delà. */
function fuzziness(term: string): number {
  return term.length <= 3 ? 0 : term.length <= 6 ? 1 : 2
}

export function buildIndex(entries: SearchEntry[]): MiniSearch<SearchEntry> {
  const index = new MiniSearch<SearchEntry>({
    idField: 'key',
    fields: ['title', 'subtitle', 'body'],
    storeFields: ['key', 'type', 'refId', 'title', 'subtitle', 'body'],
    processTerm,
    searchOptions: {
      boost: { title: 3, subtitle: 1.5 },
      fuzzy: (term) => fuzziness(term),
      prefix: (term) => term.length >= 3,
      processTerm,
    },
  })
  index.addAll(entries)
  return index
}

export function search(index: MiniSearch<SearchEntry>, query: string): SearchHit[] {
  if (!query.trim()) return []
  // Tous les mots d'abord ; si rien ne correspond, au moins un des mots.
  let results = index.search(query, { combineWith: 'AND' })
  if (results.length === 0) results = index.search(query, { combineWith: 'OR' })
  return results.map((r) => toHit(r))
}

function toHit(r: SearchResult): SearchHit {
  const entry: SearchEntry = {
    key: r.key as string,
    type: r.type as ResultType,
    refId: r.refId as string,
    title: r.title as string,
    subtitle: r.subtitle as string,
    body: r.body as string,
  }
  const bodyTerms = r.terms.filter((t) => r.match[t]?.includes('body'))
  return { entry, score: r.score, snippet: bodyTerms.length ? makeSnippet(entry.body, bodyTerms) : undefined }
}

/** Découpe le texte autour du premier mot trouvé et repère tous les mots trouvés dans l'extrait. */
export function makeSnippet(text: string, terms: string[], radius = 60): Segment[] | undefined {
  // Texte normalisé + correspondance de chaque caractère normalisé vers sa position d'origine.
  const chars = Array.from(text)
  let norm = ''
  const origin: number[] = []
  chars.forEach((c, i) => {
    const n = normalizeChar(c)
    for (let k = 0; k < n.length; k++) origin.push(i)
    norm += n
  })

  // Repère les mots du texte qui commencent par l'un des termes trouvés.
  const ranges: [number, number][] = []
  const wordRe = /[\p{L}\p{N}]+/gu
  for (const m of norm.matchAll(wordRe)) {
    if (terms.some((t) => m[0].startsWith(t))) {
      ranges.push([origin[m.index], origin[m.index + m[0].length - 1] + 1])
    }
  }
  if (ranges.length === 0) return undefined

  const start = Math.max(0, ranges[0][0] - radius)
  const end = Math.min(chars.length, ranges[0][1] + radius * 2)
  const segments: Segment[] = []
  let pos = start
  for (const [a, b] of ranges) {
    if (b <= start || a >= end) continue
    if (a > pos) segments.push({ text: chars.slice(pos, a).join(''), match: false })
    segments.push({ text: chars.slice(Math.max(a, pos), b).join(''), match: true })
    pos = b
  }
  if (pos < end) segments.push({ text: chars.slice(pos, end).join(''), match: false })
  if (start > 0) segments[0] = { ...segments[0], text: '…' + segments[0].text.trimStart() }
  if (end < chars.length) {
    const last = segments.length - 1
    segments[last] = { ...segments[last], text: segments[last].text.trimEnd() + '…' }
  }
  return segments.map((s) => ({ ...s, text: s.text.replace(/\s+/g, ' ') }))
}
