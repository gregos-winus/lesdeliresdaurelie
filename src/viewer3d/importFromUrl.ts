/**
 * Récupération d'un plan à partir d'un lien internet.
 *
 * Le navigateur ne peut télécharger un fichier depuis un autre site que si ce site l'autorise (CORS).
 * C'est le cas des liens directs Dropbox et GitHub, rarement de Google Drive, OneDrive ou des sites
 * de promoteurs. Quand c'est bloqué, on garde le lien pour l'ouvrir à part.
 */

export interface DirectLink {
  url: string
  /** Service reconnu (Dropbox, Google Drive…), pour l'expliquer à l'utilisateur. */
  provider?: string
}

/** Sites de visites 3D en ligne : on ne peut pas récupérer le modèle, on garde le lien. */
const VIEWER_HOSTS: Record<string, string> = {
  'matterport.com': 'Matterport',
  'sketchfab.com': 'Sketchfab',
  'kuula.co': 'Kuula',
  'my.matterport.com': 'Matterport',
  'app.cedreo.com': 'Cedreo',
  'cedreo.com': 'Cedreo',
  'kozikaza.com': 'Kozikaza',
  'roomle.com': 'Roomle',
  'planner5d.com': 'Planner 5D',
  'homebyme.com': 'HomeByMe',
}

function hostOf(url: URL): string {
  return url.hostname.replace(/^www\./, '')
}

export function viewerSite(input: string): string | undefined {
  try {
    const host = hostOf(new URL(input))
    const match = Object.keys(VIEWER_HOSTS).find((h) => host === h || host.endsWith(`.${h}`))
    return match ? VIEWER_HOSTS[match] : undefined
  } catch {
    return undefined
  }
}

/** Transforme un lien de partage (page d'aperçu) en lien qui pointe directement sur le fichier. */
export function directDownloadUrl(input: string): DirectLink {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return { url: input.trim() }
  }
  const host = hostOf(url)

  if (host === 'dropbox.com' || host.endsWith('.dropbox.com')) {
    url.hostname = 'dl.dropboxusercontent.com'
    url.searchParams.delete('dl')
    return { url: url.toString(), provider: 'Dropbox' }
  }

  if (host === 'drive.google.com') {
    const id = /\/file\/d\/([^/]+)/.exec(url.pathname)?.[1] ?? url.searchParams.get('id')
    if (id) return { url: `https://drive.google.com/uc?export=download&id=${id}`, provider: 'Google Drive' }
    return { url: url.toString(), provider: 'Google Drive' }
  }

  if (host === 'github.com') {
    const m = /^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/.exec(url.pathname)
    if (m) return { url: `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`, provider: 'GitHub' }
  }

  if (host === '1drv.ms' || host.endsWith('onedrive.live.com') || host.endsWith('sharepoint.com')) {
    return { url: url.toString(), provider: 'OneDrive' }
  }

  return { url: url.toString() }
}

/** Nom du fichier d'après l'en-tête Content-Disposition, sinon d'après le lien. */
export function fileNameFrom(url: string, contentDisposition?: string | null): string | undefined {
  const fromHeader =
    /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition ?? '')?.[1] ??
    /filename="?([^";]+)"?/i.exec(contentDisposition ?? '')?.[1]
  if (fromHeader) {
    try {
      return decodeURIComponent(fromHeader.trim())
    } catch {
      return fromHeader.trim()
    }
  }
  try {
    const last = new URL(url).pathname.split('/').filter(Boolean).at(-1)
    return last ? decodeURIComponent(last) : undefined
  } catch {
    return undefined
  }
}

const EXTENSIONS = ['ifc', 'glb', 'gltf', 'obj', 'pdf', 'png', 'jpg', 'jpeg', 'webp'] as const
export type PlanExtension = (typeof EXTENSIONS)[number]

/** Reconnaît le type de fichier d'après son nom, son type annoncé ou ses premiers octets. */
export function detectExtension(
  name: string | undefined,
  contentType: string | null,
  head: Uint8Array,
): PlanExtension | undefined {
  const ext = /\.([a-z0-9]+)$/i.exec(name ?? '')?.[1]?.toLowerCase()
  if (ext && (EXTENSIONS as readonly string[]).includes(ext)) return ext as PlanExtension
  const text = new TextDecoder('latin1').decode(head.slice(0, 64))
  if (text.startsWith('ISO-10303-21')) return 'ifc'
  if (text.startsWith('glTF')) return 'glb'
  if (text.startsWith('%PDF')) return 'pdf'
  if (head[0] === 0x89 && text.slice(1, 4) === 'PNG') return 'png'
  if (head[0] === 0xff && head[1] === 0xd8) return 'jpg'
  if (/^\s*\{\s*"asset"/.test(text)) return 'gltf'
  if (/^(#.*\n|\s)*(v|o|g|mtllib) /m.test(text)) return 'obj'
  const type = contentType?.split(';')[0].trim()
  if (type === 'model/gltf-binary') return 'glb'
  if (type === 'application/pdf') return 'pdf'
  return undefined
}

const MIME: Record<PlanExtension, string> = {
  ifc: 'application/x-step',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  obj: 'model/obj',
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

export type DownloadProblem = 'blocked' | 'http' | 'not-a-plan'

export class DownloadError extends Error {
  readonly problem: DownloadProblem
  constructor(problem: DownloadProblem, message: string) {
    super(message)
    this.problem = problem
  }
}

/** Télécharge le plan pointé par le lien. Lève une DownloadError si c'est impossible. */
export async function downloadPlan(input: string, fetcher: typeof fetch = fetch): Promise<File> {
  const { url } = directDownloadUrl(input)
  let response: Response
  try {
    response = await fetcher(url, { mode: 'cors', redirect: 'follow' })
  } catch {
    throw new DownloadError('blocked', "Le site n'autorise pas le téléchargement depuis une autre application.")
  }
  if (!response.ok) throw new DownloadError('http', `Le site a répondu « ${response.status} ».`)
  const blob = await response.blob()
  const head = new Uint8Array(await blob.slice(0, 64).arrayBuffer())
  const name = fileNameFrom(response.url || url, response.headers.get('content-disposition'))
  const ext = detectExtension(name, response.headers.get('content-type'), head)
  if (!ext) {
    throw new DownloadError(
      'not-a-plan',
      'Le lien mène à une page web, pas à un fichier de plan (IFC, glTF, OBJ, PDF ou image).',
    )
  }
  const base = (name ?? 'plan').replace(/\.[a-z0-9]{1,5}$/i, '') || 'plan'
  return new File([blob], `${base}.${ext}`, { type: MIME[ext] })
}
