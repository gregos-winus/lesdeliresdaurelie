import { useEffect, useState } from 'react'
import DocumentsPage from './documents/DocumentsPage'
import EcheancierPage from './echeancier/EcheancierPage'

const TABS = [
  { id: 'documents', label: 'Documents', icon: '📁' },
  { id: 'echeancier', label: 'Échéancier', icon: '📅' },
] as const

type TabId = (typeof TABS)[number]['id']

function useOnline(): boolean {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

function tabFromHash(): TabId {
  const id = window.location.hash.slice(1)
  return TABS.some((t) => t.id === id) ? (id as TabId) : 'documents'
}

/** Onglet courant, gardé dans l'adresse (#echeancier) pour que le bouton retour et le rechargement fonctionnent. */
function useTab(): [TabId, (id: TabId) => void] {
  const [tab, setTab] = useState<TabId>(tabFromHash)
  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return [tab, (id) => (window.location.hash = id)]
}

export default function App() {
  const online = useOnline()
  const [tab, setTab] = useTab()

  return (
    <div className="app">
      <header className="app-header">
        <h1>Les délires d'Aurélie</h1>
        {!online && <span className="status offline">Hors ligne</span>}
      </header>
      <main>
        {tab === 'documents' && <DocumentsPage />}
        {tab === 'echeancier' && <EcheancierPage />}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'active' : ''}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            <span aria-hidden>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
