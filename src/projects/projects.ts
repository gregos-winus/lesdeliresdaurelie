/**
 * Liste des projets (une maison, un appartement, une rénovation…).
 *
 * Chaque projet a ses propres données dans une base IndexedDB à part : documents, échéancier,
 * dépenses, suivi de chantier, inspirations, plans et recherche ne voient que le projet ouvert.
 * La liste des projets et le projet ouvert sont gardés dans le localStorage.
 */

export interface ProjectInfo {
  id: string
  name: string
  icon: string
  createdAt: string
}

const LIST_KEY = 'lesdeliresdaurelie:projets'
const CURRENT_KEY = 'lesdeliresdaurelie:projet-ouvert'

/** Le premier projet garde la base d'origine : les données déjà saisies y restent. */
export const DEFAULT_PROJECT_ID = 'principal'
const BASE_DB_NAME = 'lesdeliresdaurelie'

/** Projet exemple intégré à l'app (voir src/exemple/). */
export const EXAMPLE_PROJECT_ID = 'exemple'

export const PROJECT_ICONS = ['🏠', '🏡', '🏢', '🏚️', '🏖️', '⛰️', '🛠️', '🪴', '🛋️', '🚿'] as const

/** Nom de la base IndexedDB qui contient les données du projet. */
export function dbNameFor(projectId: string): string {
  return projectId === DEFAULT_PROJECT_ID ? BASE_DB_NAME : `${BASE_DB_NAME}--${projectId}`
}

function defaultList(): ProjectInfo[] {
  return [{ id: DEFAULT_PROJECT_ID, name: 'Mon projet', icon: '🏠', createdAt: new Date(0).toISOString() }]
}

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

export function listProjects(): ProjectInfo[] {
  try {
    const raw = storage()?.getItem(LIST_KEY)
    const list = raw ? (JSON.parse(raw) as ProjectInfo[]) : []
    const valid = Array.isArray(list) ? list.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string') : []
    return valid.length ? valid : defaultList()
  } catch {
    return defaultList()
  }
}

function saveList(list: ProjectInfo[]) {
  storage()?.setItem(LIST_KEY, JSON.stringify(list))
}

export function getCurrentProjectId(): string {
  const list = listProjects()
  const id = storage()?.getItem(CURRENT_KEY)
  return list.some((p) => p.id === id) ? id! : list[0].id
}

export function setCurrentProjectId(id: string): void {
  storage()?.setItem(CURRENT_KEY, id)
}

export function createProject(name: string, icon: string = PROJECT_ICONS[0]): ProjectInfo {
  const project: ProjectInfo = {
    id: crypto.randomUUID(),
    name: name.trim() || 'Nouveau projet',
    icon,
    createdAt: new Date().toISOString(),
  }
  saveList([...listProjects(), project])
  return project
}

/** Ajoute un projet dont l'identifiant est fixé d'avance (projet exemple). Sans effet s'il existe déjà. */
export function addProject(project: ProjectInfo): void {
  const list = listProjects()
  if (!list.some((p) => p.id === project.id)) saveList([...list, project])
}

export function updateProject(id: string, changes: Partial<Pick<ProjectInfo, 'name' | 'icon'>>): void {
  saveList(
    listProjects().map((p) =>
      p.id === id ? { ...p, ...changes, name: changes.name?.trim() || p.name } : p,
    ),
  )
}

/** Retire le projet de la liste. Ses données sont effacées à part (voir deleteProjectData). */
export function removeProject(id: string): void {
  const list = listProjects()
  if (list.length <= 1) throw new Error('Il faut garder au moins un projet.')
  saveList(list.filter((p) => p.id !== id))
  if (storage()?.getItem(CURRENT_KEY) === id) setCurrentProjectId(listProjects()[0].id)
}
