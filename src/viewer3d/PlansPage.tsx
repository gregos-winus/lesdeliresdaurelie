import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import DocumentViewer from '../documents/DocumentViewer'
import { categoryLabel, isPlan, type DocumentItem, type SceneSettings } from '../documents/model'
import { getDocumentFile, useDocuments } from '../documents/store'
import AddPlanFromLink from './AddPlanFromLink'
import { loadLayer, type LoadedLayer } from './loaders'
import { countRooms, CUT_GROUPS, type RoomInfo } from './maquette'
import { layerKind, sceneSettings, toggleGroup, type LayerKind } from './model'
import { Scene3D, type ViewName } from './Scene'
import { Dashboard, Kpi, KpiRow } from '../ui/Dashboard'
import { DeleteButton } from '../ui/DeleteControls'

type LoadState = { status: 'loading' } | { status: 'ready'; layer: LoadedLayer } | { status: 'error'; message: string }

const KIND_LABEL: Record<LayerKind, string> = {
  ifc: 'Maquette IFC',
  gltf: 'Modèle glTF',
  obj: 'Modèle OBJ',
  plan2d: 'Plan 2D posé au sol',
  unsupported: 'Format non lisible dans le navigateur',
  external: 'Lien vers un autre site',
  file: 'Fichier sans aperçu',
}

/** Types de plans qui ne s'affichent pas dans la vue 3D. */
const NOT_IN_SCENE: LayerKind[] = ['unsupported', 'external', 'file']

const MODEL_3D = /\.(ifc|gltf|glb|obj|skp|3ds|fbx|dae|stl|3dm|rvt)$/i

interface Props {
  /** Plan ouvert dans la visionneuse (piloté par l'adresse de la page). */
  openId?: string
  onOpen(id: string | undefined): void
}

const PLAN_GAP_M = 2

/** Hauteur de coupe des murs au-dessus du sol fini. */
const CUT_HEIGHT_M = 1.05

const VIEW_BUTTONS: { name: ViewName; label: string }[] = [
  { name: 'persp', label: 'Perspective' },
  { name: 'top', label: 'Dessus' },
  { name: 'front', label: 'Façade' },
  { name: 'garden', label: 'Jardin' },
]

/** Groupes qui forment « la maison » pour cadrer la vue (sans le jardin ni le terrain). */
const FOCUS_GROUPS = ['murs', 'sols', 'dalles']

const HIGHLIGHT = new THREE.Color(0x2f5cff)

const area = (m2: number) => m2.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m²'

interface PlacedRoom extends RoomInfo {
  /** Clé unique sur toute la page : document + pièce. */
  id: string
  label: THREE.Vector3
}

function applyVisibility(object: THREE.Object3D, settings: SceneSettings, forceHidden: string[] = []) {
  object.visible = settings.visible
  object.traverse((o) => {
    const { type, storey } = o.userData as { type?: string; storey?: string }
    if (type !== undefined) {
      o.visible =
        !settings.hiddenGroups.includes(`type:${type}`) &&
        !forceHidden.includes(`type:${type}`) &&
        !settings.hiddenGroups.includes(`niveau:${storey}`)
    }
  })
}

function hasGroup(layer: LoadedLayer, key: string) {
  return layer.types.some((t) => t.key === key)
}

/** Pièce désignée par un objet de la scène (sol ou mobilier rangé par pièce). */
function roomKeyOf(object: THREE.Object3D | undefined): string | undefined {
  for (let o = object; o; o = o.parent ?? undefined) {
    const key = (o.userData as { roomKey?: unknown }).roomKey
    if (typeof key === 'string') return key
  }
  return undefined
}

export default function PlansPage({ openId: viewedId, onOpen }: Props) {
  const { items, error, clearError, add, addLink, update, remove } = useDocuments()
  const fileInput = useRef<HTMLInputElement>(null)
  const [linkForm, setLinkForm] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Scene3D | undefined>(undefined)
  const objectsRef = useRef(new Map<string, THREE.Object3D>())
  const framedRef = useRef(false)
  const [states, setStates] = useState<Record<string, LoadState>>({})
  const [openId, setOpenId] = useState<string | undefined>()
  const [activeView, setActiveView] = useState<ViewName | undefined>('persp')
  const [cut, setCut] = useState(false)
  const [tags, setTags] = useState(true)
  const [spin, setSpin] = useState(false)
  const [selected, setSelected] = useState<string | undefined>()
  const [hovered, setHovered] = useState<string | undefined>()
  const labelRefs = useRef(new Map<string, HTMLDivElement>())

  const layers = useMemo(
    () =>
      (items ?? [])
        .filter(isPlan)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((doc) => ({ doc, kind: layerKind(doc) }))
        .filter((l): l is { doc: DocumentItem; kind: LayerKind } => l.kind !== undefined),
    [items],
  )

  useEffect(() => {
    const scene = new Scene3D(canvasRef.current!)
    sceneRef.current = scene
    const objects = objectsRef.current
    framedRef.current = false
    return () => {
      scene.dispose()
      objects.clear()
      sceneRef.current = undefined
    }
  }, [])

  // Charge les nouveaux fichiers visibles (une seule fois chacun).
  useEffect(() => {
    for (const { doc, kind } of layers) {
      if (NOT_IN_SCENE.includes(kind) || states[doc.id] || !sceneSettings(doc).visible) continue
      setStates((s) => ({ ...s, [doc.id]: { status: 'loading' } }))
      void (async () => {
        try {
          const blob = await getDocumentFile(doc)
          if (!blob) throw new Error('Fichier introuvable')
          const layer = await loadLayer(kind, blob, doc.mimeType)
          // Maquette avec des pièces : on l'ouvre comme une maison de poupée, toit enlevé.
          if (!doc.scene && layer.rooms?.length && hasGroup(layer, 'toiture')) {
            const settings = sceneSettings(doc)
            void update(doc.id, { scene: { ...settings, hiddenGroups: [...settings.hiddenGroups, 'type:toiture'] } })
          }
          setStates((s) => ({ ...s, [doc.id]: { status: 'ready', layer } }))
        } catch (e) {
          setStates((s) => ({
            ...s,
            [doc.id]: { status: 'error', message: e instanceof Error ? e.message : String(e) },
          }))
        }
      })()
    }
  }, [layers, states, update])

  /** Maquettes 3D chargées et affichées. */
  const shown = useMemo(
    () =>
      layers.flatMap(({ doc, kind }) => {
        const state = states[doc.id]
        if (kind === 'plan2d' || state?.status !== 'ready' || !sceneSettings(doc).visible) return []
        return [{ doc, layer: state.layer, settings: sceneSettings(doc) }]
      }),
    [layers, states],
  )

  const rooms = useMemo<PlacedRoom[]>(
    () =>
      shown.flatMap(({ doc, layer }) =>
        (layer.rooms ?? []).map((r) => {
          const label = r.box.getCenter(new THREE.Vector3())
          label.y = r.box.max.y + 0.9
          return { ...r, id: `${doc.id}|${r.key}`, label }
        }),
      ),
    [shown],
  )

  const groupShown = (key: string) =>
    shown.some(({ layer, settings }) => hasGroup(layer, key) && !settings.hiddenGroups.includes(`type:${key}`))
  const canCut = shown.some(({ layer }) => layer.types.some((t) => CUT_GROUPS.includes(t.key)))
  const hasFurniture = shown.some(({ layer }) => hasGroup(layer, 'mobilier'))
  const hasRoof = shown.some(({ layer }) => hasGroup(layer, 'toiture'))
  const roofShown = !cut && groupShown('toiture')

  const setGroupEverywhere = (key: string, visible: boolean) => {
    for (const { doc, layer, settings } of shown) {
      if (!hasGroup(layer, key)) continue
      const hidden = settings.hiddenGroups.filter((g) => g !== `type:${key}`)
      void update(doc.id, { scene: { ...settings, hiddenGroups: visible ? hidden : [...hidden, `type:${key}`] } })
    }
  }

  const goView = (name: ViewName) => {
    sceneRef.current?.view(name)
    setActiveView(name)
    setSelected(undefined)
  }

  const focusRoom = (id: string) => {
    const room = rooms.find((r) => r.id === id)
    if (!room) return
    if (roofShown) setGroupEverywhere('toiture', false)
    sceneRef.current?.focusOn(room.box)
    setActiveView(undefined)
    setSelected(id)
  }
  const focusRoomRef = useRef(focusRoom)
  useEffect(() => {
    focusRoomRef.current = focusRoom
  })

  // Place et affiche les éléments chargés selon les réglages.
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const objects = objectsRef.current
    const models = new THREE.Box3()
    for (const { doc, kind } of layers) {
      const state = states[doc.id]
      if (state?.status !== 'ready') continue
      const object = state.layer.object
      if (!objects.has(doc.id)) {
        scene.scene.add(object)
        objects.set(doc.id, object)
      }
      applyVisibility(object, sceneSettings(doc), cut ? ['type:toiture'] : [])
      if (kind !== 'plan2d' && object.visible) models.expandByObject(object, true)
    }
    // La maison seule (murs et sols) sert à cadrer les points de vue.
    const house = new THREE.Box3()
    for (const { doc, kind } of layers) {
      const object = objects.get(doc.id)
      if (kind === 'plan2d' || !object?.visible) continue
      let found = false
      object.traverse((o) => {
        if (FOCUS_GROUPS.includes((o.userData as { type?: string }).type ?? '')) {
          house.expandByObject(o, true)
          found = true
        }
      })
      if (!found) house.expandByObject(object, true)
    }
    // Les plans 2D sont alignés côte à côte, devant les maquettes.
    let x = models.isEmpty() ? 0 : models.min.x
    const z = models.isEmpty() ? 0 : models.max.z + PLAN_GAP_M
    for (const { doc, kind } of layers) {
      const object = objects.get(doc.id)
      if (kind !== 'plan2d' || !object) continue
      const settings = sceneSettings(doc)
      const width = settings.widthM ?? 15
      object.scale.set(width, 1, width)
      object.position.set(x, 0, z)
      if (object.visible) x += width + PLAN_GAP_M
    }
    // Retire ce qui a été supprimé des documents.
    for (const [id, object] of objects) {
      if (!layers.some((l) => l.doc.id === id)) {
        scene.scene.remove(object)
        objects.delete(id)
      }
    }
    const all = models.clone()
    for (const o of objects.values()) if (o.visible) all.expandByObject(o, true)
    scene.setFocus(house.isEmpty() ? all : house, all)
    scene.setGrid(!shown.some(({ layer }) => hasGroup(layer, 'terrain')))
    scene.setCut(cut && !house.isEmpty() ? house.min.y + CUT_HEIGHT_M : undefined)
    const loading = layers.some((l) => states[l.doc.id]?.status === 'loading')
    if (!framedRef.current && !loading && objects.size > 0) {
      framedRef.current = true
      if (house.isEmpty()) scene.frameAll([...objects.values()])
      else scene.view('persp', false)
    }
    scene.requestRender()
  }, [layers, states, cut, shown])

  useEffect(() => sceneRef.current?.setAutoRotate(spin), [spin])

  // Clic sur une pièce dans la vue 3D, survol à la souris.
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const idOf = (o: THREE.Object3D | undefined) => {
      const key = roomKeyOf(o)
      if (!key) return undefined
      for (const [docId, root] of objectsRef.current) {
        let inside = false
        for (let p: THREE.Object3D | null = o ?? null; p; p = p.parent) if (p === root) inside = true
        if (inside) return `${docId}|${key}`
      }
      return undefined
    }
    scene.onPick = (o) => {
      const id = idOf(o)
      if (id) focusRoomRef.current(id)
      else setSelected(undefined)
    }
    scene.onHover = (o) => setHovered(idOf(o))
    scene.onUserMove = () => setActiveView(undefined)
  }, [])

  // Pièce sélectionnée ou survolée : le sol se teinte de bleu.
  useEffect(() => {
    for (const room of rooms) {
      const tint = room.id === selected ? 0.35 : room.id === hovered ? 0.2 : 0
      for (const floor of room.floors) {
        const mats = Array.isArray(floor.material) ? floor.material : [floor.material]
        for (const m of mats) {
          if (!('color' in m) || !(m.color instanceof THREE.Color)) continue
          const base = ((m.userData.baseColor as THREE.Color | undefined) ??= m.color.clone())
          m.color.copy(base).lerp(HIGHLIGHT, tint)
        }
      }
    }
    if (canvasRef.current) canvasRef.current.style.cursor = hovered ? 'pointer' : ''
    sceneRef.current?.requestRender()
  }, [rooms, selected, hovered])

  // Étiquettes des pièces : suivent la caméra ; celles qui se chevauchent s'effacent.
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const place = () => {
      const on = tags && !roofShown && scene.elevation >= 0.4
      const placed: number[][] = []
      const order = selected
        ? [...rooms.filter((r) => r.id === selected), ...rooms.filter((r) => r.id !== selected)]
        : rooms
      for (const room of order) {
        const el = labelRefs.current.get(room.id)
        if (!el) continue
        const p = on ? scene.project(room.label) : undefined
        if (!p) {
          el.style.display = 'none'
          continue
        }
        el.style.display = ''
        const w = el.offsetWidth / 2 + 3
        const h = el.offsetHeight / 2 + 3
        const b = [p.x - w, p.y - h, p.x + w, p.y + h]
        if (!w || placed.some((q) => !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]))) {
          el.style.display = 'none'
          continue
        }
        placed.push(b)
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`
      }
    }
    const off = scene.addRenderListener(place)
    scene.requestRender()
    return () => {
      off()
    }
  }, [rooms, tags, roofShown, selected])

  const setSettings = (doc: DocumentItem, settings: SceneSettings) => void update(doc.id, { scene: settings })

  const importFiles = (list: FileList | null) => {
    const files = Array.from(list ?? [])
    const models = files.filter((f) => MODEL_3D.test(f.name))
    const others = files.filter((f) => !MODEL_3D.test(f.name))
    void (async () => {
      if (models.length) await add(models, { category: 'plans3d' })
      if (others.length) await add(others, { category: 'plans' })
    })()
  }

  const viewed = items?.find((d) => d.id === viewedId)

  return (
    <>
      {viewed && (
        <DocumentViewer
          key={viewed.id}
          doc={viewed}
          onClose={() => onOpen(undefined)}
          onUpdate={(changes) => void update(viewed.id, changes)}
          onRemove={() => {
            onOpen(undefined)
            void remove(viewed)
          }}
        />
      )}
      <div className="viewer3d" hidden={!!viewed}>
        <div className="page-header">
          <h2>Plans 2D et 3D</h2>
          <div className="header-actions">
            <button className="primary" onClick={() => fileInput.current?.click()}>
              + Fichier
            </button>
            <button onClick={() => setLinkForm(true)}>+ Lien</button>
          </div>
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              importFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </div>

        {error && (
          <p className="error" role="alert">
            {error} <button onClick={clearError}>OK</button>
          </p>
        )}

        {layers.length > 0 && (
          <Dashboard label="Tableau de bord des plans">
            <KpiRow>
              <Kpi icon="📐" label="Plans" value={layers.length} hint={`${shown.length} maquette${shown.length > 1 ? 's' : ''} affichée${shown.length > 1 ? 's' : ''} en 3D`} />
              <Kpi
                icon="🧊"
                label="Maquettes 3D"
                value={layers.filter((l) => l.kind === 'ifc' || l.kind === 'gltf' || l.kind === 'obj').length}
                hint="IFC, glTF, OBJ"
              />
              <Kpi icon="🗺️" label="Plans 2D" value={layers.filter((l) => l.kind === 'plan2d').length} hint="PDF et images posés au sol" />
              {rooms.length > 0 ? (
                <Kpi
                  icon="🏠"
                  label="Surface habitable"
                  tone="accent"
                  value={`${Math.round(
                    shown.reduce((sum, { layer }) => sum + (layer.totalArea ?? (layer.rooms ?? []).reduce((a, r) => a + r.area, 0)), 0),
                  )} m²`}
                  hint={`${rooms.length} pièce${rooms.length > 1 ? 's' : ''}`}
                />
              ) : (
                <Kpi
                  icon="🔗"
                  label="Autres"
                  value={layers.filter((l) => NOT_IN_SCENE.includes(l.kind)).length}
                  hint="liens et fichiers sans aperçu 3D"
                />
              )}
            </KpiRow>
          </Dashboard>
        )}

        {linkForm && (
          <AddPlanFromLink
            onCancel={() => setLinkForm(false)}
            onFile={async (file) => {
              await add([file], { category: MODEL_3D.test(file.name) ? 'plans3d' : 'plans' })
              setLinkForm(false)
            }}
            onLink={async (link) => {
              await addLink({ ...link, category: 'plans3d' })
              setLinkForm(false)
            }}
          />
        )}

        <div className="viewer3d-toolbar">
          <strong>Vue 3D</strong>
          <button
            onClick={() => {
              const scene = sceneRef.current
              if (!scene) return
              if (shown.length) goView('persp')
              else scene.frameAll([...objectsRef.current.values()])
            }}
          >
            ⤢ Tout voir
          </button>
        </div>

        <div className="canvas-wrap">
          <canvas ref={canvasRef} className="canvas3d" aria-label="Vue 3D" />
          <div className="room-tags" aria-hidden="true">
            {rooms.map((r) => (
              <div
                key={r.id}
                ref={(el) => {
                  if (el) labelRefs.current.set(r.id, el)
                  else labelRefs.current.delete(r.id)
                }}
                className={'room-tag' + (r.id === selected ? ' on' : '') + (r.area < 5 ? ' small' : '')}
                style={{ display: 'none' }}
              >
                <b>{r.name}</b>
                <span>{area(r.area)}</span>
              </div>
            ))}
          </div>
          {shown.length > 0 && (
            <div className="view-buttons" role="group" aria-label="Points de vue">
              {VIEW_BUTTONS.map((v) => (
                <button key={v.name} type="button" aria-pressed={activeView === v.name} onClick={() => goView(v.name)}>
                  {v.label}
                </button>
              ))}
            </div>
          )}
          {layers.length === 0 && items && (
            <div className="canvas-empty">
              <p>Aucun plan pour l'instant.</p>
              <p className="muted">
                Ajoutez une maquette 3D (IFC, glTF, OBJ) ou un plan PDF, depuis un fichier ou un lien : il apparaîtra
                ici automatiquement.
              </p>
            </div>
          )}
        </div>
        <p className="muted">
          Un doigt pour tourner, deux pour zoomer et déplacer. À la souris : clic gauche, molette, clic droit.
          {rooms.length > 0 && ' Touchez une pièce pour la cadrer.'}
        </p>

        {shown.length > 0 && (
          <div className="maquette-panel">
            <section className="maquette-block">
              <h3>Affichage</h3>
              <div className="switches">
                {canCut && (
                  <label>
                    <span>Murs coupés à 1 m</span>
                    <input type="checkbox" role="switch" checked={cut} onChange={(e) => setCut(e.target.checked)} />
                  </label>
                )}
                {hasFurniture && (
                  <label>
                    <span>Mobilier</span>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={groupShown('mobilier')}
                      onChange={(e) => setGroupEverywhere('mobilier', e.target.checked)}
                    />
                  </label>
                )}
                {rooms.length > 0 && (
                  <label>
                    <span>Noms et surfaces</span>
                    <input type="checkbox" role="switch" checked={tags} onChange={(e) => setTags(e.target.checked)} />
                  </label>
                )}
                {hasRoof && (
                  <label>
                    <span>Toiture{cut && <small className="muted"> (enlevée pendant la coupe)</small>}</span>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={roofShown}
                      disabled={cut}
                      onChange={(e) => setGroupEverywhere('toiture', e.target.checked)}
                    />
                  </label>
                )}
                <label>
                  <span>Rotation automatique</span>
                  <input type="checkbox" role="switch" checked={spin} onChange={(e) => setSpin(e.target.checked)} />
                </label>
              </div>
            </section>

            {rooms.length > 0 && (
              <RoomsPanel
                rooms={rooms}
                shown={shown}
                selected={selected}
                onFocus={focusRoom}
                onHover={setHovered}
                onAll={() => goView('persp')}
              />
            )}
          </div>
        )}

        <h3 className="layers-title">Tous les plans</h3>
        <p className="muted">Cochez les plans à afficher dans la vue 3D.</p>
        <ul className="layers">
          {layers.map(({ doc, kind }) => {
            const settings = sceneSettings(doc)
            const state = states[doc.id]
            const layer = state?.status === 'ready' ? state.layer : undefined
            const hasDetails = kind === 'plan2d' || (layer && (layer.types.length > 0 || layer.storeys.length > 1))
            return (
              <li key={doc.id} className="layer">
                <div className="layer-row">
                  <label className="layer-check">
                    <input
                      type="checkbox"
                      checked={settings.visible && !NOT_IN_SCENE.includes(kind)}
                      disabled={NOT_IN_SCENE.includes(kind)}
                      aria-label={`Afficher ${doc.name} en 3D`}
                      onChange={(e) => setSettings(doc, { ...settings, visible: e.target.checked })}
                    />
                    <span className="doc-text">
                      <span className="doc-name">{doc.name}</span>
                      <span className="muted">
                        {KIND_LABEL[kind]} · {categoryLabel(doc.category)}
                        {state?.status === 'loading' && ' · chargement…'}
                        {state?.status === 'error' && ` · erreur : ${state.message}`}
                      </span>
                    </span>
                  </label>
                  {kind === 'external' && doc.url ? (
                    <a className="button icon-button" href={doc.url} target="_blank" rel="noreferrer noopener">
                      Ouvrir ↗
                    </a>
                  ) : (
                    <button className="icon-button" onClick={() => onOpen(doc.id)}>
                      Ouvrir
                    </button>
                  )}
                  {hasDetails && (
                    <button
                      className="icon-button"
                      aria-expanded={openId === doc.id}
                      onClick={() => setOpenId(openId === doc.id ? undefined : doc.id)}
                    >
                      {openId === doc.id ? 'Fermer' : 'Détails'}
                    </button>
                  )}
                  <DeleteButton label={doc.name} onConfirm={() => void remove(doc)} />
                </div>
                {kind === 'unsupported' && (
                  <p className="muted layer-note">
                    Ce format ne peut pas être affiché dans le navigateur. Demandez un export IFC, glTF (.glb) ou OBJ.
                  </p>
                )}
                {kind === 'external' && (
                  <p className="muted layer-note">
                    Plan ou visite 3D hébergé sur un autre site : il s'ouvre à part, sans apparaître dans la vue 3D.
                  </p>
                )}
                {openId === doc.id && kind === 'plan2d' && (
                  <div className="layer-details">
                    <label>
                      Largeur réelle du plan (m){' '}
                      <input
                        type="number"
                        min={1}
                        max={500}
                        step={0.1}
                        defaultValue={settings.widthM}
                        onBlur={(e) => {
                          const widthM = Number(e.target.value)
                          if (widthM > 0) setSettings(doc, { ...settings, widthM })
                        }}
                      />
                    </label>
                    <p className="muted">
                      Largeur de toute la feuille. L'étalonnage précis sur une cote connue arrivera avec l'outil de
                      mesure.
                    </p>
                  </div>
                )}
                {openId === doc.id && layer && layer.types.length > 0 && (
                  <div className="layer-details">
                    <fieldset>
                      <legend>Éléments</legend>
                      {layer.types.map((g) => (
                        <label key={g.key}>
                          <input
                            type="checkbox"
                            checked={!settings.hiddenGroups.includes(`type:${g.key}`)}
                            onChange={() => setSettings(doc, toggleGroup(settings, `type:${g.key}`))}
                          />{' '}
                          {g.label} <span className="muted">({g.count})</span>
                        </label>
                      ))}
                    </fieldset>
                    {layer.storeys.length > 1 && (
                      <fieldset>
                        <legend>Niveaux</legend>
                        {layer.storeys.map((g) => (
                          <label key={g.key}>
                            <input
                              type="checkbox"
                              checked={!settings.hiddenGroups.includes(`niveau:${g.key}`)}
                              onChange={() => setSettings(doc, toggleGroup(settings, `niveau:${g.key}`))}
                            />{' '}
                            {g.label} <span className="muted">({g.count})</span>
                          </label>
                        ))}
                      </fieldset>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}

interface RoomsPanelProps {
  rooms: PlacedRoom[]
  shown: { layer: LoadedLayer }[]
  selected?: string
  onFocus(id: string): void
  onHover(id: string | undefined): void
  onAll(): void
}

function RoomsPanel({ rooms, shown, selected, onFocus, onHover, onAll }: RoomsPanelProps) {
  const total = shown.reduce(
    (sum, { layer }) => sum + (layer.totalArea ?? (layer.rooms ?? []).reduce((a, r) => a + r.area, 0)),
    0,
  )
  const { bedrooms, bathrooms } = countRooms(rooms)
  const floors = [...new Map(rooms.filter((r) => r.floorLabel).map((r) => [r.floorLabel!, r.color])).entries()]
  return (
    <section className="maquette-block">
      <div className="kpis">
        <div>
          <b>{Math.round(total)} m²</b>
          <small>habitables</small>
        </div>
        {bedrooms > 0 && (
          <div>
            <b>{bedrooms}</b>
            <small>{bedrooms > 1 ? 'chambres' : 'chambre'}</small>
          </div>
        )}
        {bathrooms > 0 && (
          <div>
            <b>{bathrooms}</b>
            <small>{bathrooms > 1 ? 'salles de bains' : 'salle de bains'}</small>
          </div>
        )}
      </div>
      <div className="rooms-head">
        <h3>Pièces</h3>
        <button type="button" onClick={onAll}>
          Tout voir
        </button>
      </div>
      <ul className="rooms" onPointerLeave={() => onHover(undefined)}>
        {rooms.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              aria-current={r.id === selected}
              onClick={() => onFocus(r.id)}
              onPointerEnter={() => onHover(r.id)}
              onFocus={() => onHover(r.id)}
              onBlur={() => onHover(undefined)}
            >
              <i style={{ background: r.color }} />
              <span>
                <b>{r.name}</b>
                {r.description && <small>{r.description}</small>}
              </span>
              <em>{area(r.area)}</em>
            </button>
          </li>
        ))}
      </ul>
      {floors.length > 0 && (
        <div className="floor-legend">
          {floors.map(([label, color]) => (
            <span key={label}>
              <i style={{ background: color }} />
              {label}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
