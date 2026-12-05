import { describe, expect, it } from 'vitest'
import { formatSize, previewKind, renamed } from './model'

describe('documents', () => {
  it('reconnaît les PDF et les images', () => {
    expect(previewKind('application/pdf', 'a.pdf')).toBe('pdf')
    expect(previewKind('', 'Plan RDC.PDF')).toBe('pdf')
    expect(previewKind('image/jpeg', 'a.jpg')).toBe('image')
    expect(previewKind('application/zip', 'a.zip')).toBe('none')
  })

  it('affiche les tailles en français', () => {
    expect(formatSize(500)).toBe('500 o')
    expect(formatSize(2048)).toBe('2 Ko')
    expect(formatSize(3.5 * 1024 * 1024)).toBe('3,5 Mo')
  })
})

describe('renommage', () => {
  it('garde l’extension d’origine', () => {
    expect(renamed('scan_0042.pdf', 'Devis plomberie Martin')).toBe('Devis plomberie Martin.pdf')
    expect(renamed('scan_0042.pdf', 'Devis.pdf')).toBe('Devis.pdf')
    expect(renamed('IMG_1.JPG', 'Salon')).toBe('Salon.JPG')
    expect(renamed('notes', 'Mes notes')).toBe('Mes notes')
  })

  it('refuse un nom vide et nettoie les caractères interdits', () => {
    expect(renamed('a.pdf', '   ')).toBeUndefined()
    expect(renamed('a.pdf', 'Plan 1/2')).toBe('Plan 1-2.pdf')
  })
})
