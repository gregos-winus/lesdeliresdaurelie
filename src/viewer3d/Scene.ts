import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

/** Scène three.js qui ne se redessine que quand quelque chose change (économise la batterie). */
export class Scene3D {
  readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.05, 5000)
  private readonly renderer: THREE.WebGLRenderer
  private readonly controls: OrbitControls
  private readonly resizeObserver: ResizeObserver
  private frame = 0
  private readonly canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.scene.background = new THREE.Color(0xf3eee8)

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb8a99a, 2.2))
    const sun = new THREE.DirectionalLight(0xffffff, 1.6)
    sun.position.set(30, 50, 20)
    this.scene.add(sun)
    const grid = new THREE.GridHelper(200, 200, 0xd2c6bb, 0xe4dcd3)
    grid.position.y = -0.001
    this.scene.add(grid)

    this.camera.position.set(20, 18, 20)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.screenSpacePanning = true
    this.controls.addEventListener('change', () => this.requestRender())

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(canvas)
    this.resize()
  }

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
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      // L'amortissement de la rotation demande quelques images de plus.
      if (this.controls.update()) this.requestRender()
      this.renderer.render(this.scene, this.camera)
    })
  }

  /** Cadre la caméra sur tout ce qui est visible. */
  frameAll(objects: THREE.Object3D[]) {
    const box = new THREE.Box3()
    for (const o of objects) if (o.visible) box.expandByObject(o, true)
    if (box.isEmpty()) return
    const size = box.getSize(new THREE.Vector3()).length()
    const center = box.getCenter(new THREE.Vector3())
    this.controls.target.copy(center)
    this.camera.position.copy(center).add(new THREE.Vector3(0.7, 0.6, 0.9).normalize().multiplyScalar(size * 1.1))
    this.camera.near = Math.max(0.01, size / 1000)
    this.camera.far = size * 20
    this.camera.updateProjectionMatrix()
    this.controls.update()
    this.requestRender()
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.controls.dispose()
    this.renderer.dispose()
  }
}
