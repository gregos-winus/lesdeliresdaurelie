import { getDocument } from './pdfjs'

const MAX_PAGES = 300

/** Extrait le texte d'un PDF pour la recherche. Les PDF scannés (images) n'ont pas de texte : renvoie alors une chaîne vide. */
export async function extractPdfText(blob: Blob): Promise<string> {
  const task = getDocument({ data: new Uint8Array(await blob.arrayBuffer()) })
  try {
    const pdf = await task.promise
    const pages: string[] = []
    for (let i = 1; i <= Math.min(pdf.numPages, MAX_PAGES); i++) {
      const content = await (await pdf.getPage(i)).getTextContent()
      pages.push(
        content.items
          .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : ''))
          .join('')
          .replace(/[ \t]+/g, ' ')
          .trim(),
      )
    }
    return pages.join('\n')
  } finally {
    void task.destroy()
  }
}
