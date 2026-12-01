<!--
  NightDiorama —— 深色头图右侧的夜景体素岛

  和浅色的 VoxelDiorama 是同一个模型、同一套建造动画，但换成了夜晚：冷月光 + 屋里暖窗光，
  远处一层星点，方块压成低明度紫灰，只有窗和火把是亮的 —— 「同一个世界，两种时间」。
  它不承载任何数字（TPS / 在线人数那类都是假的），只负责把「这个世界在夜里也亮着」讲清楚。

  与浅色版的差别只在调色、灯光与附加物（窗户自发光 / 点光源 / 星点）；几何、交互、拖拽逻辑一致。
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
const GROUP_SCALE = 0.74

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
/** 拖拽监听器的清理函数：onMounted 里赋值，卸载时调用 */
let stopDrag: (() => void) | null = null

onMounted(() => {
  const host = HOST_REF.value
  if (!host) return

  stage = createStage(host, {
    fov: 30,
    position: [1.8, 10, 35],
    background: '#08070d',
    shadowMap: 1024,
    far: 140,
  })
  const { scene, camera } = stage

  scene.add(new THREE.HemisphereLight(0x6676c4, 0x1e1730, 1.15))
  const fillFace = new THREE.DirectionalLight(0x6f5bff, 0.75)
  fillFace.position.set(-7, 4, 10)
  scene.add(fillFace)
  const key = new THREE.DirectionalLight(0xb4c6ff, 2.8)
  key.position.set(9, 14, 9)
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
  const rim = new THREE.DirectionalLight(0x8b6bff, 1.1)
  rim.position.set(-10, 6, -12)
  scene.add(rim)

  /* ---- 调色：草是薄荷、土是淡紫、墙是米白、屋顶珊瑚、树是深一点的水绿 ---- */
  const C = {
    grass: new THREE.Color('#37957a'),
    edge: new THREE.Color('#3d3868'),
    dirt: new THREE.Color('#332b52'),
    deep: new THREE.Color('#241d3b'),
    wall: new THREE.Color('#6b5f8e'),
    post: new THREE.Color('#4a3a2c'),
    roof: new THREE.Color('#a44838'),
    leaf: new THREE.Color('#337d66'),
    trunk: new THREE.Color('#4a3527'),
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
  group.position.set(3.8, 0.6, 0)
  group.scale.setScalar(GROUP_SCALE)
  scene.add(group)

  const geometry = new THREE.BoxGeometry(CUBE, CUBE, CUBE)
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  })
  /* 窗户单独一个实例网格：同一块方块要自发光，只能换材质，不能只换颜色 */
  const isGlow = (cell: Cell) =>
    cell.color === C.wall && cell.y === base + 1 && (cell.x + cell.z) % 2 === 0
  const bodyCells: Cell[] = []
  const glowCells: Cell[] = []
  cells.forEach((cell) => (isGlow(cell) ? glowCells : bodyCells).push(cell))

  const mesh = new THREE.InstancedMesh(geometry, material, bodyCells.length)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  bodyCells.forEach((cell, i) => mesh.setColorAt(i, cell.color))
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true

  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffd2a0,
    emissive: 0xff9a4d,
    emissiveIntensity: 1.5,
    roughness: 0.6,
  })
  const glowMesh = new THREE.InstancedMesh(geometry, glowMat, glowCells.length)
  glowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  group.add(glowMesh)

  // 实例下标 → cells 下标：悬停拾取拿到的是 body 网格的 instanceId
  const bodyToCell = new Map<number, number>()
  const cellToBody = new Map<number, number>()
  let bodySeq = 0
  cells.forEach((cell, i) => {
    if (!isGlow(cell)) {
      bodyToCell.set(bodySeq, i)
      cellToBody.set(i, bodySeq)
      bodySeq++
    }
  })

  /* 远处星点：只画点，不画任何背景图 */
  const starCount = 520
  const starPos = new Float32Array(starCount * 3)
  for (let i = 0; i < starCount; i++) {
    const r = 42 + Math.random() * 26
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(Math.random() * 0.85 + 0.05)
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r
    starPos[i * 3 + 1] = Math.cos(phi) * r * 0.7 + 6
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: 0xcdd6ff,
      size: 0.42,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.75,
    }),
  )
  scene.add(stars)

  // 屋里两盏暖光：窗与门口被点亮，周围草地也跟着暖一点
  const warmA = new THREE.PointLight(0xff9f5a, 18, 9, 2)
  warmA.position.set(px(houseCol), base + 1.2, pz(houseRow))
  group.add(warmA)
  const warmB = new THREE.PointLight(0xffb877, 9, 7, 2)
  warmB.position.set(px(houseCol) + 1.6, base + 0.6, pz(houseRow) - 1.6)
  group.add(warmB)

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
    let bi = 0
    let gi = 0
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i]
      if (!cell) continue
      const t = appear[i] ?? 0
      const drop = (1 - t) * 9
      dummy.position.set(cell.x, cell.y + 0.5 - drop + (lift[i] ?? 0), cell.z)
      // 还在下面的时候缩一点，像从地里被顶出来
      dummy.scale.setScalar(0.4 + 0.6 * t)
      dummy.updateMatrix()
      if (isGlow(cell)) {
        glowMesh.setMatrixAt(gi++, dummy.matrix)
      } else {
        mesh.setMatrixAt(bi++, dummy.matrix)
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    glowMesh.instanceMatrix.needsUpdate = true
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
      const body = cellToBody.get(hoveredCell)
      const prev = saved.get(hoveredCell)
      if (body !== undefined && prev) {
        mesh.setColorAt(body, prev)
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
      saved.delete(hoveredCell)
      hoveredCell = -1
    }
    hovered = next
    if (next < 0) return
    const body = cellToBody.get(next)
    if (body === undefined) return
    const current = new THREE.Color()
    mesh.getColorAt(body, current)
    saved.set(next, current)
    mesh.setColorAt(body, C.hot)
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    hoveredCell = next
  }

  const pick = (x: number, y: number) => {
    ndc.set(x, y)
    raycaster.setFromCamera(ndc, camera)
    const hit = raycaster.intersectObject(mesh, false)[0]
    if (!hit || hit.instanceId === undefined) return -1
    return bodyToCell.get(hit.instanceId) ?? -1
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

    const portrait = window.innerWidth < 900
    const baseX = portrait ? 0 : 3.8
    group.position.x = baseX
    group.scale.setScalar(portrait ? GROUP_SCALE * 1.05 : GROUP_SCALE)

    const px = p?.inside ? p.x : 0
    const py = p?.inside ? p.y : 0
    camera.position.x +=
      (baseX - 0.2 + (p?.inside ? px * 1.6 : 0) - camera.position.x) * Math.min(1, dt * 2)
    camera.position.y +=
      ((portrait ? 14 : 11) + (p?.inside ? py * 1.2 : 0) - camera.position.y) * Math.min(1, dt * 2)
    // 镜头按格子宽高比自适应：窄格子退远，避免岛体被裁
    const effScale = portrait ? GROUP_SCALE * 1.05 : GROUP_SCALE
    const tanHalf = Math.tan((30 * Math.PI) / 360)
    const aspect = stage ? stage.width / Math.max(1, stage.height) : 1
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
    const camZ = (Math.max(fitW, fitH) + 1.5) * zoom
    camera.position.z += (camZ - camera.position.z) * Math.min(1, dt * 2)
    // 视线中心右移 → 模型整体左挪，贴近左侧文案
    camera.lookAt(portrait ? 0 : baseX + 2.2, portrait ? 2.6 : 2.2, 0)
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
