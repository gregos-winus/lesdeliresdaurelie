import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Icônes générées à partir du logo Nidbati (public/favicon.svg).
// Les icônes Apple et « maskable » sont posées sur le fond terracotta du logo,
// pour éviter une marge blanche autour du carré arrondi.
const fond = { background: '#C9653F' }

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: fond },
    apple: { ...minimal2023Preset.apple, resizeOptions: fond },
  },
  images: ['public/favicon.svg'],
})
