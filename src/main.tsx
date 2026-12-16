import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import './ui/theme.css'
import App from './App.tsx'
import { analyzeExistingDocuments } from './documents/store'
import { requestPersistentStorage } from './storage/indexedDb'

void requestPersistentStorage()

// Mise à jour automatique : l'app vérifie s'il existe une nouvelle version à l'ouverture,
// quand on y revient et toutes les 30 minutes, puis se recharge d'elle-même.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return
    const check = () => {
      if (navigator.onLine) void registration.update()
    }
    setInterval(check, 30 * 60 * 1000)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check()
    })
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Lit en arrière-plan le contenu des documents importés avant la reconnaissance de texte.
setTimeout(() => void analyzeExistingDocuments(), 3000)
