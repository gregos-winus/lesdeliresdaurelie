import { lazy, Suspense, useEffect, useState } from 'react'
import DocumentsPage from './documents/DocumentsPage'
import EcheancierPage from './echeancier/EcheancierPage'
import InspirationsPage, { type SharedLink } from './inspirations/InspirationsPage'
import SearchPage from './search/SearchPage'

// La 3D pèse lourd (three.js, lecteur IFC) : elle n'est chargée qu'à l'ouverture de l'onglet.
const Viewer3DPage = lazy(() => import('./viewer3d/Viewer3DPage'))

const TABS = [
  { id: 'documents', label: 'Documents', icon: '📁' },
  { id: 'echeancier', label: 'Échéancier', icon: '📅' },
  { id: 'inspirations', label: 'Inspirations', icon: '💡' },
  { id: '3d', label: '3D', icon: '🧊' },
  { id: 'recherche', label: 'Rechercher', icon: '🔍' },
] as const

type TabId = (typeof TABS)[number]['id']

interface Route {
  tab: TabId
  /** Élément ouvert dans l'onglet (document, échéance), ou texte recherché dans l'onglet Rechercher. */
  param?: string
}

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

function parseHash(): Route {
  const [tab, ...rest] = window.location.hash.slice(1).split('/')
  const param = rest.length ? decodeURIComponent(rest.join('/')) : undefined
  return TABS.some((t) => t.id === tab) ? { tab: tab as TabId, param } : { tab: 'documents' }
}

function toHash(route: Route): string {
  return '#' + route.tab + (route.param ? '/' + encodeURIComponent(route.param) : '')
}

/**
 * La navigation est gardée dans l'adresse (ex. #echeancier/<id>), pour que le bouton retour
 * du téléphone et le rechargement de la page fonctionnent.
 */
function useRoute(): [Route, (route: Route, replace?: boolean) => void] {
  const [route, setRoute] = useState<Route>(parseHash)
  useEffect(() => {
    const onHash = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const navigate = (next: Route, replace = false) => {
    if (replace) {
      history.replaceState(null, '', toHash(next))
      setRoute(next)
    } else {
      window.location.hash = toHash(next)
    }
  }
  return [route, navigate]
}

/** Lien reçu par le menu « Partager » du téléphone (?share-url=…), lu une fois au démarrage. */
function readSharedLink(): SharedLink | undefined {
  const params = new URLSearchParams(window.location.search)
  if (!params.has('share-url') && !params.has('share-text') && !params.has('share-title')) return undefined
  const shared = {
    url: params.get('share-url') ?? undefined,
    title: params.get('share-title') ?? undefined,
    text: params.get('share-text') ?? undefined,
  }
  history.replaceState(null, '', window.location.pathname + '#inspirations')
  return shared
}

export default function App() {
  const online = useOnline()
  const [shared, setShared] = useState(readSharedLink)
  const [route, navigate] = useRoute()
  const [lastQuery, setLastQuery] = useState('')

  return (
    <div className="app">
      <header className="app-header">
        <h1>Les délires d'Aurélie</h1>
        {!online && <span className="status offline">Hors ligne</span>}
      </header>
      <main>
        {route.tab === 'documents' && (
          <DocumentsPage openId={route.param} onOpen={(id) => navigate({ tab: 'documents', param: id })} />
        )}
        {route.tab === 'echeancier' && (
          <EcheancierPage openId={route.param} onOpen={(id) => navigate({ tab: 'echeancier', param: id })} />
        )}
        {route.tab === 'inspirations' && (
          <InspirationsPage
            onOpen={(id) => navigate({ tab: 'documents', param: id })}
            shared={shared}
            onSharedHandled={() => setShared(undefined)}
          />
        )}
        {route.tab === '3d' && (
          <Suspense fallback={<p className="muted">Chargement de la 3D…</p>}>
            <Viewer3DPage />
          </Suspense>
        )}
        {route.tab === 'recherche' && (
          <SearchPage
            query={route.param ?? ''}
            onQueryChange={(q) => {
              setLastQuery(q)
              navigate({ tab: 'recherche', param: q || undefined }, true)
            }}
            onOpen={(type, id) => navigate({ tab: type === 'document' ? 'documents' : 'echeancier', param: id })}
          />
        )}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={route.tab === t.id ? 'active' : ''}
            aria-current={route.tab === t.id ? 'page' : undefined}
            onClick={() => navigate({ tab: t.id, param: t.id === 'recherche' ? lastQuery || undefined : undefined })}
          >
            <span aria-hidden>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
