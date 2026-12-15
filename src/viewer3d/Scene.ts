import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CUT_PLANE } from './maquette'

export type ViewName = 'persp' | 'top' | 'front' | 'garden'

/**
 * Points de vue prédéfinis, en coordonnées sphériques autour du centre de la maison :
 * az = angle autour de la verticale (0 = depuis la façade sud, côté +Z), el = hauteur,
 * k = distance en diagonales de la maison, t = décalage de la cible (en diagonales).
 */
const VIEWS: Record<ViewName, { az: number; el: number; k: number; t: [number, number, number] }> = {
  persp: { az: 0.3, el: 0.98, k: 1.25, t: [0, 0, 0.03] },
  top: { az: 0, el: Math.PI / 2 - 0.001, k: 1.2, t: [0, 0, 0] },
  front: { az: -0.18, el: 0.15, k: 1.0, t: [0, 0.08, 0] },
  garden: { az: 0.95, el: 0.3, k: 0.9, t: [0.16, 0.05, -0.08] },
}

interface Pose {
  az: number
  el: number
  dist: number
  target: THREE.Vector3
}

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)

/** Scène three.js qui ne se redessine que quand quelque chose change (économise la batterie). */
export class Scene3D {
  readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 0.05, 5000)
  private readonly renderer: THREE.WebGLRenderer
  private readonly controls: OrbitControls
  private readonly resizeObserver: ResizeObserver
  private readonly sun: THREE.DirectionalLight
  private readonly grid: THREE.GridHelper
  private frame = 0
  private readonly canvas: HTMLCanvasElement
  private anim?: { from: Pose; to: Pose; start: number; ms: number }
  private focusBox = new THREE.Box3()
  private readonly listeners = new Set<() => void>()
  private readonly reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  private down?: { x: number; y: number }
  /** Clic ou toucher sans déplacement : objet visé (ou rien). */
  onPick?: (object: THREE.Object3D | undefined) => void
  /** Survol à la souris. */
  onHover?: (object: THREE.Object3D | undefined) => void
  /** L'utilisateur a bougé la caméra lui-même. */
  onUserMove?: () => void

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.localClippingEnabled = true
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.scene.background = new THREE.Color(0xeef2f4)

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xa89f94, 1.9))
    this.sun = new THREE.DirectionalLight(0xffffff, 2.1)
    this.sun.position.set(12, 40, 17)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0005
    this.sun.shadow.normalBias = 0.04
    this.scene.add(this.sun, this.sun.target)
    this.grid = new THREE.GridHelper(200, 200, 0xd2c6bb, 0xe4dcd3)
    this.grid.position.y = -0.001
    this.scene.add(this.grid)

    this.camera.position.set(20, 18, 20)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.screenSpacePanning = true
    this.controls.autoRotateSpeed = 1.2
    this.controls.addEventListener('change', () => this.requestRender())
    this.controls.addEventListener('start', () => {
      this.anim = undefined
      this.onUserMove?.()
    })

    canvas.addEventListener('pointerdown', this.handleDown)
    canvas.addEventListener('pointerup', this.handleUp)
    canvas.addEventListener('pointermove', this.handleMove)
    canvas.addEventListener('pointerleave', this.handleLeave)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(canvas)
    this.resize()
  }

  private handleDown = (e: PointerEvent) => {
    this.down = e.isPrimary ? { x: e.clientX, y: e.clientY } : undefined
  }

  private handleUp = (e: PointerEvent) => {
    const d = this.down
    this.down = undefined
    if (!d || Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 6) return
    this.onPick?.(this.pick(e.clientX, e.clientY))
  }

  private hoverFrame = 0
  private handleMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.buttons || !this.onHover || this.hoverFrame) return
    const { clientX, clientY } = e
    this.hoverFrame = requestAnimationFrame(() => {
      this.hoverFrame = 0
      const hit = this.pick(clientX, clientY)
      this.onHover?.(hit)
    })
  }

  private handleLeave = () => this.onHover?.(undefined)

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.requestRender()
  }

  requestRender() {
    if (this.frame) return
    this.frame = requestAnimationFrame((t) => {
      this.frame = 0
      let more = false
      if (this.anim) {
        const { start, ms } = this.anim
        const k = this.reduceMotion || ms <= 0 ? 1 : Math.min(1, Math.max(0, (t - start) / ms))
        this.applyPose(this.lerpPose(this.anim.from, this.anim.to, ease(k)))
        if (k < 1) more = true
        else this.anim = undefined
      }
      // L'amortissement de la rotation demande quelques images de plus.
      if (this.controls.update() || this.controls.autoRotate) more = true
      this.renderer.render(this.scene, this.camera)
      for (const fn of this.listeners) fn()
      if (more) this.requestRender()
    })
  }

  /** Appelé après chaque image (pour placer les étiquettes). */
  addRenderListener(fn: () => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  /** Position à l'écran (en pixels CSS dans le canevas) d'un point de la scène. */
  project(p: THREE.Vector3): { x: number; y: number } | undefined {
    const v = p.clone().project(this.camera)
    if (v.z > 1 || v.z < -1) return undefined
    return { x: ((v.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - v.y) / 2) * this.canvas.clientHeight }
  }

  /** Hauteur de la caméra au-dessus de l'horizon, en radians. */
  get elevation(): number {
    const offset = this.camera.position.clone().sub(this.controls.target)
    return Math.asin(Math.max(-1, Math.min(1, offset.y / (offset.length() || 1))))
  }

  /** Objet visible sous le pointeur (en ignorant ce qui est masqué ou coupé). */
  pick(clientX: number, clientY: number): THREE.Object3D | undefined {
    const rect = this.canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    )
    const ray = new THREE.Raycaster()
    ray.setFromCamera(ndc, this.camera)
    const cut = CUT_PLANE.constant
    for (const hit of ray.intersectObjects(this.scene.children, true)) {
      const o = hit.object
      if (o === this.grid || !(o instanceof THREE.Mesh)) continue
      let visible = true
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) visible = false
      if (!visible) continue
      if (o.userData.cuttable && hit.point.y > cut) continue
      return o
    }
    return undefined
  }

  private poseNow(): Pose {
    const target = this.controls.target.clone()
    const offset = this.camera.position.clone().sub(target)
    const dist = offset.length()
    return { az: Math.atan2(offset.x, offset.z), el: Math.asin(offset.y / (dist || 1)), dist, target }
  }

  private lerpPose(a: Pose, b: Pose, k: number): Pose {
    const da = ((((b.az - a.az) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI
    return {
      az: a.az + da * k,
      el: a.el + (b.el - a.el) * k,
      dist: a.dist + (b.dist - a.dist) * k,
      target: a.target.clone().lerp(b.target, k),
    }
  }

  private applyPose(p: Pose) {
    const ce = Math.cos(p.el)
    this.controls.target.copy(p.target)
    const dir = new THREE.Vector3(ce * Math.sin(p.az), Math.sin(p.el), ce * Math.cos(p.az))
    this.camera.position.copy(p.target).add(dir.multiplyScalar(p.dist))
    this.camera.lookAt(p.target)
  }

  private flyTo(to: Pose, ms = 850) {
    this.anim = { from: this.poseNow(), to, start: performance.now(), ms }
    this.requestRender()
  }

  /** Distance pour qu'une taille donnée tienne dans l'image, quel que soit le format de l'écran. */
  private fitDistance(size: number) {
    const fov = THREE.MathUtils.degToRad(this.camera.fov) / 2
    const aspectFix = Math.max(1, 0.9 / (this.camera.aspect || 1.5))
    return ((size * 0.5) / Math.tan(fov)) * aspectFix
  }

  private setRange(box: THREE.Box3) {
    const size = box.getSize(new THREE.Vector3()).length() || 10
    this.camera.near = Math.max(0.01, size / 400)
    this.camera.far = size * 40
    this.camera.updateProjectionMatrix()
    this.controls.maxDistance = size * 6
  }

  /**
   * Cadre la maison : box = partie principale (murs, sols), all = tout ce qui est visible,
   * pour régler les ombres et le sol.
   */
  setFocus(box: THREE.Box3, all: THREE.Box3) {
    if (box.isEmpty()) return
    this.focusBox = box.clone()
    this.setRange(all.isEmpty() ? box : all)
    // Le soleil suit la maquette ; la zone d'ombre couvre tout ce qui est visible.
    const scope = all.isEmpty() ? box : all
    const center = scope.getCenter(new THREE.Vector3())
    const radius = scope.getSize(new THREE.Vector3()).length() / 2 || 10
    this.sun.target.position.copy(center)
    this.sun.position.copy(center).add(new THREE.Vector3(0.25, 1, 0.35).normalize().multiplyScalar(radius * 2))
    const cam = this.sun.shadow.camera
    cam.left = cam.bottom = -radius
    cam.right = cam.top = radius
    cam.near = 0.1
    cam.far = radius * 4
    cam.updateProjectionMatrix()
    this.grid.position.y = scope.min.y - 0.01
    this.requestRender()
  }

  /** Va à un point de vue prédéfini (perspective, dessus, façade, jardin). */
  view(name: ViewName, animate = true) {
    if (this.focusBox.isEmpty()) return
    const v = VIEWS[name]
    const size = this.focusBox.getSize(new THREE.Vector3())
    const diag = size.length()
    const target = this.focusBox.getCenter(new THREE.Vector3())
    target.y = this.focusBox.min.y
    target.add(new THREE.Vector3(...v.t).multiplyScalar(diag))
    this.flyTo({ az: v.az, el: v.el, dist: this.fitDistance(diag) * v.k, target }, animate ? 850 : 0)
  }

  /** Cadre une pièce, vue d'en haut en biais. */
  focusOn(box: THREE.Box3) {
    if (box.isEmpty()) return
    const size = box.getSize(new THREE.Vector3())
    const target = box.getCenter(new THREE.Vector3())
    target.y = box.min.y + 0.3
    const span = Math.max(size.x, size.z) * 1.25 + 4
    this.flyTo({ az: 0.34, el: 0.95, dist: this.fitDistance(span) * 1.5, target })
  }

  /** Cadre la caméra sur tout ce qui est visible. */
  frameAll(objects: THREE.Object3D[]) {
    const box = new THREE.Box3()
    for (const o of objects) if (o.visible) box.expandByObject(o, true)
    if (box.isEmpty()) return
    this.setRange(box)
    const size = box.getSize(new THREE.Vector3()).length()
    this.flyTo({ az: 0.66, el: 0.58, dist: this.fitDistance(size), target: box.getCenter(new THREE.Vector3()) }, 0)
  }

  /** Le quadrillage ne sert que quand la maquette n'a pas son propre terrain. */
  setGrid(visible: boolean) {
    this.grid.visible = visible
    this.requestRender()
  }

  setAutoRotate(on: boolean) {
    this.controls.autoRotate = on && !this.reduceMotion
    this.requestRender()
  }

  /**
   * Coupe les murs à une hauteur donnée (undefined = murs entiers). Les doublures sombres
   * n'apparaissent que pendant la coupe.
   */
  setCut(height: number | undefined) {
    CUT_PLANE.constant = height ?? Infinity
    this.scene.traverse((o) => {
      if (o.userData.cutCap) o.visible = height !== undefined
    })
    this.requestRender()
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    cancelAnimationFrame(this.hoverFrame)
    CUT_PLANE.constant = Infinity
    this.listeners.clear()
    this.canvas.removeEventListener('pointerdown', this.handleDown)
    this.canvas.removeEventListener('pointerup', this.handleUp)
    this.canvas.removeEventListener('pointermove', this.handleMove)
    this.canvas.removeEventListener('pointerleave', this.handleLeave)
    this.resizeObserver.disconnect()
    this.controls.dispose()
    this.renderer.dispose()
  }
}
