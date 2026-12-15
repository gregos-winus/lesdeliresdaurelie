import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { IFCBUILDINGSTOREY, IFCRELAGGREGATES, IFCRELCONTAINEDINSPATIALSTRUCTURE, IfcAPI } from 'web-ifc'
import wasmUrl from 'web-ifc/web-ifc.wasm?url'
import { analyzeGltf, enableShadows, prepareCut, type RoomInfo } from './maquette'
import { ifcGroupLabel, ifcGroupOf, type LayerKind } from './model'

export interface GroupCount {
  key: string
  label: string
  count: number
}

export interface LoadedLayer {
  object: THREE.Object3D
  /** Pour un IFC : éléments par type et par niveau. Vide pour les autres formats. */
  types: GroupCount[]
  storeys: GroupCount[]
  /** Rapport hauteur / largeur d'un plan 2D. */
  aspect?: number
  /** Pièces reconnues dans une maquette glTF structurée. */
  rooms?: RoomInfo[]
  /** Surface habitable annoncée par la maquette, en m². */
  totalArea?: number
}

let ifcApi: Promise<IfcAPI> | undefined

function getIfcApi(): Promise<IfcAPI> {
  ifcApi ??= (async () => {
    const api = new IfcAPI()
    await api.Init((path) => (path.endsWith('.wasm') ? wasmUrl : path), true)
    return api
  })()
  return ifcApi
}

function count(map: Map<string, GroupCount>, key: string, label: string) {
  const g = map.get(key)
  if (g) g.count++
  else map.set(key, { key, label, count: 1 })
}

/** Texte IFC : décode les caractères accentués écrits « \X2\00E9\X0\ ». */
function ifcText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  return value
    .replace(/\\X2\\([0-9A-F]+)\\X0\\/gi, (_, hex: string) =>
      String.fromCharCode(...(hex.match(/.{4}/g) ?? []).map((h) => parseInt(h, 16))),
    )
    .replace(/\\S\\(.)/g, (_, c: string) => String.fromCharCode(c.charCodeAt(0) + 128))
}

async function loadIfc(blob: Blob): Promise<LoadedLayer> {
  const api = await getIfcApi()
  const modelID = api.OpenModel(new Uint8Array(await blob.arrayBuffer()), { COORDINATE_TO_ORIGIN: true })
  try {
    // Niveau de chaque élément.
    const storeyOf = new Map<number, string>()
    const storeyIds = api.GetLineIDsWithType(modelID, IFCBUILDINGSTOREY)
    const storeyName = new Map<number, string>()
    for (let i = 0; i < storeyIds.size(); i++) {
      const id = storeyIds.get(i)
      const line = api.GetLine(modelID, id)
      storeyName.set(id, ifcText(line.Name?.value) ?? `Niveau ${i + 1}`)
    }
    const rels = api.GetLineIDsWithType(modelID, IFCRELCONTAINEDINSPATIALSTRUCTURE)
    for (let i = 0; i < rels.size(); i++) {
      const rel = api.GetLine(modelID, rels.get(i))
      const name = storeyName.get(rel.RelatingStructure?.value)
      if (!name) continue
      for (const el of rel.RelatedElements ?? []) storeyOf.set(el.value, name)
    }
    // Les éléments composés (escalier, toiture…) transmettent leur niveau à leurs parties.
    const aggs = api.GetLineIDsWithType(modelID, IFCRELAGGREGATES)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < aggs.size(); i++) {
        const rel = api.GetLine(modelID, aggs.get(i))
        const name = storeyOf.get(rel.RelatingObject?.value) ?? storeyName.get(rel.RelatingObject?.value)
        if (!name) continue
        for (const el of rel.RelatedObjects ?? []) if (!storeyOf.has(el.value)) storeyOf.set(el.value, name)
      }
    }

    // Les toitures sont souvent faites de dalles : on les range dans « Toiture ».
    const roofParts = new Set<number>()
    for (let i = 0; i < aggs.size(); i++) {
      const rel = api.GetLine(modelID, aggs.get(i))
      const parent = rel.RelatingObject?.value
      if (parent && api.GetNameFromTypeCode(api.GetLineType(modelID, parent)).toUpperCase() === 'IFCROOF') {
        for (const el of rel.RelatedObjects ?? []) roofParts.add(el.value)
      }
    }

    const root = new THREE.Group()
    const materials = new Map<string, THREE.MeshLambertMaterial>()
    const types = new Map<string, GroupCount>()
    const storeys = new Map<string, GroupCount>()

    api.StreamAllMeshes(modelID, (mesh) => {
      const typeName = api.GetNameFromTypeCode(api.GetLineType(modelID, mesh.expressID))
      let group = ifcGroupOf(typeName)
      if (group.key === 'dalles') {
        const isRoof =
          roofParts.has(mesh.expressID) || api.GetLine(modelID, mesh.expressID).PredefinedType?.value === 'ROOF'
        if (isRoof) group = { key: 'toiture', label: ifcGroupLabel('toiture') }
      }
      const storey = storeyOf.get(mesh.expressID) ?? 'Sans niveau'
      const element = new THREE.Group()
      element.userData = { type: group.key, storey }
      const geoms = mesh.geometries
      for (let i = 0; i < geoms.size(); i++) {
        const placed = geoms.get(i)
        if (placed.geomType !== 0) continue
        const g = api.GetGeometry(modelID, placed.geometryExpressID)
        const verts = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize())
        const index = api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize())
        g.delete()
        const positions = new Float32Array(verts.length / 2)
        const normals = new Float32Array(verts.length / 2)
        for (let v = 0, k = 0; v < verts.length; v += 6, k += 3) {
          positions[k] = verts[v]
          positions[k + 1] = verts[v + 1]
          positions[k + 2] = verts[v + 2]
          normals[k] = verts[v + 3]
          normals[k + 1] = verts[v + 4]
          normals[k + 2] = verts[v + 5]
        }
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
        geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
        geometry.setIndex(new THREE.BufferAttribute(index, 1))
        geometry.applyMatrix4(new THREE.Matrix4().fromArray(placed.flatTransformation))

        const { x, y, z, w } = placed.color
        const key = `${x},${y},${z},${w}`
        let material = materials.get(key)
        if (!material) {
          material = new THREE.MeshLambertMaterial({
            color: new THREE.Color(x, y, z),
            transparent: w < 1,
            opacity: w,
            side: THREE.DoubleSide,
            depthWrite: w >= 1,
          })
          materials.set(key, material)
        }
        element.add(new THREE.Mesh(geometry, material))
      }
      if (element.children.length) {
        root.add(element)
        count(types, group.key, group.label)
        count(storeys, storey, storey)
      }
    })
    prepareCut(root)
    enableShadows(root)
    return { object: root, types: [...types.values()], storeys: [...storeys.values()] }
  } finally {
    api.CloseModel(modelID)
  }
}

async function loadGltf(blob: Blob): Promise<LoadedLayer> {
  const gltf = await new GLTFLoader().parseAsync(await blob.arrayBuffer(), '')
  const { types, rooms, totalArea } = analyzeGltf(gltf.scene)
  prepareCut(gltf.scene)
  enableShadows(gltf.scene)
  return { object: gltf.scene, types, storeys: [], rooms, totalArea }
}

async function loadObj(blob: Blob): Promise<LoadedLayer> {
  const object = new OBJLoader().parse(await blob.text())
  object.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o.material instanceof Array) && o.material.name === '') {
      o.material = new THREE.MeshLambertMaterial({ color: 0xd8cfc4, side: THREE.DoubleSide })
    }
  })
  enableShadows(object)
  return { object, types: [], storeys: [] }
}

async function planCanvas(blob: Blob, isPdf: boolean): Promise<HTMLCanvasElement | ImageBitmap> {
  if (!isPdf) return createImageBitmap(blob)
  const { getDocument } = await import('../documents/pdfjs')
  const task = getDocument({ data: new Uint8Array(await blob.arrayBuffer()) })
  try {
    const page = await (await task.promise).getPage(1)
    const base = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: Math.min(4, 2048 / base.width) })
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    await page.render({ canvas, viewport, background: 'white' }).promise
    return canvas
  } finally {
    void task.destroy()
  }
}

/** Plan 2D posé au sol, 1 unité = 1 mètre ; largeur de 1 m, mise à l'échelle ensuite. */
async function loadPlan2d(blob: Blob, isPdf: boolean): Promise<LoadedLayer> {
  const source = await planCanvas(blob, isPdf)
  const texture = new THREE.Texture(source)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  const aspect = source.height / source.width
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(1, aspect),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }),
  )
  plane.rotation.x = -Math.PI / 2
  // Origine dans le coin du plan, pour aligner facilement plusieurs plans côte à côte.
  plane.position.set(0.5, 0.002, aspect / 2)
  const holder = new THREE.Group()
  holder.add(plane)
  return { object: holder, types: [], storeys: [], aspect }
}

export function loadLayer(kind: LayerKind, blob: Blob, mimeType: string): Promise<LoadedLayer> {
  switch (kind) {
    case 'ifc':
      return loadIfc(blob)
    case 'gltf':
      return loadGltf(blob)
    case 'obj':
      return loadObj(blob)
    case 'plan2d':
      return loadPlan2d(blob, mimeType === 'application/pdf' || !mimeType.startsWith('image/'))
    default:
      return Promise.reject(new Error('Format non pris en charge'))
  }
}
