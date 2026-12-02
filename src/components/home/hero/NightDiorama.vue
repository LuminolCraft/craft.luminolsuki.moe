<!--
  NightDiorama —— 深色头图右侧的夜景体素岛

  和浅色 VoxelDiorama 是同一个 30 格模型、同一套建造动画，只换了时间：
  冷月光 + 屋里暖窗光 + 远处星点，方块压成低明度紫灰，只有窗与门灯亮着。
  窗与门灯用一层不受光照影响的暖色方块覆在主体上（不参与射线检测，悬停/点击照旧认主体方块）。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { createStage, type Stage } from './three-stage'

const HOST_REF = ref<HTMLElement | null>(null)

/** 第一遍建造开始后通知外部，用来同步文案入场 */
const emit = defineEmits<{ ready: [] }>()

const N = 30
const RADIUS = 12.4
const CUBE = 0.96
/** 30 格的岛缩到 0.57：世界尺寸和原来 18 格 / 0.95 差不多，方块却小了四成 */
const GROUP_SCALE = 0.57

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
  const wobble = Math.sin(col * 0.42 + row * 0.31) * 0.04 + Math.cos(row * 0.37 - col * 0.27) * 0.03
  return Math.max(0, 1 - smoothstep(0.68, 1, superellipse + wobble))
}

interface Cell {
  x: number
  y: number
  z: number
  color: THREE.Color
  /** 建造顺序：数值越小越先出现 */
  order: number
  /** 方块边长占比（1 = 整格）；花、栅栏柱这类装饰用 0.3 左右 */
  size?: number
  /** 非等比尺寸（横杆、原木），给了就忽略 size */
  box?: [number, number, number]
  /** 自发光（窗、门灯）：夜里会额外覆一层暖色方块 */
  glow?: boolean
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
    background: '#08070d',
    shadowMap: 1024,
    far: 140,
  })
  const { scene, camera } = stage

  scene.add(new THREE.HemisphereLight(0x44507f, 0x2a2018, 0.95))
  const key = new THREE.DirectionalLight(0x9db1ff, 2.1)
  key.position.set(6, 12, 14)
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
  const rim = new THREE.DirectionalLight(0x8d6bff, 1.25)
  rim.position.set(-12, 7, -8)
  scene.add(rim)
  // 朝镜头的那面再补一盏冷光：夜里也要读得出体块的朝向
  const fill = new THREE.DirectionalLight(0x5b4aa8, 0.55)
  fill.position.set(-7, 4, 10)
  scene.add(fill)

  /* ---- 调色：草是薄荷、土是淡紫、墙是米白、屋顶珊瑚、树是深一点的水绿 ---- */
  const C = {
    grass: new THREE.Color('#5aa78f'),
    edge: new THREE.Color('#554e7d'),
    dirt: new THREE.Color('#453a63'),
    deep: new THREE.Color('#322a4e'),
    deep2: new THREE.Color('#3a3159'),
    wall: new THREE.Color('#a296ba'),
    post: new THREE.Color('#6d5840'),
    door: new THREE.Color('#3d2c1e'),
    glass: new THREE.Color('#ffd9a8'),
    roof: new THREE.Color('#a34b38'),
    roofTop: new THREE.Color('#8a3a2b'),
    leaf: new THREE.Color('#4a9c80'),
    leaf2: new THREE.Color('#3b8268'),
    trunk: new THREE.Color('#3d2b1f'),
    stone: new THREE.Color('#7d7599'),
    stoneDark: new THREE.Color('#665e86'),
    water: new THREE.Color('#27607c'),
    petal: new THREE.Color('#9c6580'),
    pollen: new THREE.Color('#bf9455'),
    fence: new THREE.Color('#6a5336'),
    path: new THREE.Color('#8b82a6'),
    soil: new THREE.Color('#4b3928'),
    soilLight: new THREE.Color('#5a4632'),
    sprout: new THREE.Color('#418f75'),
    mushroom: new THREE.Color('#96382f'),
    flag: new THREE.Color('#5b4b9f'),
    hot: new THREE.Color('#ffb063'),
  }

  const cells: Cell[] = []
  const px = (col: number) => col - (N - 1) / 2
  const pz = (row: number) => row - (N - 1) / 2

  /** 稳定的伪随机：同一格每次跑出来一样，重播时细节不会跳位置 */
  const hash = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
    return s - Math.floor(s)
  }

  const put = (
    x: number,
    y: number,
    z: number,
    color: THREE.Color,
    order: number,
    extra?: Partial<Cell>,
  ) => {
    cells.push({ x, y, z, color, order, ...extra })
  }

  /* ---- 1. 地形：台地 + 屋子下面一块缓坡，侧面按层理分色 ---- */
  const surface = new Map<string, number>()
  for (let row = 0; row < N; row++) {
    for (let col = 0; col < N; col++) {
      const mask = maskAt(col, row)
      if (mask < 0.05) continue
      // 整座岛是一块平顶台地：内部完全平（细节才有地方摆），只在边缘收 3~4 级崖
      const top = Math.max(1, Math.round(4.4 * smoothstep(0.42, 0.84, mask)))
      const bottom = Math.round(smoothstep(0.42, 0.95, mask) ** 1.5 * 6.4)
      surface.set(`${col},${row}`, top)
      const hueShift = (hash(col, row) - 0.5) * 0.05
      for (let y = -bottom; y < top; y++) {
        const depth = top - 1 - y
        let color: THREE.Color
        if (depth === 0) color = mask < 0.62 ? C.edge : C.grass
        else if (depth < 3) color = C.dirt
        else color = Math.floor(depth / 2) % 2 === 0 ? C.deep : C.deep2
        // 少量石块嵌在土里，侧面不会是一整片纯色
        if (depth >= 3 && (col * 31 + row * 17 + y * 7) % 47 === 0) color = C.stone
        if (depth === 0 && mask >= 0.62) color = color.clone().offsetHSL(0, 0, hueShift)
        cells.push({ x: px(col), y, z: pz(row), color, order: y + bottom + (col + row) * 0.1 })
      }
    }
  }

  const surfaceAt = (col: number, row: number) => surface.get(`${col},${row}`) ?? 2

  /** 已占用的格子：撒花草时避开房子、路、水塘 */
  const occupied = new Set<string>()
  const mark = (col: number, row: number) => occupied.add(`${col},${row}`)
  const isFree = (col: number, row: number) =>
    !occupied.has(`${col},${row}`) && surface.has(`${col},${row}`)

  /** 把某格最上面那块换成指定颜色（石板路 / 水塘用） */
  const repaintTop = (col: number, row: number, color: THREE.Color, dropTo?: number) => {
    const top = surface.get(`${col},${row}`)
    if (top === undefined) return
    for (let i = cells.length - 1; i >= 0; i--) {
      const c = cells[i]
      if (!c || Math.abs(c.x - px(col)) > 0.01 || Math.abs(c.z - pz(row)) > 0.01) continue
      if (c.y !== top - 1) continue
      c.color = color
      // 水面下沉一格，看起来是个池子而不是贴在地上的色块
      if (dropTo !== undefined) {
        c.y = top - dropTo
        c.size = 1
      }
      return
    }
  }

  /* ---- 2. 小屋：13×13，正面朝 +z（对着镜头） ---- */
  const houseCol = 16
  const houseRow = 14
  const HX = 6
  const HZ = 6
  const wallH = 5

  // 地基取整片范围的最高点，坡地上一半陷进土里就废了
  let base = 0
  for (let dz = -HZ; dz <= HZ; dz++) {
    for (let dx = -HX; dx <= HX; dx++)
      base = Math.max(base, surfaceAt(houseCol + dx, houseRow + dz))
  }

  // 地基：从各自地表填到 base，避免悬空；顶上铺一层石地板
  for (let dz = -HZ; dz <= HZ; dz++) {
    for (let dx = -HX; dx <= HX; dx++) {
      const col = houseCol + dx
      const row = houseRow + dz
      mark(col, row)
      for (let y = surfaceAt(col, row); y < base; y++) put(px(col), y, pz(row), C.stoneDark, y + 4)
      put(px(col), base, pz(row), C.stone, base + 5)
    }
  }

  // 墙体：一圈 1 格厚，四角立柱；正面门 + 两扇大窗，背面两扇小窗，两侧各一扇
  for (let dz = -HZ; dz <= HZ; dz++) {
    for (let dx = -HX; dx <= HX; dx++) {
      const onX = Math.abs(dx) === HX
      const onZ = Math.abs(dz) === HZ
      if (!onX && !onZ) continue
      const corner = onX && onZ
      for (let h = 1; h <= wallH; h++) {
        const y = base + h
        let color: THREE.Color = corner ? C.post : C.wall
        // 门洞：正面正中，2 格高
        if (dz === HZ && dx === 0 && h <= 2) color = C.door
        // 正面两扇大窗（各 2 格宽 2 格高）
        if (dz === HZ && (Math.abs(dx) === 3 || Math.abs(dx) === 4) && h >= 2 && h <= 3)
          color = C.glass
        // 背面两扇小窗
        if (dz === -HZ && Math.abs(dx) === 1 && h >= 2 && h <= 3) color = C.glass
        // 两侧各一扇
        if (onX && dz === 0 && h >= 2 && h <= 3) color = C.glass
        // 窗上方的木过梁：窗框才收得住
        if (dz === HZ && h === 4 && Math.abs(dx) >= 3 && Math.abs(dx) <= 4) color = C.post
        if (onX && dz === 0 && h === 4) color = C.post
        put(px(houseCol) + dx, y, pz(houseRow) + dz, color, base + 6 + h)
      }
    }
  }
  // 门楣
  put(px(houseCol), base + 3, pz(houseRow) + HZ, C.post, base + 12)

  // 屋顶：山墙式六层收分，两侧各出檐一格
  const roofLayers = [
    { halfX: 7, halfZ: 7 },
    { halfX: 6, halfZ: 7 },
    { halfX: 5, halfZ: 6 },
    { halfX: 4, halfZ: 5 },
    { halfX: 3, halfZ: 4 },
    { halfX: 2, halfZ: 3 },
  ]
  roofLayers.forEach((layer, i) => {
    const y = base + wallH + 1 + i
    const top = i === roofLayers.length - 1
    for (let dz = -layer.halfZ; dz <= layer.halfZ; dz++) {
      for (let dx = -layer.halfX; dx <= layer.halfX; dx++) {
        // 烟囱位置留空，不然两层方块互相 z-fighting
        if (dx >= 4 && dx <= 5 && dz >= 2 && dz <= 3) continue
        put(px(houseCol) + dx, y, pz(houseRow) + dz, top ? C.roofTop : C.roof, base + wallH + i + 8)
      }
    }
  })

  // 烟囱：石砌 2×2，穿过屋顶再高出三格，顶上收一圈深色
  for (let dx = 4; dx <= 5; dx++) {
    for (let dz = 2; dz <= 3; dz++) {
      for (let y = base + wallH + 1; y <= base + wallH + 8; y++) {
        const cap = y === base + wallH + 8
        put(px(houseCol) + dx, y, pz(houseRow) + dz, cap ? C.stoneDark : C.stone, base + wallH + 6)
      }
    }
  }

  // 门前场院 + 通往岛边的石板路（隔几格错一格，像随手铺的）
  for (let dz = 1; dz <= 2; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      repaintTop(houseCol + dx, houseRow + HZ + dz, C.path)
      mark(houseCol + dx, houseRow + HZ + dz)
    }
  }
  for (let row = houseRow + HZ + 3; row <= houseRow + 11; row++) {
    const half = row % 4 === 0 ? 1 : 0
    for (let dx = -half; dx <= half; dx++) {
      if (hash(row, dx) > 0.82) continue
      repaintTop(houseCol + dx, row, C.path)
      mark(houseCol + dx, row)
    }
  }

  /* ---- 3. 地面细节：水塘 / 栅栏 / 灯 / 花箱 / 柴堆 ---- */
  // 水塘：4×4 外圈石砌，中间 2×2 水面下沉一格
  const pondCol = 19
  const pondRow = 21
  for (let dz = 0; dz < 5; dz++) {
    for (let dx = 0; dx < 5; dx++) {
      const inner = dx > 0 && dx < 4 && dz > 0 && dz < 4
      repaintTop(pondCol + dx, pondRow + dz, inner ? C.water : C.stone, inner ? 1.1 : undefined)
      mark(pondCol + dx, pondRow + dz)
    }
  }

  // 前院栅栏：柱子 + 两道横杆，正面留出门洞
  const fenceRow = houseRow + 8
  const fenceFrom = houseCol - 6
  const fenceTo = houseCol + 6
  for (let col = fenceFrom; col <= fenceTo; col++) {
    if (col >= houseCol - 1 && col <= houseCol + 1) continue
    // 栅栏正好压在地形台阶上，取内侧一格的高度当基准，柱子才不会被草埋掉
    const g = Math.max(
      surface.get(`${col},${fenceRow}`) ?? 0,
      surface.get(`${col},${fenceRow - 1}`) ?? 0,
    )
    put(px(col), g, pz(fenceRow), C.fence, g + 6, { box: [0.2, 1.05, 0.2] })
    mark(col, fenceRow)
  }
  const railSpans: [number, number][] = [
    [fenceFrom, houseCol - 2],
    [houseCol + 2, fenceTo],
  ]
  for (const [a, b] of railSpans) {
    const g = surface.get(`${a},${fenceRow}`)
    if (g === undefined) continue
    for (const h of [0.45, 0.82]) {
      put((px(a) + px(b)) / 2, g + h, pz(fenceRow), C.fence, g + 6, {
        box: [b - a + 0.22, 0.1, 0.09],
      })
    }
  }

  // 门口两盏灯：细杆 + 尖顶暖光
  for (const dx of [-2, 2]) {
    const col = houseCol + dx
    const row = houseRow + HZ + 1
    const g = surfaceAt(col, row)
    put(px(col), g, pz(row), C.post, g + 6, { box: [0.18, 1.2, 0.18] })
    put(px(col), g + 1.2, pz(row), C.pollen, g + 7, { size: 0.5, glow: true })
    put(px(col), g + 1.7, pz(row), C.roof, g + 7, { box: [0.62, 0.16, 0.62] })
  }

  // 窗前花箱：木槽 + 探出来的花
  for (const dx of [-4, -3, 3, 4]) {
    const col = houseCol + dx
    const row = houseRow + HZ + 1
    const g = surfaceAt(col, row)
    put(px(col), g + 0.55, pz(row), C.fence, g + 7, { box: [0.9, 0.26, 0.34] })
    put(px(col), g + 0.81, pz(row), dx < 0 ? C.petal : C.pollen, g + 8, { size: 0.3 })
  }

  // 柴堆：三根横放的原木 + 两根压在上面的
  const woodCol = 9
  const woodRow = 21
  for (let i = 0; i < 3; i++) {
    put(px(woodCol) + i * 0.32 - 0.32, surfaceAt(woodCol, woodRow), pz(woodRow), C.trunk, 20, {
      box: [0.3, 0.3, 1.7],
    })
  }
  for (let i = 0; i < 2; i++) {
    put(
      px(woodCol) + i * 0.32 - 0.16,
      surfaceAt(woodCol, woodRow) + 0.3,
      pz(woodRow),
      C.trunk,
      21,
      {
        box: [0.3, 0.3, 1.7],
      },
    )
  }
  mark(woodCol, woodRow)

  /* ---- 3.5 菜畦 / 木桥 / 路灯 / 岩石 / 蘑菇 / 旗杆 / 浮空碎石 ---- */
  // 菜畦：4×4，土垄与浅土交替，垄上两排嫩芽
  const farmCol = 4
  const farmRow = 11
  for (let dz = 0; dz < 4; dz++) {
    for (let dx = 0; dx < 4; dx++) {
      const col = farmCol + dx
      const row = farmRow + dz
      if (!surface.has(`${col},${row}`)) continue
      mark(col, row)
      const ridge = dz % 2 === 0
      repaintTop(col, row, ridge ? C.soil : C.soilLight)
      if (!ridge) continue
      const g = surfaceAt(col, row)
      for (const off of [-0.22, 0.22]) {
        put(px(col), g, pz(row) + off, C.sprout, g + 5, { size: 0.24 })
      }
    }
  }

  // 木桥：横跨水塘，四块桥板架在池沿上
  for (let dz = 0; dz < 5; dz++) {
    const row = pondRow + dz
    const g = surfaceAt(pondCol, row)
    put(px(pondCol) + 2, g - 0.05, pz(row), C.fence, g + 7, { box: [1.9, 0.14, 0.94] })
  }

  // 岩石：几块大小不一的石头散在岛侧
  const rocks: [number, number, number][] = [
    [25, 20, 0.86],
    [24, 22, 0.6],
    [22, 24, 0.52],
    [8, 22, 0.7],
  ]
  for (const [rc, rr, rs] of rocks) {
    if (!surface.has(`${rc},${rr}`)) continue
    const g = surfaceAt(rc, rr)
    put(px(rc), g, pz(rr), C.stone, g + 4, { size: rs })
  }

  // 蘑菇：红伞白杆，散在树根边
  const mushrooms: [number, number][] = [
    [7, 15],
    [24, 11],
    [7, 19],
  ]
  for (const [mc, mr] of mushrooms) {
    if (!surface.has(`${mc},${mr}`)) continue
    const g = surfaceAt(mc, mr)
    put(px(mc), g, pz(mr), C.wall, g + 5, { box: [0.14, 0.26, 0.14] })
    put(px(mc), g + 0.26, pz(mr), C.mushroom, g + 6, { box: [0.36, 0.16, 0.36] })
  }

  // 旗杆：岛边一根细杆 + 三块紫旗
  const flagCol = 23
  const flagRow = 19
  if (surface.has(`${flagCol},${flagRow}`)) {
    const g = surfaceAt(flagCol, flagRow)
    mark(flagCol, flagRow)
    put(px(flagCol), g, pz(flagRow), C.post, g + 7, { box: [0.16, 4.2, 0.16] })
    for (let k = 0; k < 3; k++) {
      put(px(flagCol) + 0.44, g + 2.6 + k * 0.6, pz(flagRow), C.flag, g + 8, {
        box: [0.78, 0.6, 0.1],
      })
    }
  }

  /* ---- 4. 三棵树：树干 3~5 格 + 两色树冠 ---- */
  const trees: [number, number, number][] = [
    [7, 12, 5],
    [24, 14, 5],
    [7, 7, 4],
  ]
  trees.forEach(([tc, tr, th], ti) => {
    const g = surfaceAt(tc, tr)
    mark(tc, tr)
    for (let y = 0; y < th; y++) {
      put(px(tc), g + y, pz(tr), C.trunk, g + y + ti)
    }
    const layers = [
      { r: 2, y: 0 },
      { r: 2, y: 1 },
      { r: 1, y: 2 },
    ]
    layers.forEach((layer, li) => {
      for (let dz = -layer.r; dz <= layer.r; dz++) {
        for (let dx = -layer.r; dx <= layer.r; dx++) {
          if (layer.r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue
          if (layer.r === 1 && Math.abs(dx) === 1 && Math.abs(dz) === 1) continue
          const dark = (dx + dz + li) % 3 === 0
          put(
            px(tc) + dx,
            g + th + layer.y,
            pz(tr) + dz,
            dark ? C.leaf2 : C.leaf,
            g + th + layer.y + ti,
          )
        }
      }
    })
  })

  // 灌木：三丛矮球，只到膝盖高
  const bushes: [number, number][] = [
    [12, 22],
    [20, 22],
    [8, 17],
  ]
  bushes.forEach(([bc, br]) => {
    const g = surfaceAt(bc, br)
    mark(bc, br)
    for (const [dx, dz, size] of [
      [0, 0, 0.78],
      [0.5, 0.3, 0.5],
      [-0.4, 0.4, 0.44],
    ] as [number, number, number][]) {
      put(px(bc) + dx, g, pz(br) + dz, size > 0.6 ? C.leaf : C.leaf2, g + 6, { size })
    }
  })

  /* ---- 5. 撒花草与石子：避开已占用的格子 ---- */
  for (let row = 1; row < N - 1; row++) {
    for (let col = 1; col < N - 1; col++) {
      if (!isFree(col, row)) continue
      if (maskAt(col, row) < 0.55) continue
      const r = hash(col * 3.1, row * 1.7)
      const g = surfaceAt(col, row)
      if (r > 0.93) put(px(col), g, pz(row), C.leaf2, g + 4, { size: 0.24 + (r - 0.93) * 1.6 })
      else if (r > 0.9)
        put(px(col), g, pz(row), r > 0.93 ? C.petal : C.pollen, g + 4, { size: 0.32 })
      else if (r < 0.015) put(px(col), g, pz(row), C.stone, g + 4, { size: 0.44 })
    }
  }

  // 窗玻璃单独标成自发光
  cells.forEach((cell) => {
    if (cell.color === C.glass) cell.glow = true
  })

  /* ---- 6. 实例化 ---- */
  const group = new THREE.Group()
  group.position.set(3.4, 0.6, 0)
  group.scale.setScalar(GROUP_SCALE)
  scene.add(group)

  // 屋里的暖光：从门与窗的位置往外打，草面与墙脚会被照亮
  const warmA = new THREE.PointLight(0xff9f5a, 42, 15, 2)
  warmA.position.set(px(houseCol), base + 1.7, pz(houseRow) + HZ + 0.3)
  group.add(warmA)
  const warmB = new THREE.PointLight(0xffc07a, 16, 10, 2)
  warmB.position.set(px(houseCol) - 2.4, base + 1.1, pz(houseRow) + HZ + 2.4)
  group.add(warmB)

  /* 远处星点：只画点，不贴任何背景图 */
  const starCount = 460
  const starPos = new Float32Array(starCount * 3)
  for (let i = 0; i < starCount; i++) {
    const r = 46 + Math.random() * 26
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(Math.random() * 0.8 + 0.05)
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r
    starPos[i * 3 + 1] = Math.cos(phi) * r * 0.7 + 5
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: 0xc9d4ff,
      size: 0.4,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.7,
    }),
  )
  scene.add(stars)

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

  /* 自发光覆盖层：窗与门灯，用不受光照影响的暖色方块盖在主体上 */
  const glowCells: number[] = []
  cells.forEach((cell, i) => {
    if (cell.glow) glowCells.push(i)
  })
  const glowIndex = new Map<number, number>()
  glowCells.forEach((cellIdx, gi) => glowIndex.set(cellIdx, gi))
  const glowMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(CUBE * 1.04, CUBE * 1.04, CUBE * 1.04),
    new THREE.MeshBasicMaterial({ color: 0xffbf85 }),
    Math.max(1, glowCells.length),
  )
  glowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  group.add(glowMesh)

  const dummy = new THREE.Object3D()
  /** 每块的动画状态：0 = 还在下面，1 = 就位 */
  const appear = new Float32Array(cells.length)
  const lift = new Float32Array(cells.length)
  const delay = new Float32Array(cells.length)
  /** 1 = 这一块的矩阵还需要重写；就位且静止的块逐帧跳过，4000 个实例不至于每帧全算 */
  const dirty = new Uint8Array(cells.length).fill(1)
  const maxOrder = cells.reduce((m, c) => Math.max(m, c.order), 0)

  cells.forEach((cell, i) => {
    delay[i] = (cell.order / Math.max(1, maxOrder)) * 0.9
  })

  let buildClock = 0
  const replay = () => {
    buildClock = 0
    appear.fill(0)
    dirty.fill(1)
  }

  const write = () => {
    let touched = false
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i]
      if (!cell) continue
      const t = appear[i] ?? 0
      const liftY = lift[i] ?? 0
      if (!dirty[i] && t >= 1 && Math.abs(liftY) < 0.0005) continue
      const drop = (1 - t) * 9
      const grow = 0.4 + 0.6 * t
      const h = cell.box ? cell.box[1] : (cell.size ?? 1)
      dummy.position.set(cell.x, cell.y + h / 2 - drop + liftY, cell.z)
      if (cell.box) dummy.scale.set(cell.box[0] * grow, cell.box[1] * grow, cell.box[2] * grow)
      else dummy.scale.setScalar(grow * (cell.size ?? 1))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      const gi = glowIndex.get(i)
      if (gi !== undefined) glowMesh.setMatrixAt(gi, dummy.matrix)
      dirty[i] = t >= 1 && Math.abs(liftY) < 0.0005 ? 0 : 1
      touched = true
    }
    if (touched) {
      mesh.instanceMatrix.needsUpdate = true
      glowMesh.instanceMatrix.needsUpdate = true
    }
  }

  /* ---- 悬停：指针压到哪一块就抬起哪一块 ---- */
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
  const rot = { y: 0.45, x: 0 }
  const spin = { y: 0, x: 0 }

  stage.onClick(() => {
    replay()
  })

  /* 拖拽自己挂在 window 上：舞台里的指针状态在按住时会被浏览器吞掉，不可靠 */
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
  const onDownLocal = (event: PointerEvent) => {
    if (event.button !== 0) return
    drag.active = true
    drag.x = event.clientX
    drag.y = event.clientY
    window.addEventListener('pointermove', onWinMove, { passive: true })
    window.addEventListener('pointerup', onWinUp)
    window.addEventListener('pointercancel', onWinUp)
  }
  stopDrag = () => {
    drag.active = false
    window.removeEventListener('pointermove', onWinMove)
    window.removeEventListener('pointerup', onWinUp)
    window.removeEventListener('pointercancel', onWinUp)
    host.removeEventListener('pointerdown', onDownLocal)
  }
  host.addEventListener('pointerdown', onDownLocal)

  stage.onFrame((dt) => {
    buildClock += dt
    const p = stage?.pointer

    if (p?.inside && !p.down) setHovered(pick(p.x, p.y))
    else setHovered(-1)

    if (!p?.down) {
      rot.y += spin.y + dt * 0.06
      rot.x = THREE.MathUtils.clamp(rot.x + spin.x, -0.35, 0.35)
      spin.y *= 0.94
      spin.x *= 0.92
      rot.x *= 0.99
    }
    group.rotation.y = rot.y
    group.rotation.x = rot.x * 0.5

    // 建造：每块按 delay 依次从下方升起，缓出
    const stride = 0.42
    for (let i = 0; i < cells.length; i++) {
      const t = THREE.MathUtils.clamp((buildClock - (delay[i] ?? 0) * stride * 3) / 0.42, 0, 1)
      appear[i] = 1 - (1 - t) ** 3
      const want = hoveredCell === i ? 0.34 : 0
      lift[i] = (lift[i] ?? 0) + (want - (lift[i] ?? 0)) * Math.min(1, dt * 12)
    }
    write()

    // 用视口宽度判断竖屏，而不是场景格子的宽高比：宽屏下格子本身可能是竖的
    const portrait = window.innerWidth < 900
    const baseX = portrait ? 0 : 3.4
    group.position.x = baseX
    group.scale.setScalar(portrait ? GROUP_SCALE * 0.52 : GROUP_SCALE)

    // 镜头：按世界尺寸的包围盒拟合，格子偏窄时自动退远，岛体不会被裁
    const effScale = portrait ? GROUP_SCALE * 0.52 : GROUP_SCALE
    const tanHalf = Math.tan((30 * Math.PI) / 360)
    const aspect = stage ? stage.width / Math.max(1, stage.height) : 1
    const fillW = portrait ? 0.8 : 0.8
    const fillH = portrait ? 0.76 : 0.9
    // 包围盒（世界单位）：岛 30 格 × 0.57 ≈ 17 宽；从岛底到烟囱约 15 高
    const boxW = 30 * effScale * 1.06
    const boxH = (portrait ? 26 : 26) * effScale
    const fitW = boxW / (2 * tanHalf * aspect * fillW)
    const fitH = boxH / (2 * tanHalf * fillH)
    const camZ = Math.max(fitW, fitH) + 1.5

    const pointerX = p?.inside ? p.x : 0
    const pointerY = p?.inside ? p.y : 0
    camera.position.x += (baseX - 0.2 + pointerX * 1.6 - camera.position.x) * Math.min(1, dt * 2)
    camera.position.y +=
      ((portrait ? 14 : 11) + pointerY * 1.2 - camera.position.y) * Math.min(1, dt * 2)
    camera.position.z += (camZ - camera.position.z) * Math.min(1, dt * 2)
    camera.lookAt(baseX + (portrait ? 0 : 1.6), portrait ? 3.2 : 1.8, 0)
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
