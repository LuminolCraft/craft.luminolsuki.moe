<!--
  浅色头图 · 3D 方案 D「体素岛」

  Three.js 实例化体素：26×26 的柱状网格按「岛形 × 噪声」向上长、向下收成透镜状，
  约 2000 个方块一次 draw call，整块岛缓慢浮沉，像桌上的一个模型。
  交互：指针悬停抬起整根柱子并提亮、点击从落点扩散一圈起伏、拖拽绕轴旋转、松手带惯性。
  浅色纸底 + 单盏主光投影 —— 目标是「桌面上的一个模型」，不是游戏画面。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { createStage, type Stage } from './three-stage'

const HOST_REF = ref<HTMLElement | null>(null)

const TITLE = '与朋友一起，建造属于我们的世界'
const HINT = '拖拽旋转 · 指针抬起方块 · 点击起波'

/** 网格边长（列数）与岛半径（格） */
const N = 28
const RADIUS = 10.6
const CUBE = 0.94
/** 整组缩放：镜头是按这个尺寸布的，别让入场动画把它推回 1 */
const GROUP_SCALE = 0.6

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/**
 * 岛形遮罩：用 p=4 的超椭圆（圆角方形）而不是正圆 —— 直边让轮廓读起来像「一块被切下来的区块」，
 * 正圆会变成一颗土豆。边缘叠一点噪声把地界线打毛。
 */
function maskAt(col: number, row: number): number {
  const cx = (N - 1) / 2
  const dx = Math.abs(col - cx) / RADIUS
  const dz = Math.abs(row - cx) / RADIUS
  const superellipse = (dx ** 4 + dz ** 4) ** 0.25
  const wobble =
    Math.sin(col * 0.62 + row * 0.41) * 0.06 +
    Math.cos(row * 0.53 - col * 0.37) * 0.05 +
    Math.sin((col + row) * 0.29) * 0.04
  return Math.max(0, 1 - smoothstep(0.66, 1, superellipse + wobble))
}

function noiseAt(col: number, row: number): number {
  return (
    Math.sin(col * 0.85 + row * 0.5) * 0.5 +
    Math.cos(row * 0.72 - col * 0.44) * 0.32 +
    Math.sin((col + row) * 0.31 + 1.7) * 0.26
  )
}

interface Column {
  col: number
  row: number
  top: number
  cells: number[]
  lift: number
  target: number
}

let stage: Stage | null = null

onMounted(() => {
  const host = HOST_REF.value
  if (!host) return

  stage = createStage(host, {
    fov: 30,
    position: [8.6, 10, 40],
    background: '#f7f5fb',
    shadowMap: 1024,
    far: 160,
  })
  const { scene, camera } = stage

  /* ---- 灯光：一盏主光投影 + 半球补光 + 一点冷紫轮廓光 ---- */
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc4ea, 0.95))

  const key = new THREE.DirectionalLight(0xffffff, 1.85)
  key.position.set(11, 20, 13)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  const shadowCam = key.shadow.camera
  shadowCam.left = -18
  shadowCam.right = 18
  shadowCam.top = 18
  shadowCam.bottom = -18
  shadowCam.near = 1
  shadowCam.far = 60
  key.shadow.bias = -0.0009
  key.shadow.normalBias = 0.03
  scene.add(key)

  const rim = new THREE.DirectionalLight(0xa98cff, 0.55)
  rim.position.set(-14, 7, -12)
  scene.add(rim)

  /* ---- 体素 ---- */
  const group = new THREE.Group()
  group.position.set(8.6, 1.6, 0)
  group.scale.setScalar(GROUP_SCALE)
  scene.add(group)

  const geometry = new THREE.BoxGeometry(CUBE, CUBE, CUBE)
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  })

  const columns: Column[] = []
  const items: { column: number; y: number }[] = []

  for (let row = 0; row < N; row++) {
    for (let col = 0; col < N; col++) {
      const mask = maskAt(col, row)
      if (mask < 0.06) continue
      // 台地 + 一座偏心的山峰：纯台地太平，加个主峰轮廓才有起伏
      const cx0 = (N - 1) / 2
      const peakD = ((col - cx0 - 2) ** 2 + (row - cx0 + 1.5) ** 2) / 26
      const peak = Math.exp(-peakD) * 6.4
      const top = Math.max(
        1,
        Math.round((mask * 2.4 + peak) * mask ** 0.35 + noiseAt(col, row) * mask * 0.45),
      )
      // 底部是一个平滑的倒锥（指数 2），只按格哈希加 ±1 的碎块感，不然会甩出一根根手指
      const jitter = ((col * 31 + row * 17) % 7 === 0 ? 1 : 0) * (mask > 0.35 ? 1 : 0)
      const bottom = Math.round(mask ** 2 * 7 + jitter)
      const ci = columns.length
      const cells: number[] = []
      for (let y = -bottom; y < top; y++) {
        cells.push(items.length)
        items.push({ column: ci, y })
      }
      columns.push({ col, row, top, cells, lift: 0, target: 0 })
    }
  }

  const mesh = new THREE.InstancedMesh(geometry, material, items.length)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  group.add(mesh)

  /* ---- 配色：顶面薄荷（草）/ 靠上是淡紫 / 越深越冷，零星几块紫水晶 ---- */
  const grass = new THREE.Color('#7ed7b8')
  const grassHigh = new THREE.Color('#66cda9')
  const snow = new THREE.Color('#f8f6ff')
  const crest = new THREE.Color('#cdc0f5')
  const body = new THREE.Color('#f3eefc')
  const deep = new THREE.Color('#ded4f2')
  const accent = new THREE.Color('#8f74f0')
  const hot = new THREE.Color('#ff9f6b')

  items.forEach((item, i) => {
    const column = columns[item.column]
    if (!column) return
    const isTop = item.y === column.top - 1
    const depth = column.top - 1 - item.y
    const isAccent = isTop && (item.column * 7919 + item.y * 104729) % 97 === 0
    const c = isAccent
      ? accent
      : isTop
        ? column.top >= 6
          ? snow
          : column.top >= 4
            ? grassHigh
            : column.top >= 2
              ? grass
              : crest
        : depth < 2
          ? body
          : deep
    mesh.setColorAt(i, c)
  })
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true

  const dummy = new THREE.Object3D()
  const writeInstances = () => {
    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      if (!item) continue
      const column = columns[item.column]
      if (!column) continue
      dummy.position.set(
        column.col - (N - 1) / 2,
        item.y + 0.5 + column.lift,
        column.row - (N - 1) / 2,
      )
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }

  /* ---- 投影：不用实体接影面（硬边会很脏），画一张径向渐变的贴图当地面软影 ---- */
  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = 256
  shadowCanvas.height = 256
  const sctx = shadowCanvas.getContext('2d')
  if (sctx) {
    const grad = sctx.createRadialGradient(128, 128, 6, 128, 128, 126)
    grad.addColorStop(0, 'rgba(58, 42, 104, 0.32)')
    grad.addColorStop(0.55, 'rgba(58, 42, 104, 0.14)')
    grad.addColorStop(1, 'rgba(58, 42, 104, 0)')
    sctx.fillStyle = grad
    sctx.fillRect(0, 0, 256, 256)
  }
  const shadowTex = new THREE.CanvasTexture(shadowCanvas)
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 26),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  )
  shadowPlane.rotation.x = -Math.PI / 2
  shadowPlane.position.set(8.6, -4.6, 0)
  scene.add(shadowPlane)

  /* ---- 指针 → 网格坐标 ---- */
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  let hovered = -1
  let hoveredCell = -1
  const restore = new Map<number, THREE.Color>()

  function setHovered(next: number) {
    if (hovered === next) return
    if (hovered >= 0) {
      const prev = columns[hovered]
      if (prev) prev.target = 0
      const saved = restore.get(hovered)
      if (hoveredCell >= 0 && saved) {
        mesh.setColorAt(hoveredCell, saved)
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
      restore.delete(hovered)
      hoveredCell = -1
    }
    hovered = next
    if (next < 0) return
    const column = columns[next]
    if (!column) return
    const top = column.cells[column.cells.length - 1]
    if (top === undefined) return
    const current = new THREE.Color()
    mesh.getColorAt(top, current)
    restore.set(next, current)
    mesh.setColorAt(top, hot)
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    hoveredCell = top
    column.target = 0.9
  }

  /** 列号 → 列下标：射线换算成格坐标后要能立刻取回列 */
  const columnIndex = new Map<string, number>()
  columns.forEach((c, i) => columnIndex.set(`${c.col},${c.row}`, i))

  /**
   * 把射线换算到「组本地坐标」再与 y=0 平面求交 —— 岛会转，直接用世界坐标算格号会偏。
   * 返回命中的列下标与格坐标（打空返回 -1）。
   */
  const inverse = new THREE.Matrix4()
  const localRay = new THREE.Ray()
  const localHit = new THREE.Vector3()
  const localPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)

  const pick = (x: number, y: number) => {
    ndc.set(x, y)
    raycaster.setFromCamera(ndc, camera)

    // 先打实例：指针正对哪一块方块，就抬它所在的整列（高处的山脊也能点中）
    const hover = raycaster.intersectObject(mesh, false)[0]
    if (hover && hover.instanceId !== undefined) {
      const item = items[hover.instanceId]
      const column = item ? columns[item.column] : undefined
      if (column)
        return { column: items[hover.instanceId]?.column ?? -1, col: column.col, row: column.row }
    }

    // 打空（指到岛外的空地）再退回本地地面平面，仍然能起波
    inverse.copy(group.matrixWorld).invert()
    localRay.copy(raycaster.ray).applyMatrix4(inverse)
    if (!localRay.intersectPlane(localPlane, localHit)) return { column: -1, col: 0, row: 0 }
    const col = Math.round(localHit.x + (N - 1) / 2)
    const row = Math.round(localHit.z + (N - 1) / 2)
    return { column: columnIndex.get(`${col},${row}`) ?? -1, col, row }
  }

  const updateHover = () => {
    const p = stage?.pointer
    if (!p || !p.inside || p.down) {
      setHovered(-1)
      return
    }
    setHovered(pick(p.x, p.y).column)
  }

  /* ---- 点击：一圈向外扩散的起伏 ---- */
  interface Wave {
    x: number
    z: number
    born: number
  }
  const waves: Wave[] = []
  let clock = 0

  stage.onClick((point) => {
    const picked = pick(point.x, point.y)
    if (picked.column < 0) return
    const column = columns[picked.column]
    if (!column) return
    waves.push({ x: column.col, z: column.row, born: clock })
    if (waves.length > 4) waves.shift()
  })

  /* ---- 拖拽旋转 + 惯性 + 闲置自转 ---- */
  const rotation = { y: -0.5, x: 0 }
  const spin = { y: 0, x: 0 }

  stage.onFrame((dt) => {
    clock += dt
    const p = stage?.pointer
    updateHover()

    if (p?.down && p.inside) {
      rotation.y += p.dx * 0.0055
      rotation.x = THREE.MathUtils.clamp(rotation.x + p.dy * 0.0035, -0.4, 0.4)
      spin.y = p.dx * 0.0055
      spin.x = p.dy * 0.0035
    } else {
      rotation.y += spin.y
      rotation.x = THREE.MathUtils.clamp(rotation.x + spin.x, -0.4, 0.4)
      spin.y *= 0.93
      spin.x *= 0.9
      if (Math.abs(spin.y) < 0.0004) rotation.y += dt * 0.07
      rotation.x *= 0.985
    }
    group.rotation.y = rotation.y
    group.rotation.x = rotation.x * 0.55
    // 浮沉：慢到几乎察觉不到，但画面不会「死」
    group.position.y = 1.6 + Math.sin(clock * 0.55) * 0.3

    for (let i = waves.length - 1; i >= 0; i--) {
      const wave = waves[i]
      if (wave && clock - wave.born > 2.8) waves.splice(i, 1)
    }

    const ease = 1 - Math.exp(-dt * 10)
    for (let i = 0; i < columns.length; i++) {
      const column = columns[i]
      if (!column) continue
      let target = column.target
      for (const wave of waves) {
        const age = clock - wave.born
        const radius = age * 5.2
        const dist = Math.hypot(column.col - wave.x, column.row - wave.z)
        const band = 1 - Math.min(1, Math.abs(dist - radius) / 3.1)
        if (band > 0) target = Math.max(target, band * 1.25 * Math.max(0, 1 - age / 2.6))
      }
      column.lift += (target - column.lift) * ease
    }

    writeInstances()

    if (group.scale.x < GROUP_SCALE * 0.56 - 0.001)
      group.scale.setScalar(
        group.scale.x + (GROUP_SCALE * 0.56 - group.scale.x) * Math.min(1, dt * 3),
      )

    // 竖屏把岛挪到正中、镜头拉远：桌面版留出的左侧文案位在手机上没意义
    const portrait = stage ? stage.width / stage.height < 0.95 : false
    const baseX = portrait ? 0 : 8.6
    group.position.x = baseX
    group.scale.setScalar(portrait ? GROUP_SCALE * 0.56 : GROUP_SCALE)

    const px = p?.inside ? p.x : 0
    const py = p?.inside ? p.y : 0
    const camZ = portrait ? 32 : 40
    camera.position.x += (baseX + px * 2 - camera.position.x) * Math.min(1, dt * 2)
    camera.position.y += ((portrait ? 16 : 10) + py * 1.6 - camera.position.y) * Math.min(1, dt * 2)
    camera.position.z += (camZ - camera.position.z) * Math.min(1, dt * 2)
    camera.lookAt(baseX, portrait ? 3.6 : 1.4, 0)
  })

  group.rotation.y = -1.4
  group.scale.setScalar(0.01)
  writeInstances()
})

onBeforeUnmount(() => {
  stage?.dispose()
  stage = null
})
</script>

<template>
  <section class="ld3">
    <div ref="HOST_REF" class="ld3__stage" />

    <header class="ld3__top">
      <span class="ld3__brand">LUMINOLCRAFT · HERO STUDY D</span>
      <span class="ld3__idx">3D / 01</span>
    </header>

    <div class="ld3__copy">
      <p class="ld3__kicker"><i></i>JAVA EDITION · 公益服务器</p>
      <h1 class="ld3__title">{{ TITLE }}</h1>
      <p class="ld3__lead">一张地图，两套玩法。无需正版账号，进服即玩。</p>
    </div>

    <p class="ld3__hint">{{ HINT }}</p>
  </section>
</template>

<style scoped>
.ld3 {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: #f7f5fb;
  color: #191423;
}
@supports (min-height: 100svh) {
  .ld3 {
    min-height: 100svh;
  }
}

.ld3__stage {
  position: absolute;
  inset: 0;
  touch-action: pan-y;
  cursor: grab;
}
.ld3__stage:active {
  cursor: grabbing;
}

.ld3__top {
  position: absolute;
  top: 26px;
  left: 44px;
  right: 44px;
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #8b8598;
  pointer-events: none;
}

.ld3__copy {
  position: absolute;
  left: 44px;
  top: 50%;
  transform: translateY(-50%);
  max-width: 430px;
  pointer-events: none;
}

.ld3__kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 16px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #6d4fd0;
}
.ld3__kicker i {
  width: 24px;
  height: 1px;
  background: currentColor;
  opacity: 0.6;
}

.ld3__title {
  margin: 0;
  font-size: clamp(1.9rem, 3vw, 2.7rem);
  font-weight: 600;
  line-height: 1.18;
  letter-spacing: -0.03em;
  text-wrap: balance;
}

.ld3__lead {
  margin: 16px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: #5d5770;
}

.ld3__hint {
  position: absolute;
  right: 44px;
  bottom: 34px;
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #8b8598;
  pointer-events: none;
}

@media (max-width: 900px) {
  .ld3__top {
    top: 18px;
    left: 20px;
    right: 20px;
  }
  .ld3__copy {
    left: 20px;
    right: 20px;
    bottom: 64px;
    max-width: none;
  }
  .ld3__title {
    font-size: clamp(1.5rem, 6.4vw, 2rem);
  }
  .ld3__hint {
    left: 20px;
    right: auto;
    bottom: 26px;
  }
}
</style>
