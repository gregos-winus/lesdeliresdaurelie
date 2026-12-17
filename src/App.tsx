import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import DocumentsPage from './documents/DocumentsPage'
import EcheancierPage from './echeancier/EcheancierPage'
import ChantierPage from './chantier/ChantierPage'
import DepensesPage from './depenses/DepensesPage'
import InspirationsPage, { type SharedLink } from './inspirations/InspirationsPage'
import SearchPage from './search/SearchPage'
import type { ResultType } from './search/searchIndex'
import { ProjectManager, ProjectSwitcher } from './projects/ProjectSwitcher'
import {
  createProject,
  EXAMPLE_PROJECT_ID,
  getCurrentProjectId,
  listProjects,
  removeProject,
  setCurrentProjectId,
  updateProject,
  type ProjectInfo,
} from './projects/projects'
import { deleteProjectDatabase, switchProjectDatabase } from './storage/indexedDb'
import { analyzeExistingDocuments, clearAnalysisQueue } from './documents/store'

// La 3D pèse lourd (three.js, lecteur IFC) : elle n'est chargée qu'à l'ouverture de l'onglet.
const PlansPage = lazy(() => import('./viewer3d/PlansPage'))

const TABS = [
  { id: 'documents', label: 'Documents', icon: '📁' },
  { id: 'echeancier', label: 'Échéancier', icon: '📅' },
  { id: 'depenses', label: 'Dépenses', icon: '💶' },
  { id: 'chantier', label: 'Suivi de chantier', icon: '🦺' },
  { id: 'inspirations', label: 'Inspirations', icon: '💡' },
  { id: 'plans', label: 'Plans 2D et 3D', icon: '📐' },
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
  const [hashTab, ...rest] = window.location.hash.slice(1).split('/')
  // Ancienne adresse de l'onglet 3D, devenu l'onglet Plans.
  const tab = hashTab === '3d' ? 'plans' : hashTab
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

/** Menu déroulant des onglets, en haut à gauche. Se ferme au choix d'un onglet, avec Échap ou en cliquant ailleurs. */
function TabMenu({ current, onSelect }: { current: TabId; onSelect(id: TabId): void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const active = TABS.find((t) => t.id === current) ?? TABS[0]

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="tab-menu" ref={ref}>
      <button
        className="tab-menu-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Menu, onglet actuel : ${active.label}`}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="burger" aria-hidden>
          ☰
        </span>
        <span aria-hidden>{active.icon}</span>
        <span className="tab-menu-label">{active.label}</span>
        <span className="caret" aria-hidden>
          ▾
        </span>
      </button>
      {open && (
        <ul className="tab-menu-list" role="menu">
          {TABS.map((t) => (
            <li key={t.id} role="none">
              <button
                role="menuitem"
                className={t.id === current ? 'active' : ''}
                aria-current={t.id === current ? 'page' : undefined}
                autoFocus={t.id === current}
                onClick={() => {
                  setOpen(false)
                  onSelect(t.id)
                }}
              >
                <span aria-hidden>{t.icon}</span>
                {t.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Projets : liste, projet ouvert et opérations. Chaque projet a ses propres données. */
function useProjects() {
  const [projects, setProjects] = useState<ProjectInfo[]>(listProjects)
  const [currentId, setCurrentId] = useState(getCurrentProjectId)
  /** Change quand les données du projet ouvert sont remplacées d'un coup (projet exemple remis à zéro). */
  const [dataVersion, setDataVersion] = useState(0)
  const [exampleBusy, setExampleBusy] = useState(false)
  const current = projects.find((p) => p.id === currentId) ?? projects[0]

  useEffect(() => {
    document.title = projects.length > 1 ? `${current.name} · Les délires d'Aurélie` : "Les délires d'Aurélie"
  }, [current.name, projects.length])

  const select = (id: string) => {
    if (id === currentId) return
    setCurrentProjectId(id)
    clearAnalysisQueue()
    switchProjectDatabase(id)
    setCurrentId(id)
    // Les documents du projet qui n'ont pas encore été lus le sont en arrière-plan.
    setTimeout(() => void analyzeExistingDocuments(), 1500)
  }

  return {
    projects,
    current,
    dataVersion,
    exampleBusy,
    select,
    /** Ouvre le projet exemple. Il est créé s'il n'existe pas encore, ou remis dans son état d'origine (reset). */
    async openExample(reset = false) {
      if (!reset && projects.some((p) => p.id === EXAMPLE_PROJECT_ID)) {
        select(EXAMPLE_PROJECT_ID)
        return true
      }
      if (reset && !window.confirm('Remettre le projet exemple dans son état d’origine ?\n\nVos modifications dans ce projet seront perdues.'))
        return false
      setExampleBusy(true)
      try {
        const { installExampleProject } = await import('./exemple/seed')
        await installExampleProject()
        setProjects(listProjects())
        if (currentId === EXAMPLE_PROJECT_ID) {
          clearAnalysisQueue()
          setDataVersion((v) => v + 1)
          setTimeout(() => void analyzeExistingDocuments(), 1500)
        } else select(EXAMPLE_PROJECT_ID)
        return true
      } catch (e) {
        window.alert(`Chargement du projet exemple impossible : ${e instanceof Error ? e.message : String(e)}`)
        return false
      } finally {
        setExampleBusy(false)
      }
    },
    create(name: string, icon: string) {
      const p = createProject(name, icon)
      setProjects(listProjects())
      select(p.id)
    },
    update(id: string, changes: Partial<Pick<ProjectInfo, 'name' | 'icon'>>) {
      updateProject(id, changes)
      setProjects(listProjects())
    },
    async remove(project: ProjectInfo) {
      if (project.id === currentId) return
      const ok = window.confirm(
        `Supprimer le projet « ${project.name} » ?\n\nTous ses documents, échéances, dépenses, observations, inspirations et plans seront effacés de cet appareil. Cette action est irréversible.`,
      )
      if (!ok) return
      try {
        await deleteProjectDatabase(project.id)
        removeProject(project.id)
      } catch (e) {
        window.alert(`Suppression impossible : ${e instanceof Error ? e.message : String(e)}`)
      }
      setProjects(listProjects())
    },
  }
}

const SEARCH_TABS: Record<ResultType, TabId> = {
  plan: 'plans',
  document: 'documents',
  echeance: 'echeancier',
  observation: 'chantier',
  depense: 'depenses',
}

export default function App() {
  const online = useOnline()
  const [shared, setShared] = useState(readSharedLink)
  const [route, navigate] = useRoute()
  const [lastQuery, setLastQuery] = useState('')
  const projects = useProjects()
  const [managing, setManaging] = useState(false)

  const selectTab = (id: TabId) => navigate({ tab: id, param: id === 'recherche' ? lastQuery || undefined : undefined })

  /** Ouvre un autre projet en restant sur le même onglet (sans l'élément ouvert, qui appartient à l'ancien projet). */
  const selectProject = (id: string) => {
    projects.select(id)
    setLastQuery('')
    navigate({ tab: route.tab }, true)
  }
  const openExample = async (reset = false) => {
    const ok = await projects.openExample(reset)
    if (ok) {
      setLastQuery('')
      navigate({ tab: route.tab }, true)
    }
    return ok
  }
  const createProject = (name: string, icon: string) => {
    projects.create(name, icon)
    setLastQuery('')
    navigate({ tab: route.tab }, true)
  }

  const switcher = (
    <ProjectSwitcher
      projects={projects.projects}
      current={projects.current}
      onSelect={selectProject}
      onCreate={createProject}
      onManage={() => setManaging(true)}
      onExample={() => void openExample()}
    />
  )

  return (
    <div className="app">
      <aside className="sidebar" aria-label="Navigation">
        <div className="brand">
          <span className="brand-logo" aria-hidden>
            ✿
          </span>
          <span className="brand-name">Les délires d'Aurélie</span>
        </div>
        {switcher}
        <nav>
          <ul className="side-nav">
            {TABS.map((t) => (
              <li key={t.id}>
                <button
                  className={t.id === route.tab ? 'active' : ''}
                  aria-current={t.id === route.tab ? 'page' : undefined}
                  onClick={() => selectTab(t.id)}
                >
                  <span className="side-icon" aria-hidden>
                    {t.icon}
                  </span>
                  {t.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        {!online && <span className="status offline">Hors ligne</span>}
      </aside>
      <div className="content">
        <header className="app-header">
          <TabMenu current={route.tab} onSelect={selectTab} />
          <h1 className="visually-hidden">Les délires d'Aurélie</h1>
          {switcher}
          {!online && <span className="status offline">Hors ligne</span>}
        </header>
        <main key={`${projects.current.id}:${projects.dataVersion}`}>
          {route.tab === 'documents' && (
            <DocumentsPage openId={route.param} onOpen={(id) => navigate({ tab: 'documents', param: id })} />
          )}
          {route.tab === 'echeancier' && (
            <EcheancierPage openId={route.param} onOpen={(id) => navigate({ tab: 'echeancier', param: id })} />
          )}
          {route.tab === 'depenses' && (
            <DepensesPage openId={route.param} onOpen={(id) => navigate({ tab: 'depenses', param: id })} />
          )}
          {route.tab === 'chantier' && (
            <ChantierPage openId={route.param} onOpen={(id) => navigate({ tab: 'chantier', param: id })} />
          )}
          {route.tab === 'inspirations' && (
            <InspirationsPage
              onOpen={(id) => navigate({ tab: 'documents', param: id })}
              shared={shared}
              onSharedHandled={() => setShared(undefined)}
            />
          )}
          {route.tab === 'plans' && (
            <Suspense fallback={<p className="muted">Chargement des plans…</p>}>
              <PlansPage openId={route.param} onOpen={(id) => navigate({ tab: 'plans', param: id })} />
            </Suspense>
          )}
          {route.tab === 'recherche' && (
            <SearchPage
              query={route.param ?? ''}
              onQueryChange={(q) => {
                setLastQuery(q)
                navigate({ tab: 'recherche', param: q || undefined }, true)
              }}
              onOpen={(type, id) =>
                navigate({ tab: SEARCH_TABS[type], param: id })
              }
            />
          )}
        </main>
      </div>
      {managing && (
        <ProjectManager
          projects={projects.projects}
          currentId={projects.current.id}
          onClose={() => setManaging(false)}
          onSelect={(id) => {
            setManaging(false)
            selectProject(id)
          }}
          onCreate={(name, icon) => {
            setManaging(false)
            createProject(name, icon)
          }}
          onUpdate={projects.update}
          onDelete={(p) => void projects.remove(p)}
          onExample={(reset) => {
            void openExample(reset).then((ok) => ok && setManaging(false))
          }}
          exampleBusy={projects.exampleBusy}
        />
      )}
    </div>
  )
}
