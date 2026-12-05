import { describe, expect, it } from 'vitest'
import { firstUrl, guessRoom, siteName } from './rooms'

describe('inspirations', () => {
  it('devine la pièce', () => {
    expect(guessRoom('IMG_salon_bois.jpg')).toBe('Salon')
    expect(guessRoom('Idée crédence cuisine')).toBe('Cuisine')
    expect(guessRoom('chambre enfant étoiles')).toBe('Chambre enfant')
    expect(guessRoom('Salle de bain', 'https://pin.it/abc')).toBe('Salle de bain')
    expect(guessRoom('IMG_1234.jpg')).toBeUndefined()
  })

  it('trouve le lien dans un texte partagé', () => {
    expect(firstUrl('Regarde cette cuisine ! https://www.instagram.com/p/Cx12/?igsh=abc')).toBe(
      'https://www.instagram.com/p/Cx12/?igsh=abc',
    )
    expect(firstUrl('pas de lien')).toBeUndefined()
  })

  it('reconnaît le site', () => {
    expect(siteName('https://www.instagram.com/p/x')).toBe('Instagram')
    expect(siteName('https://pin.it/abc')).toBe('Pinterest')
    expect(siteName('https://fr.pinterest.com/pin/1')).toBe('Pinterest')
    expect(siteName('https://www.leroymerlin.fr/produit')).toBe('leroymerlin.fr')
    expect(siteName('pas une url')).toBeUndefined()
  })
})
