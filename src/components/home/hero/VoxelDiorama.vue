<!--
  VoxelDiorama —— 浅色头图右侧的体素微缩场景

  Three.js 实例化方块搭一座浮空小岛：地形 + 一栋 5×5 小屋 + 两棵树，约 900 块，一次 draw call。
  进场时所有方块按高度错峰从地下升起；点击重播建造；悬停抬起单块并提亮；拖拽旋转带惯性。
  从 /lab/hero3d 的 F 方案（Lab3DC）抽出来，去掉示例页的标题与说明，只留场景本身。

  尺寸约定：由父级给宽高（hero 里是右侧整块区域），内部按 aspect 自动切竖屏取景。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { createStage, type Stage } from './three-stage'

const HOST_REF = ref<HTMLElement | null>(null)

/** 第一遍建造开始后通知外部，用来同步文案入场 */
const emit = defineEmits<{ ready: [] }>()

const N = 18
const RADIUS = 7.4
const CUBE = 0.96
const GROUP_SCALE = 0.95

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
  /** 方块边长占比（1 = 整格）；花草、栅栏这类装饰用 0.3 左右 */
  size?: number
}

let stage: Stage | null = null
/** 拖拽监听器的清理函数：onMounted 里赋值，卸载时调用 */
let stopDrag: (() => void) | null = null

onMounted(() => {
  const host = HOST_REF.value
  if (!host) return

  stage = createStage(host, {
    fov: 30,
    position: [3.2, 10, 34.5],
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
    stone: new THREE.Color('#cbc2e2'),
    water: new THREE.Color('#8fd2ea'),
    petal: new THREE.Color('#f59ec4'),
    pollen: new THREE.Color('#f6d47a'),
    fence: new THREE.Color('#caa172'),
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

  /* ---- 1.5 地面细节：门前小路、一小片水、花草、栅栏 ---- */
  const cx0 = (N - 1) / 2
  const centerCol = Math.round(cx0)
  const centerRow = Math.round(cx0)

  /** 把某格最上面那块换成指定颜色（小路 / 水塘用） */
  const repaintTop = (col: number, row: number, color: THREE.Color, dropTo?: number) => {
    const top = surface.get(`${col},${row}`)
    if (top === undefined) return
    for (let i = cells.length - 1; i >= 0; i--) {
      const c = cells[i]
      if (!c || Math.abs(c.x - px(col)) > 0.01 || Math.abs(c.z - pz(row)) > 0.01) continue
      if (c.y !== top - 1) continue
      c.color = color
      // 水面下沉一格，看起来是个池子而不是贴在地上的色块
      if (dropTo !== undefined) c.y = top - dropTo
      return
    }
  }

  // 门前小路：从门口向外铺 5 格，左右各错半格，像随手铺的石板
  for (let k = 1; k <= 5; k++) {
    const row = centerRow - 3 - k
    repaintTop(centerCol, row, C.stone)
    if (k % 2 === 0) repaintTop(centerCol + 1, row, C.stone)
  }

  // 小水塘：左下角 2×2，水面下沉一格
  const pondCol = centerCol - 4
  const pondRow = centerRow + 3
  for (let dz = 0; dz < 2; dz++) {
    for (let dx = 0; dx < 2; dx++) {
      repaintTop(pondCol + dx, pondRow + dz, C.water, 1.15)
    }
  }

  /** 往草面上撒一个小方块（花 / 栅栏柱），y 由地表决定 */
  const sprinkle = (col: number, row: number, color: THREE.Color, size = 0.32, h = 0) => {
    const top = surface.get(`${col},${row}`)
    if (top === undefined) return
    cells.push({
      x: px(col),
      y: top - 1 + h,
      z: pz(row),
      color,
      order: top + 2 + h,
      size,
    })
  }

  // 花：沿着小路两侧零散几朵
  const flowers: [number, number][] = [
    [centerCol - 2, centerRow - 4],
    [centerCol + 2, centerRow - 5],
    [centerCol - 3, centerRow - 2],
    [centerCol + 3, centerRow + 1],
    [centerCol - 5, centerRow - 1],
  ]
  flowers.forEach(([fc, fr], i) => sprinkle(fc, fr, i % 2 === 0 ? C.petal : C.pollen, 0.34))

  // 栅栏：沿小路右侧立四根柱子
  for (let k = 1; k <= 4; k++) {
    sprinkle(centerCol + 2, centerRow - 2 - k, C.fence, 0.26, 0.55)
  }

  /* ---- 2. 小屋：7×7，中心落在最高处附近 ---- */
  const houseCol = Math.round((N - 1) / 2) + 1
  const houseRow = Math.round((N - 1) / 2) - 1
  const base = surfaceAt(houseCol, houseRow)
  const wallH = 3

  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const edge = Math.abs(dx) === 3 || Math.abs(dz) === 3
      const corner = Math.abs(dx) === 3 && Math.abs(dz) === 3
      // 门：正面中间留一格
      const door = dz === -3 && dx === 0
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
  const roofLayers = [3, 2, 1]
  roofLayers.forEach((r, i) => {
    const half = r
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
  group.position.set(3.4, 0.6, 0)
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
      const size = cell.size ?? 1
      // 小方块的底面要贴地，不能按整格中心算
      dummy.position.set(cell.x, cell.y + 0.5 * size - drop + (lift[i] ?? 0), cell.z)
      // 还在下面的时候缩一点，像从地里被顶出来
      dummy.scale.setScalar((0.4 + 0.6 * t) * size)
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

  // 旋转直接吃指针增量：帧循环里那块状态在拖拽期间被浏览器吞掉过，不可靠
  /* ---- 拖拽：自己挂在 window 上，不依赖舞台里的指针状态 ---- */
  const drag = { active: false, x: 0, y: 0 }
  const onWinMove = (event: PointerEvent) => {
    if (!drag.active) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    drag.x = event.clientX
    drag.y = event.clientY
    rot.y += dx * 0.006
    rot.x = THREE.MathUtils.clamp(rot.x + dy * 0.0035, -0.35, 0.35)
    // 惯性取单次位移的角速度并限幅，否则一次快速拖拽会连着转好几圈
    spin.y = THREE.MathUtils.clamp(dx * 0.004, -0.09, 0.09)
    spin.x = THREE.MathUtils.clamp(dy * 0.002, -0.05, 0.05)
  }
  const onWinUp = () => {
    drag.active = false
    window.removeEventListener('pointermove', onWinMove)
    window.removeEventListener('pointerup', onWinUp)
    window.removeEventListener('pointercancel', onWinUp)
  }
  stopDrag = () => {
    drag.active = false
    window.removeEventListener('pointermove', onWinMove)
    window.removeEventListener('pointerup', onWinUp)
    window.removeEventListener('pointercancel', onWinUp)
    host.removeEventListener('pointerdown', onDownLocal)
  }
  const onDownLocal = (event: PointerEvent) => {
    if (event.button !== 0) return
    drag.active = true
    drag.x = event.clientX
    drag.y = event.clientY
    window.addEventListener('pointermove', onWinMove, { passive: true })
    window.addEventListener('pointerup', onWinUp)
    window.addEventListener('pointercancel', onWinUp)
  }
  host.addEventListener('pointerdown', onDownLocal)

  stage.onFrame((dt) => {
    buildClock += dt
    const p = stage?.pointer

    if (p?.inside && !p.down) {
      setHovered(pick(p.x, p.y))
    } else {
      setHovered(-1)
    }

    if (p?.down) {
      // 拖拽期间由 onDrag 直接改 rot；这里只保持姿态，不再叠加自动旋转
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

    // 用视口宽度判断竖屏，而不是场景格子的宽高比：宽屏下格子本身可能是竖的
    const portrait = window.innerWidth < 900
    const baseX = portrait ? 0 : 3.4
    group.position.x = baseX
    group.scale.setScalar(portrait ? GROUP_SCALE * 0.52 : GROUP_SCALE)

    // 镜头距离按格子的宽高比算：岛是横向长的，格子偏窄时必须退远，
    // 否则右侧会被裁掉（2560 下就是这个毛病）
    const tanHalf = Math.tan((30 * Math.PI) / 360)
    const aspect = stage ? stage.width / Math.max(1, stage.height) : 1
    // 竖屏会额外缩到 0.52，镜头要按「实际缩放」退，否则模型在格子里显得很小
    const effScale = portrait ? GROUP_SCALE * 0.52 : GROUP_SCALE
    // 桌面让模型占格子的 86% / 82%，竖屏维持原来的 80% / 76%（移动端不动）
    const fillW = portrait ? 0.8 : 0.86
    const fillH = portrait ? 0.76 : 0.76
    // 包围盒按实测标定：桌面用 17.4 / 12.4，模型约占格子 82%（再小会把右侧顶到画布边）；
    // 竖屏沿用 19 / 14.5，移动端取景保持不变
    const boxW = portrait ? 19 : 17.4
    const boxH = portrait ? 14.5 : 12.4
    const fitW = (boxW * effScale) / (2 * tanHalf * aspect * fillW)
    const fitH = (boxH * effScale) / (2 * tanHalf * fillH)
    // 最后一档缩放：包围盒估算偏保守，这里直接把镜头拉近一点，
    // 让模型稳稳地比左侧文字块更宽（竖屏不动）
    const zoom = portrait ? 1 : 0.8
    const camZ = (Math.max(fitW, fitH) + 1.5) * zoom + 1.5

    const px = p?.inside ? p.x : 0
    const py = p?.inside ? p.y : 0
    camera.position.x +=
      (baseX - 0.2 + (p?.inside ? px * 1.6 : 0) - camera.position.x) * Math.min(1, dt * 2)
    camera.position.y +=
      ((portrait ? 14 : 11) + (p?.inside ? py * 1.2 : 0) - camera.position.y) * Math.min(1, dt * 2)
    camera.position.z += (camZ - camera.position.z) * Math.min(1, dt * 2)
    // 视线中心略微右移：模型整体左挪，贴近左侧文案（否则格子里的空档全堆在中间）
    camera.lookAt(baseX + (portrait ? 0 : 2.4), portrait ? 3.6 : 2.2, 0)
  })

  write()
  replay()
  emit('ready')
})

onBeforeUnmount(() => {
  stopDrag?.()
  stopDrag = null
  stage?.dispose()
  stage = null
})
</script>

<template>
  <div ref="HOST_REF" class="vd" />
</template>

<style scoped>
.vd {
  position: relative;
  width: 100%;
  height: 100%;
  touch-action: pan-y;
  cursor: grab;
}
.vd:active {
  cursor: grabbing;
}
</style>
