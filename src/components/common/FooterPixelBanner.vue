<!--
  FooterPixelBanner —— 页脚横幅（像素字 + 方块碎裂交互）

  做法：
  1. 文字先画进一张 1/6 分辨率的离屏画布，再关掉 imageSmoothing 放大回来 ——
     得到的是真·像素字（每个像素 6px 见方），不是加了滤镜的矢量字。
     全程以「设备像素」为单位算坐标，所以 Retina 下也不会糊。
  2. 横幅持续横向滚动，不做「悬停暂停」：交互是叠加的，不打断滚动。
  3. 指针扫过的方块会被挖掉：按 6px 网格维护一份损伤值，损伤高的块带位移飞散，
     指针离开后一块块自己长回来；点一下是范围更大的冲击波。
  4. 只对损伤不为零的格子做清除/重绘，全屏逐格绘制会掉帧。

  prefers-reduced-motion：不滚动、不碎裂，只留一张像素字静帧。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(defineProps<{ text?: string; speed?: number }>(), {
  text: 'LuminolCraft',
  speed: 46,
})

const hostRef = ref<HTMLDivElement | null>(null)
const cvRef = ref<HTMLCanvasElement | null>(null)

/** 指针影响半径（CSS px） */
const REACH = 118

let ctx: CanvasRenderingContext2D | null = null
let low: HTMLCanvasElement | null = null
let tileW = 0
let lowH = 0
let cssW = 0
let cssH = 0
let devW = 0
let devH = 0
let dpr = 1
/** 一块像素在设备像素里的边长（整数，保证放大后是硬边） */
let block = 6
let offset = 0
let raf = 0
let last = 0
let damage = new Float32Array(0)
let cols = 0
let rows = 0
const pointer = { x: -9999, y: -9999, on: false }
let ro: ResizeObserver | null = null
let mo: MutationObserver | null = null
const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** 三个颜色都从宿主元素的 CSS 变量取，深浅主题各一套（见 style） */
interface BannerColors {
  ink: string
  dim: string
  dot: string
}
let colors: BannerColors = {
  ink: 'rgba(185, 165, 255, 0.62)',
  dim: 'rgba(185, 165, 255, 0.4)',
  dot: 'rgba(236, 230, 255, 0.78)',
}

function readColors() {
  const host = hostRef.value
  if (!host) return
  const cs = getComputedStyle(host)
  const pick = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback
  colors = {
    ink: pick('--pix-ink', colors.ink),
    dim: pick('--pix-dim', colors.dim),
    dot: pick('--pix-dot', colors.dot),
  }
}

const fontOf = (size: number) =>
  `700 ${size}px "MiSans VF", MiSans, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`

/** 低分辨率的一块「砖」：主字 + 紫色方点 + since 2025，尺寸都是 block 的整数倍
 *
 *  字号不按 font-size 猜：拉丁字母的墨迹只有约 0.73em，按 em 算会「字看着小、上下空一截」。
 *  这里先用 measureText 量出实际墨迹高，再反推字号，最后用墨迹把字在砖里垂直居中。
 */
function buildTile() {
  const probe = document.createElement('canvas').getContext('2d')
  if (!probe) return
  // 砖高 = 容器高，字满铺这一条
  const height = Math.ceil(devH / block) * block
  const targetInk = height * 0.82

  const inkOf = (s: number) => {
    probe.font = fontOf(s)
    const m = probe.measureText(props.text)
    return {
      m,
      asc: m.actualBoundingBoxAscent || s * 0.72,
      desc: m.actualBoundingBoxDescent || s * 0.02,
    }
  }

  // 迭代三次足够收敛：initial → 按比例修正 → 微调
  let size = Math.round(height)
  for (let i = 0; i < 4; i++) {
    const { asc, desc } = inkOf(size)
    const ink = asc + desc
    if (Math.abs(ink - targetInk) <= 1.5) break
    size = Math.max(8, Math.round((size * targetInk) / ink))
  }
  const { m: tm, asc, desc } = inkOf(size)
  const baseline = Math.round((height - (asc + desc)) / 2 + asc)

  const dot = Math.round(size * 0.1)
  const gap = Math.round(size * 0.24)
  const textW = tm.width
  const label = 'since 2025'
  const labelSize = Math.round(size * 0.42)
  probe.font = fontOf(labelSize)
  const labelW = probe.measureText(label).width

  const width = Math.ceil((textW + dot * 2 + gap * 4 + labelW) / block) * block

  low = document.createElement('canvas')
  low.width = Math.ceil(width / block)
  low.height = Math.ceil(height / block)
  tileW = low.width * block
  lowH = low.height * block
  const c = low.getContext('2d')
  if (!c) return
  c.clearRect(0, 0, low.width, low.height)
  c.scale(1 / block, 1 / block)
  c.textBaseline = 'alphabetic'

  // 主字用品牌紫的亮档（#a78bfa），暗底上比深紫更透气
  c.fillStyle = colors.ink
  c.font = fontOf(size)
  c.fillText(props.text, 0, baseline)

  let x = textW + gap
  // 分隔方点压一档近白，和紫字拉开层次
  c.fillStyle = colors.dot
  c.fillRect(x, baseline - dot, dot, dot)

  x += dot + gap
  c.fillStyle = colors.dim
  c.font = fontOf(labelSize)
  c.fillText(label, x, baseline - size * 0.03)
}

function resize() {
  const host = hostRef.value
  const cv = cvRef.value
  if (!host || !cv) return
  const rect = host.getBoundingClientRect()
  if (rect.width < 2) return
  cssW = rect.width
  cssH = rect.height
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  block = Math.max(4, Math.round(6 * dpr))
  devW = Math.round(cssW * dpr)
  devH = Math.round(cssH * dpr)
  cv.width = devW
  cv.height = devH
  ctx = cv.getContext('2d')
  if (!ctx) return
  readColors()
  buildTile()
  cols = Math.ceil(devW / block)
  rows = Math.ceil(devH / block)
  damage = new Float32Array(cols * rows)
}

/** 当前帧贴图起点（设备像素，负值） */
function tileStart() {
  return -(((offset % tileW) + tileW) % tileW)
}

function drawBase() {
  if (!ctx || !low) return
  ctx.imageSmoothingEnabled = false
  const start = tileStart()
  for (let x = start; x < devW; x += tileW) {
    ctx.drawImage(low, 0, 0, low.width, low.height, Math.round(x), 0, tileW, lowH)
  }
}

/** 指针附近按网格挖块：先清原位，再画飞散的块 */
function breakPixels(step: number, time: number) {
  if (!ctx || !low) return
  const reachDev = REACH * dpr
  const px0 = pointer.x * dpr
  const py0 = pointer.y * dpr
  const start = tileStart()

  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const i = cy * cols + cx
      let v = damage[i]!
      if (pointer.on && step > 0) {
        const dx = cx * block + block / 2 - px0
        const dy = cy * block + block / 2 - py0
        const d = Math.hypot(dx, dy)
        if (d < reachDev) v = Math.min(1, v + (1 - d / reachDev) * step * 3.6)
      }
      if (step > 0 && v > 0) v = Math.max(0, v - step * 1.05)
      damage[i] = v
      if (v <= 0.02) continue

      ctx.clearRect(cx * block, cy * block, block, block)
      if (v > 0.9) continue

      const seed = ((cx * 73856093) ^ (cy * 19349663)) >>> 0
      const ang = (seed % 628) / 100 + Math.sin(time * 2 + seed * 0.01) * 0.6
      const dist = v * v * 48 * dpr
      const ox = Math.cos(ang) * dist
      const oy = Math.sin(ang) * dist * 0.7 + v * v * 34 * dpr

      const sx = (((cx * block - start) % tileW) + tileW) % tileW
      const sy = cy * block
      ctx.globalAlpha = 1 - v * 0.6
      ctx.drawImage(
        low,
        Math.floor(sx / block),
        Math.floor(sy / block),
        1,
        1,
        Math.round(cx * block + ox),
        Math.round(cy * block + oy),
        block,
        block,
      )
      ctx.globalAlpha = 1
    }
  }
}

function tick(now: number) {
  raf = requestAnimationFrame(tick)
  const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016
  last = now
  const time = now / 1000
  if (!reduce) offset += props.speed * dpr * dt
  if (!ctx) return
  ctx.clearRect(0, 0, devW, devH)
  drawBase()
  breakPixels(reduce ? 0 : dt, time)
}

function onMove(e: PointerEvent) {
  const cv = cvRef.value
  if (!cv) return
  const r = cv.getBoundingClientRect()
  pointer.x = e.clientX - r.left
  pointer.y = e.clientY - r.top
  pointer.on = true
}

function onLeave() {
  pointer.on = false
  pointer.x = -9999
  pointer.y = -9999
}

/** 点一下：范围内一次性打碎（冲击波），随后自动长回 */
function onDown(e: PointerEvent) {
  onMove(e)
  const cx = Math.round((pointer.x * dpr) / block)
  const cy = Math.round((pointer.y * dpr) / block)
  const r = Math.ceil((REACH * 1.5 * dpr) / block)
  for (let y = Math.max(0, cy - r); y < Math.min(rows, cy + r); y++) {
    for (let x = Math.max(0, cx - r); x < Math.min(cols, cx + r); x++) {
      const d = Math.hypot(x - cx, y - cy)
      if (d > r) continue
      damage[y * cols + x] = Math.max(damage[y * cols + x]!, 1 - d / r)
    }
  }
}

onMounted(() => {
  resize()
  const host = hostRef.value
  if (host) {
    ro = new ResizeObserver(resize)
    ro.observe(host)
    host.addEventListener('pointermove', onMove)
    host.addEventListener('pointerleave', onLeave)
    host.addEventListener('pointerdown', onDown)
  }
  mo = new MutationObserver(() => resize())
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  if (reduce) {
    window.requestAnimationFrame(() => {
      if (!ctx) return
      ctx.clearRect(0, 0, devW, devH)
      drawBase()
    })
    return
  }
  raf = requestAnimationFrame(tick)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  ro?.disconnect()
  mo?.disconnect()
  const host = hostRef.value
  host?.removeEventListener('pointermove', onMove)
  host?.removeEventListener('pointerleave', onLeave)
  host?.removeEventListener('pointerdown', onDown)
})
</script>

<template>
  <div ref="hostRef" class="pix">
    <canvas ref="cvRef" class="pix__cv" aria-hidden="true" />
    <span class="pix__sr">{{ text }} · since 2025</span>
  </div>
</template>

<style scoped>
.pix {
  /* 像素字三色：主字 / 小字 / 分隔方点 */
  --pix-ink: rgba(185, 165, 255, 0.62);
  --pix-dim: rgba(185, 165, 255, 0.4);
  --pix-dot: rgba(236, 230, 255, 0.78);
  position: relative;
  width: 100%;
  height: clamp(88px, 12.5vw, 186px);
  /* 字已经贴到砖的下沿，下面那排链接行需要一点呼吸 */
  margin-bottom: 10px;
  overflow: hidden;
  /* 两端淡出，滚动不会硬切边 */
  mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent);
  touch-action: pan-y;
  cursor: crosshair;
}
/* 浅色底上紫要沉一点、实一点，否则大字会糊成一片 */
[data-theme='light'] .pix {
  --pix-ink: rgba(76, 29, 149, 0.6);
  --pix-dim: rgba(76, 29, 149, 0.4);
  --pix-dot: rgba(76, 29, 149, 0.66);
}

.pix__cv {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
}
.pix__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
