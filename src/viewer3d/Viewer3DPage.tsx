import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { categoryLabel, type DocumentItem, type SceneSettings } from '../documents/model'
import { getDocumentFile, useDocuments } from '../documents/store'
import { loadLayer, type LoadedLayer } from './loaders'
import { layerKind, sceneSettings, toggleGroup, type LayerKind } from './model'
import { Scene3D } from './Scene'

type LoadState = { status: 'loading' } | { status: 'ready'; layer: LoadedLayer } | { status: 'error'; message: string }

const KIND_LABEL: Record<LayerKind, string> = {
  ifc: 'Maquette IFC',
  gltf: 'Modèle glTF',
  obj: 'Modèle OBJ',
  plan2d: 'Plan 2D posé au sol',
  unsupported: 'Format non lisible',
}

const PLAN_GAP_M = 2

function applyVisibility(object: THREE.Object3D, settings: SceneSettings) {
  object.visible = settings.visible
  object.traverse((o) => {
    const { type, storey } = o.userData as { type?: string; storey?: string }
    if (type !== undefined) {
      o.visible = !settings.hiddenGroups.includes(`type:${type}`) && !settings.hiddenGroups.includes(`niveau:${storey}`)
    }
  })
}

export default function Viewer3DPage() {
  const { items, update } = useDocuments()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Scene3D | undefined>(undefined)
  const objectsRef = useRef(new Map<string, THREE.Object3D>())
  const framedRef = useRef(false)
  const [states, setStates] = useState<Record<string, LoadState>>({})
  const [openId, setOpenId] = useState<string | undefined>()

  const layers = useMemo(
    () =>
      (items ?? [])
        .map((doc) => ({ doc, kind: layerKind(doc) }))
        .filter((l): l is { doc: DocumentItem; kind: LayerKind } => l.kind !== undefined),
    [items],
  )

  useEffect(() => {
    const scene = new Scene3D(canvasRef.current!)
    sceneRef.current = scene
    const objects = objectsRef.current
    return () => {
      scene.dispose()
      objects.clear()
      sceneRef.current = undefined
    }
  }, [])

  // Charge les nouveaux fichiers visibles (une seule fois chacun).
  useEffect(() => {
    for (const { doc, kind } of layers) {
      if (kind === 'unsupported' || states[doc.id] || !sceneSettings(doc).visible) continue
      setStates((s) => ({ ...s, [doc.id]: { status: 'loading' } }))
      void (async () => {
        try {
          const blob = await getDocumentFile(doc)
          if (!blob) throw new Error('Fichier introuvable')
          const layer = await loadLayer(kind, blob, doc.mimeType)
          setStates((s) => ({ ...s, [doc.id]: { status: 'ready', layer } }))
        } catch (e) {
          setStates((s) => ({ ...s, [doc.id]: { status: 'error', message: e instanceof Error ? e.message : String(e) } }))
        }
      })()
    }
  }, [layers, states])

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
      applyVisibility(object, sceneSettings(doc))
      if (kind !== 'plan2d' && object.visible) models.expandByObject(object, true)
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
    const loading = layers.some((l) => states[l.doc.id]?.status === 'loading')
    if (!framedRef.current && !loading && objects.size > 0) {
      framedRef.current = true
      scene.frameAll([...objects.values()])
    }
    scene.requestRender()
  }, [layers, states])

  const setSettings = (doc: DocumentItem, settings: SceneSettings) => void update(doc.id, { scene: settings })

  return (
    <div className="viewer3d">
      <div className="page-header">
        <h2>Visualisation 3D</h2>
        <button onClick={() => sceneRef.current?.frameAll([...objectsRef.current.values()])}>⤢ Recentrer</button>
      </div>

      <div className="canvas-wrap">
        <canvas ref={canvasRef} className="canvas3d" aria-label="Vue 3D" />
        {layers.length === 0 && items && (
          <div className="canvas-empty">
            <p>Aucun plan pour l'instant.</p>
            <p className="muted">
              Ajoutez une maquette 3D (IFC, glTF, OBJ) ou un plan PDF dans Documents : il apparaîtra ici automatiquement.
            </p>
          </div>
        )}
      </div>
      <p className="muted">Un doigt pour tourner, deux pour zoomer et déplacer. À la souris : clic gauche, molette, clic droit.</p>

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
                    checked={settings.visible && kind !== 'unsupported'}
                    disabled={kind === 'unsupported'}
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
                {hasDetails && (
                  <button
                    className="icon-button"
                    aria-expanded={openId === doc.id}
                    onClick={() => setOpenId(openId === doc.id ? undefined : doc.id)}
                  >
                    {openId === doc.id ? 'Fermer' : 'Détails'}
                  </button>
                )}
              </div>
              {kind === 'unsupported' && (
                <p className="muted layer-note">
                  Ce format ne peut pas être affiché dans le navigateur. Demandez un export IFC, glTF (.glb) ou OBJ.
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
                    Largeur de toute la feuille. L'étalonnage précis sur une cote connue arrivera avec l'outil de mesure.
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
  )
}
