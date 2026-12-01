<!--
  浅色头图 · 3D 方案 F「建造现场」

  Three.js 实例化方块搭一座浮空小岛：地形 + 一栋小屋 + 两棵树，约 900 块，一次 draw call。
  进场时所有方块从下方依次升起（按高度错峰），点击画面可以重播建造；指针悬停会抬起单块并提亮，
  拖拽可以转动整座岛。语义最直接的一套：画面里正在「建造」，而不是摆一个抽象的几何体。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { createStage, type Stage } from './three-stage'

const HOST_REF = ref<HTMLElement | null>(null)

const TITLE = '与朋友一起，建造属于我们的世界'
const HINT = '点击重播建造 · 指针抬起方块 · 拖拽转动'

const N = 20
const RADIUS = 8.2
const CUBE = 0.96
const GROUP_SCALE = 0.72

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/** 圆角方形的地块轮廓：直边才像「一块被切下来的地」，正圆会变成一颗土豆 */
function maskAt(col: number, row: number): number {
  const c = (N - 1) / 2
  const dx = Math.abs(col - c) / RADIUS
  const dz = Math.abs(row - c) / RADIUS
  const superellipse = (dx ** 4 + dz ** 4) ** 0.25
  const wobble = Math.sin(col * 0.62 + row * 0.41) * 0.05 + Math.cos(row * 0.53 - col * 0.37) * 0.04
  return Math.max(0, 1 - smoothstep(0.68, 1, superellipse + wobble))
}

interface Cell {
  x: number
  y: number
  z: number
  color: THREE.Color
  /** 建造顺序：数值越小越先出现 */
  order: number
}

let stage: Stage | null = null

onMounted(() => {
  const host = HOST_REF.value
  if (!host) return

  stage = createStage(host, {
    fov: 30,
    position: [4.6, 11, 38],
    background: '#f7f5fb',
    shadowMap: 1024,
    far: 140,
  })
  const { scene, camera } = stage

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd3c9ec, 1))
  const key = new THREE.DirectionalLight(0xffffff, 1.75)
  key.position.set(10, 16, 12)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  const sc = key.shadow.camera
  sc.left = -16
  sc.right = 16
  sc.top = 16
  sc.bottom = -16
  sc.near = 1
  sc.far = 50
  key.shadow.bias = -0.0008
  key.shadow.normalBias = 0.03
  scene.add(key)
  const rim = new THREE.DirectionalLight(0xa98cff, 0.5)
  rim.position.set(-12, 8, -10)
  scene.add(rim)

  /* ---- 调色：草是薄荷、土是淡紫、墙是米白、屋顶珊瑚、树是深一点的水绿 ---- */
  const C = {
    grass: new THREE.Color('#7ed7b8'),
    edge: new THREE.Color('#cdc0f5'),
    dirt: new THREE.Color('#f1ecfa'),
    deep: new THREE.Color('#ddd2f0'),
    wall: new THREE.Color('#fbf6ec'),
    post: new THREE.Color('#d9b68d'),
    roof: new THREE.Color('#ea6f56'),
    leaf: new THREE.Color('#5fc9a6'),
    trunk: new THREE.Color('#b98b5e'),
    hot: new THREE.Color('#ffb063'),
  }

  const cells: Cell[] = []
  const px = (col: number) => col - (N - 1) / 2
  const pz = (row: number) => row - (N - 1) / 2

  /* ---- 1. 地形 ---- */
  const surface = new Map<string, number>()
  for (let row = 0; row < N; row++) {
    for (let col = 0; col < N; col++) {
      const mask = maskAt(col, row)
      if (mask < 0.06) continue
      const top = Math.max(1, Math.round(mask * 4.4 + Math.sin(col * 0.8 + row * 0.6) * mask * 0.5))
      const bottom = Math.round(mask ** 2 * 5.6)
      surface.set(`${col},${row}`, top)
      for (let y = -bottom; y < top; y++) {
        const isTop = y === top - 1
        cells.push({
          x: px(col),
          y,
          z: pz(row),
          color: isTop ? (top >= 2 ? C.grass : C.edge) : top - 1 - y < 2 ? C.dirt : C.deep,
          order: y + bottom + (col + row) * 0.12,
        })
      }
    }
  }

  /** 取某一格的地面高度；该格在岛外时退回到 2，房子/树不会悬空 */
  const surfaceAt = (col: number, row: number) => surface.get(`${col},${row}`) ?? 2

  /* ---- 2. 小屋：5×5，中心落在最高处附近 ---- */
  const houseCol = Math.round((N - 1) / 2) + 1
  const houseRow = Math.round((N - 1) / 2) - 1
  const base = surfaceAt(houseCol, houseRow)
  const wallH = 2

  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2
      const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2
      // 门：正面中间留一格
      const door = dz === -2 && dx === 0
      if (edge && !door) {
        for (let h = 0; h < wallH; h++) {
          cells.push({
            x: px(houseCol) + dx,
            y: base + h,
            z: pz(houseRow) + dz,
            color: corner ? C.post : C.wall,
            order: base + h + 6,
          })
        }
      }
      if (door) {
        cells.push({
          x: px(houseCol) + dx,
          y: base + wallH,
          z: pz(houseRow) + dz,
          color: C.wall,
          order: base + wallH + 6,
        })
      }
    }
  }
  // 屋顶：三级台阶，越往上越小
  const roofLayers = [2.4, 1.2, 0.2]
  roofLayers.forEach((r, i) => {
    const half = Math.ceil(r) - 1
    for (let dz = -half; dz <= half; dz++) {
      for (let dx = -half; dx <= half; dx++) {
        cells.push({
          x: px(houseCol) + dx,
          y: base + wallH + i,
          z: pz(houseRow) + dz,
          color: C.roof,
          order: base + wallH + i + 8,
        })
      }
    }
  })

  /* ---- 3. 两棵树：树干 3 格 + 3×3×2 的树冠 ---- */
  const trees: [number, number][] = [
    [houseCol - 5, houseRow + 3],
    [houseCol + 4, houseRow - 3],
  ]
  trees.forEach(([tc, tr], ti) => {
    const h = surfaceAt(tc, tr)
    for (let y = 0; y < 3; y++) {
      cells.push({ x: px(tc), y: h + y, z: pz(tr), color: C.trunk, order: h + y + ti })
    }
    for (let dy = 0; dy < 2; dy++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          // 四个角留空一点，别是个实心方块
          if (Math.abs(dx) === 1 && Math.abs(dz) === 1 && dy === 1) continue
          cells.push({
            x: px(tc) + dx,
            y: h + 3 + dy,
            z: pz(tr) + dz,
            color: C.leaf,
            order: h + 3 + dy + ti,
          })
        }
      }
    }
  })

  /* ---- 4. 实例化 ---- */
  const group = new THREE.Group()
  group.position.set(4.8, 0.6, 0)
  group.scale.setScalar(GROUP_SCALE)
  scene.add(group)

  const geometry = new THREE.BoxGeometry(CUBE, CUBE, CUBE)
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  })
  const mesh = new THREE.InstancedMesh(geometry, material, cells.length)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)

  cells.forEach((cell, i) => mesh.setColorAt(i, cell.color))
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true

  const dummy = new THREE.Object3D()
  /** 每块的动画状态：0 = 还在下面，1 = 就位 */
  const appear = new Float32Array(cells.length)
  const lift = new Float32Array(cells.length)
  const delay = new Float32Array(cells.length)
  const maxOrder = cells.reduce((m, c) => Math.max(m, c.order), 0)

  cells.forEach((cell, i) => {
    delay[i] = (cell.order / Math.max(1, maxOrder)) * 0.9
  })

  let buildClock = 0
  const replay = () => {
    buildClock = 0
    appear.fill(0)
  }

  const write = () => {
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i]
      if (!cell) continue
      const t = appear[i] ?? 0
      const drop = (1 - t) * 9
      dummy.position.set(cell.x, cell.y + 0.5 - drop + (lift[i] ?? 0), cell.z)
      // 还在下面的时候缩一点，像从地里被顶出来
      dummy.scale.setScalar(0.4 + 0.6 * t)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }

  /* ---- 悬停：只有地面那一层的方块可以被抬起 ---- */
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  let hovered = -1
  let hoveredCell = -1
  const saved = new Map<number, THREE.Color>()

  const setHovered = (next: number) => {
    if (hovered === next) return
    if (hoveredCell >= 0) {
      const prev = saved.get(hoveredCell)
      if (prev) {
        mesh.setColorAt(hoveredCell, prev)
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
      saved.delete(hoveredCell)
      hoveredCell = -1
    }
    hovered = next
    if (next < 0) return
    const current = new THREE.Color()
    mesh.getColorAt(next, current)
    saved.set(next, current)
    mesh.setColorAt(next, C.hot)
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    hoveredCell = next
  }

  const pick = (x: number, y: number) => {
    ndc.set(x, y)
    raycaster.setFromCamera(ndc, camera)
    const hit = raycaster.intersectObject(mesh, false)[0]
    return hit && hit.instanceId !== undefined ? hit.instanceId : -1
  }

  /* ---- 拖拽 + 惯性 ---- */
  const rot = { y: -0.55, x: 0 }
  const spin = { y: 0, x: 0 }

  stage.onClick(() => {
    replay()
  })

  stage.onFrame((dt) => {
    buildClock += dt
    const p = stage?.pointer

    if (p?.inside && !p.down) {
      setHovered(pick(p.x, p.y))
    } else {
      setHovered(-1)
    }

    if (p?.down && p.inside) {
      rot.y += p.dx * 0.006
      rot.x = THREE.MathUtils.clamp(rot.x + p.dy * 0.0035, -0.35, 0.35)
      spin.y = p.dx * 0.006
      spin.x = p.dy * 0.0035
    } else {
      rot.y += spin.y + dt * 0.06
      rot.x = THREE.MathUtils.clamp(rot.x + spin.x, -0.35, 0.35)
      spin.y *= 0.94
      spin.x *= 0.92
      rot.x *= 0.99
    }
    group.rotation.y = rot.y
    group.rotation.x = rot.x * 0.5

    // 建造：每块按 delay 依次从下方升起，缓出
    const stride = 0.55
    for (let i = 0; i < cells.length; i++) {
      const t = THREE.MathUtils.clamp((buildClock - (delay[i] ?? 0) * stride * 3) / 0.42, 0, 1)
      const eased = 1 - (1 - t) ** 3
      appear[i] = eased
      const want = hoveredCell === i ? 0.32 : 0
      lift[i] = (lift[i] ?? 0) + (want - (lift[i] ?? 0)) * Math.min(1, dt * 12)
    }
    write()

    const portrait = stage ? stage.width / stage.height < 0.95 : false
    const baseX = portrait ? 0 : 4.8
    group.position.x = baseX
    group.scale.setScalar(portrait ? GROUP_SCALE * 0.52 : GROUP_SCALE)

    const px = p?.inside ? p.x : 0
    const py = p?.inside ? p.y : 0
    camera.position.x +=
      (baseX - 0.2 + (p?.inside ? px * 1.6 : 0) - camera.position.x) * Math.min(1, dt * 2)
    camera.position.y +=
      ((portrait ? 14 : 11) + (p?.inside ? py * 1.2 : 0) - camera.position.y) * Math.min(1, dt * 2)
    camera.position.z += ((portrait ? 34 : 38) - camera.position.z) * Math.min(1, dt * 2)
    camera.lookAt(baseX, portrait ? 3.6 : 2, 0)
  })

  write()
  replay()

  /* ---- 地面软影：贴一张径向渐变，比实体接影面干净 ---- */
  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = 256
  shadowCanvas.height = 256
  const sctx = shadowCanvas.getContext('2d')
  if (sctx) {
    const grad = sctx.createRadialGradient(128, 128, 4, 128, 128, 126)
    grad.addColorStop(0, 'rgba(58, 42, 104, 0.26)')
    grad.addColorStop(0.55, 'rgba(58, 42, 104, 0.1)')
    grad.addColorStop(1, 'rgba(58, 42, 104, 0)')
    sctx.fillStyle = grad
    sctx.fillRect(0, 0, 256, 256)
  }
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 22),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadowCanvas),
      transparent: true,
      depthWrite: false,
    }),
  )
  shadowPlane.rotation.x = -Math.PI / 2
  shadowPlane.position.set(4.8, -4.4, 0)
  scene.add(shadowPlane)
})

onBeforeUnmount(() => {
  stage?.dispose()
  stage = null
})
</script>

<template>
  <section class="lf3">
    <div ref="HOST_REF" class="lf3__stage" />

    <header class="lf3__top">
      <span class="lf3__brand">LUMINOLCRAFT · HERO STUDY F</span>
      <span class="lf3__idx">3D / 03</span>
    </header>

    <div class="lf3__copy">
      <p class="lf3__kicker"><i></i>JAVA EDITION · 公益服务器</p>
      <h1 class="lf3__title">{{ TITLE }}</h1>
      <p class="lf3__lead">一张地图，两套玩法。无需正版账号，进服即玩。</p>
    </div>

    <p class="lf3__hint">{{ HINT }}</p>
  </section>
</template>

<style scoped>
.lf3 {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: #f7f5fb;
  color: #191423;
}
@supports (min-height: 100svh) {
  .lf3 {
    min-height: 100svh;
  }
}

.lf3__stage {
  position: absolute;
  inset: 0;
  touch-action: pan-y;
  cursor: grab;
}
.lf3__stage:active {
  cursor: grabbing;
}

.lf3__top {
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

.lf3__copy {
  position: absolute;
  left: 44px;
  top: 50%;
  transform: translateY(-50%);
  max-width: 400px;
  pointer-events: none;
}

.lf3__kicker {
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
.lf3__kicker i {
  width: 24px;
  height: 1px;
  background: currentColor;
  opacity: 0.6;
}

.lf3__title {
  margin: 0;
  font-size: clamp(1.9rem, 3vw, 2.7rem);
  font-weight: 600;
  line-height: 1.18;
  letter-spacing: -0.03em;
  text-wrap: balance;
}

.lf3__lead {
  margin: 16px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: #5d5770;
}

.lf3__hint {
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
  .lf3__top {
    top: 18px;
    left: 20px;
    right: 20px;
  }
  .lf3__copy {
    left: 20px;
    right: 20px;
    top: auto;
    bottom: 64px;
    transform: none;
    max-width: none;
  }
  .lf3__title {
    font-size: clamp(1.5rem, 6.4vw, 2rem);
  }
  .lf3__hint {
    left: 20px;
    right: auto;
    bottom: 26px;
  }
}
</style>
