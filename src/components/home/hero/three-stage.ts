/**
 * three-stage —— 头图 3D 场景的舞台封装
 *
 * 只做三件重复率最高、也最容易写错的事：
 * 1. renderer / scene / camera 的初始化与 resize（跟随容器，DPR 上限 2）
 * 2. 一个受控的 rAF 循环：只在容器可见、标签页在前台时跑；dt 上限 64ms，避免切回前台一步跳死
 * 3. 指针状态（归一化坐标 + 拖拽增量 + 是否按下），以及 click 的 NDC 坐标回调
 *
 * 各示例自己的建模、动画、射线检测都留在组件里，这里不碰。
 */
import * as THREE from 'three'

export interface StagePointer {
  /** 归一化设备坐标：-1..1，y 向上 */
  x: number
  y: number
  /** 像素坐标（相对容器左上角） */
  px: number
  py: number
  /** 指针是否停在容器内 */
  inside: boolean
  /** 是否按住（拖拽用） */
  down: boolean
  /** 自上一帧起的拖拽增量（像素） */
  dx: number
  dy: number
}

export interface StageOptions {
  fov?: number
  near?: number
  far?: number
  position?: [number, number, number]
  /** 背景色；不给就是透明 */
  background?: string | null
  /** 阴影贴图尺寸；不给就不开阴影 */
  shadowMap?: number
  /** 正交相机的高度范围（世界单位）；给了就用正交相机，等距视角靠它 */
  ortho?: number
}

export interface Stage {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera
  pointer: StagePointer
  /** 容器像素尺寸 */
  width: number
  height: number
  /** 每帧回调；dt 单位秒 */
  onFrame(cb: (dt: number, elapsed: number) => void): void
  /** 点击（pointerup 且没有明显拖拽）回调，NDC 坐标 */
  onClick(cb: (ndc: THREE.Vector2) => void): void
  dispose(): void
}

export function createStage(host: HTMLElement, options: StageOptions = {}): Stage {
  const { fov = 35, near = 0.1, far = 200, position = [0, 10, 18], background = null } = options

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: background === null })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  // 纸底大平面对高光很敏感：不开 tone mapping 时主光一强，白色方块直接过曝成一片
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.02
  if (background) renderer.setClearColor(new THREE.Color(background), 1)
  if (options.shadowMap) {
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
  }
  renderer.domElement.style.display = 'block'
  renderer.domElement.style.width = '100%'
  renderer.domElement.style.height = '100%'
  host.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  if (background) scene.background = new THREE.Color(background)

  const camera = options.ortho
    ? new THREE.OrthographicCamera(-1, 1, 1, -1, near, far)
    : new THREE.PerspectiveCamera(fov, 1, near, far)
  camera.position.set(...position)

  const pointer: StagePointer = {
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    inside: false,
    down: false,
    dx: 0,
    dy: 0,
  }

  let width = 1
  let height = 1

  const resize = () => {
    const rect = host.getBoundingClientRect()
    if (rect.width < 2 || rect.height < 2) return
    width = rect.width
    height = rect.height
    renderer.setSize(width, height, false)
    const aspect = width / height
    if (camera instanceof THREE.OrthographicCamera) {
      const half = options.ortho ?? 10
      camera.left = -half * aspect
      camera.right = half * aspect
      camera.top = half
      camera.bottom = -half
    } else {
      camera.aspect = aspect
    }
    camera.updateProjectionMatrix()
  }
  resize()

  const ro = new ResizeObserver(resize)
  ro.observe(host)

  /* ---- 指针 ---- */
  const setFromEvent = (event: PointerEvent) => {
    const rect = host.getBoundingClientRect()
    pointer.px = event.clientX - rect.left
    pointer.py = event.clientY - rect.top
    pointer.x = (pointer.px / rect.width) * 2 - 1
    pointer.y = -(pointer.py / rect.height) * 2 + 1
    pointer.inside = true
  }

  let downX = 0
  let downY = 0
  let moved = 0
  const clickHandlers: ((ndc: THREE.Vector2) => void)[] = []

  const onMove = (event: PointerEvent) => {
    const prevX = pointer.px
    const prevY = pointer.py
    setFromEvent(event)
    if (pointer.down) {
      pointer.dx += pointer.px - prevX
      pointer.dy += pointer.py - prevY
      moved += Math.abs(pointer.px - prevX) + Math.abs(pointer.py - prevY)
    }
  }
  /**
   * 拖拽一律用 window 上的监听，不用 setPointerCapture。
   * 踩过的坑：在 host 上 setPointerCapture 会立刻让 canvas 收到 pointerleave，
   * 而 pointerleave 又把 down 置回 false —— 结果就是「鼠标按住完全拖不动」。
   */
  const onDragMove = (event: PointerEvent) => {
    const prevX = pointer.px
    const prevY = pointer.py
    setFromEvent(event)
    const stepX = pointer.px - prevX
    const stepY = pointer.py - prevY
    pointer.dx += stepX
    pointer.dy += stepY
    moved += Math.abs(pointer.px - prevX) + Math.abs(pointer.py - prevY)
  }

  const onDown = (event: PointerEvent) => {
    // 只认主键 / 单指
    if (event.button !== 0 && event.pointerType === 'mouse') return
    pointer.down = true
    downX = event.clientX
    downY = event.clientY
    moved = 0
    setFromEvent(event)
    window.addEventListener('pointermove', onDragMove, { passive: true })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }
  const onUp = (event: PointerEvent) => {
    const wasDown = pointer.down
    pointer.down = false
    window.removeEventListener('pointermove', onDragMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    if (!wasDown) return
    // 位移小于 6px 才算点击：拖拽旋转之后松手不该顺便触发点击效果
    if (moved > 6 || Math.hypot(event.clientX - downX, event.clientY - downY) > 6) return
    const ndc = new THREE.Vector2(pointer.x, pointer.y)
    clickHandlers.forEach((cb) => cb(ndc))
  }
  const onLeave = () => {
    // 拖拽中指针划出边界不是「离开」：继续拖，直到松手
    if (pointer.down) return
    pointer.inside = false
  }

  host.addEventListener('pointermove', onMove)
  host.addEventListener('pointerdown', onDown)
  host.addEventListener('pointerleave', onLeave)

  /* ---- 循环 ---- */
  const frameHandlers: ((dt: number, elapsed: number) => void)[] = []
  let raf = 0
  let last = 0
  let elapsed = 0
  let visible = true

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = last ? Math.min((now - last) / 1000, 0.064) : 0.016
    last = now
    elapsed += dt
    pointer.dx = 0
    pointer.dy = 0
    for (const cb of frameHandlers) cb(dt, elapsed)
    renderer.render(scene, camera)
  }

  const start = () => {
    if (!raf) raf = requestAnimationFrame(frame)
  }
  const stop = () => {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    last = 0
  }

  // 滚出视口 / 标签页隐藏时停帧：头图之外的三个示例同在 lab 页，不能一起空转
  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.some((entry) => entry.isIntersecting)
      if (visible && !document.hidden) start()
      else stop()
    },
    { threshold: 0.01 },
  )
  io.observe(host)

  const onVisibility = () => {
    if (document.hidden) stop()
    else if (visible) start()
  }
  document.addEventListener('visibilitychange', onVisibility)

  // WebGL 上下文丢失时停帧，恢复时继续；不重建资源（场景是可重建的纯程序化几何）
  const onLost = (event: Event) => {
    event.preventDefault()
    stop()
  }
  const onRestored = () => {
    if (visible) start()
  }
  renderer.domElement.addEventListener('webglcontextlost', onLost)
  renderer.domElement.addEventListener('webglcontextrestored', onRestored)

  start()

  return {
    renderer,
    scene,
    camera,
    pointer,
    get width() {
      return width
    },
    get height() {
      return height
    },
    onFrame(cb) {
      frameHandlers.push(cb)
    },
    onClick(cb) {
      clickHandlers.push(cb)
    },
    dispose() {
      stop()
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      host.removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerdown', onDown)
      host.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('pointermove', onDragMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      renderer.domElement.removeEventListener('webglcontextlost', onLost)
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored)
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh
        mesh.geometry?.dispose?.()
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(material)) material.forEach((m) => m.dispose())
        else material?.dispose?.()
      })
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
