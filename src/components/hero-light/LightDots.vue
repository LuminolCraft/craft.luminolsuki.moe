<!--
  LightDots —— 浅色头图示例 A：点阵潮汐

  满屏等距点阵，指针经过时按距离把点推开（弹簧 + 阻尼），松手/移开缓慢回位；
  点击给附近点一圈向外的初速度，形成扩散波。标题压在中央，四角是 mono 信息。

  做法：
  1. 点的基准位置只在 resize 时算一次，存成扁平数组；
  2. 每帧只遍历一遍：算推力 → 弹簧回位 → 阻尼 → 画；
  3. 全部点丢进同一个 path 一次 fill，避免逐点切 fillStyle（两千多个点逐点设样式会掉帧）。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import SplitText from '@/components/bits/SplitText.vue'

const TITLE = '与朋友一起，建造属于我们的世界'
const LEAD = 'Java 版，无需正版账号。纯净与综合两套玩法共用一张地图。'

/** 点间距（CSS px）：密度越高越细腻，代价是点数线性增长 */
const GAP = 22
/** 指针作用半径与推力 */
const REACH = 148
const FORCE = 0.9
const SPRING = 0.055
const DAMP = 0.9

const hostRef = ref<HTMLElement | null>(null)
const cvRef = ref<HTMLCanvasElement | null>(null)

let ctx: CanvasRenderingContext2D | null = null
let cssW = 0
let cssH = 0
let dpr = 1
let raf = 0
let ro: ResizeObserver | null = null

let count = 0
let bx = new Float32Array(0)
let by = new Float32Array(0)
let ox = new Float32Array(0)
let oy = new Float32Array(0)
let vx = new Float32Array(0)
let vy = new Float32Array(0)

const pointer = { x: -9999, y: -9999, on: false }

function build() {
  const cols = Math.floor(cssW / GAP) + 1
  const rows = Math.floor(cssH / GAP) + 1
  count = cols * rows
  bx = new Float32Array(count)
  by = new Float32Array(count)
  ox = new Float32Array(count)
  oy = new Float32Array(count)
  vx = new Float32Array(count)
  vy = new Float32Array(count)
  const offX = (cssW - (cols - 1) * GAP) / 2
  const offY = (cssH - (rows - 1) * GAP) / 2
  let i = 0
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      bx[i] = offX + c * GAP
      by[i] = offY + r * GAP
      i++
    }
  }
}

function resize() {
  const host = hostRef.value
  const cv = cvRef.value
  if (!host || !cv) return
  const r = host.getBoundingClientRect()
  if (r.width < 2) return
  cssW = r.width
  cssH = r.height
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  cv.width = Math.round(cssW * dpr)
  cv.height = Math.round(cssH * dpr)
  ctx = cv.getContext('2d')
  build()
}

function frame() {
  raf = requestAnimationFrame(frame)
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cssW, cssH)

  const px = pointer.x
  const py = pointer.y
  const reach2 = REACH * REACH

  ctx.beginPath()
  for (let i = 0; i < count; i++) {
    const baseX = bx[i] ?? 0
    const baseY = by[i] ?? 0
    let iox = ox[i] ?? 0
    let ioy = oy[i] ?? 0
    let ivx = vx[i] ?? 0
    let ivy = vy[i] ?? 0

    if (pointer.on) {
      const dx = baseX + iox - px
      const dy = baseY + ioy - py
      const d2 = dx * dx + dy * dy
      if (d2 < reach2 && d2 > 0.01) {
        const d = Math.sqrt(d2)
        const f = (1 - d / REACH) * FORCE
        ivx += (dx / d) * f
        ivy += (dy / d) * f
      }
    }
    // 弹簧回位 + 阻尼
    ivx += -iox * SPRING
    ivy += -ioy * SPRING
    ivx *= DAMP
    ivy *= DAMP
    iox += ivx
    ioy += ivy
    ox[i] = iox
    oy[i] = ioy
    vx[i] = ivx
    vy[i] = ivy

    const s = 2
    ctx.rect(baseX + iox - s / 2, baseY + ioy - s / 2, s, s)
  }
  ctx.fillStyle = 'rgba(124, 92, 220, 0.46)'
  ctx.fill()
}

function onMove(e: PointerEvent) {
  const host = hostRef.value
  if (!host) return
  const r = host.getBoundingClientRect()
  pointer.x = e.clientX - r.left
  pointer.y = e.clientY - r.top
  pointer.on = true
}

function onLeave() {
  pointer.on = false
  pointer.x = -9999
  pointer.y = -9999
}

/** 点击：给半径内的点一圈向外的初速度 */
function onDown(e: PointerEvent) {
  onMove(e)
  const R = 190
  for (let i = 0; i < count; i++) {
    const dx = (bx[i] ?? 0) - pointer.x
    const dy = (by[i] ?? 0) - pointer.y
    const d = Math.hypot(dx, dy)
    if (d > R || d < 0.01) continue
    const f = ((1 - d / R) ** 2) * 9
    vx[i] = (vx[i] ?? 0) + (dx / d) * f
    vy[i] = (vy[i] ?? 0) + (dy / d) * f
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
  raf = requestAnimationFrame(frame)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  ro?.disconnect()
  const host = hostRef.value
  host?.removeEventListener('pointermove', onMove)
  host?.removeEventListener('pointerleave', onLeave)
  host?.removeEventListener('pointerdown', onDown)
})
</script>

<template>
  <section ref="hostRef" class="ld">
    <canvas ref="cvRef" class="ld__cv" aria-hidden="true" />

    <div class="ld__inner">
      <p class="ld__eyebrow"><i aria-hidden="true" />MINECRAFT · 公益服务器</p>
      <SplitText
        tag="h1"
        class="ld__title"
        :text="TITLE"
        :from="{ y: 26 }"
        :to="{ y: 0 }"
        :delay="26"
        :duration="0.7"
        stagger-from="center"
      />
      <p class="ld__lead">{{ LEAD }}</p>
    </div>

    <p class="ld__corner ld__corner--tl" aria-hidden="true">GRID 22 px</p>
    <p class="ld__corner ld__corner--tr" aria-hidden="true">POINTER / CLICK</p>
    <p class="ld__corner ld__corner--bl" aria-hidden="true">LUMINOLCRAFT</p>
  </section>
</template>

<style scoped>
.ld {
  position: relative;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 120px 0 96px;
  overflow: hidden;
  background: var(--background-color);
  color: var(--text-color);
}
@supports (min-height: 100svh) {
  .ld {
    min-height: 100svh;
  }
}
.ld__cv {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.ld__inner {
  position: relative;
  z-index: 2;
  width: min(1040px, 100% - 64px);
  text-align: center;
  /* 标题区压一层纸色，点阵不穿字 */
  padding: 40px 24px;
  background: radial-gradient(
    ellipse at center,
    color-mix(in srgb, var(--background-color) 96%, transparent) 0%,
    color-mix(in srgb, var(--background-color) 66%, transparent) 52%,
    transparent 86%
  );
}
.ld__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 24px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 62%, transparent);
}
.ld__eyebrow i {
  width: 22px;
  height: 1px;
  background: var(--primary-color);
}
.ld__title {
  margin: 0;
  font-size: clamp(2.3rem, 5.4vw, 4.4rem);
  font-weight: 700;
  line-height: 1.14;
  letter-spacing: -0.03em;
  text-wrap: balance;
}
.ld__lead {
  max-width: 46ch;
  margin: 22px auto 0;
  font-size: 15.5px;
  line-height: 1.7;
  color: color-mix(in srgb, var(--text-color) 62%, transparent);
}
.ld__corner {
  position: absolute;
  z-index: 2;
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 32%, transparent);
}
.ld__corner--tl {
  top: 100px;
  left: 40px;
}
.ld__corner--tr {
  top: 100px;
  right: 40px;
}
.ld__corner--bl {
  bottom: 36px;
  left: 40px;
}
@media (max-width: 900px) {
  .ld {
    padding: 104px 0 80px;
  }
  .ld__title {
    font-size: clamp(1.8rem, 7.4vw, 2.8rem);
  }
  .ld__corner {
    display: none;
  }
}
</style>
