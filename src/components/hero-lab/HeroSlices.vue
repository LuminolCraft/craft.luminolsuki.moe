<!--
  HeroSlices —— 头图示例 B：切片错位标题（Canvas）

  排版：居中超大标题（两行），下方一行说明 + 事实行，没有按钮。
  技术：标题在 Canvas 里按 6px 横条切片重绘；指针经过的那一段横条按「距指针远近」
        做水平错位，指针移动越快错位越大，停住后自动归位；指针处还会画一条品牌色扫描线。
        标题文字仍以 sr-only 的 h1 存在，读屏与搜索不受影响。
  交互：移动指针 → 标题像被磁场拉扯；快速划过 → 整行抖动；离开 → 复位。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { shotAt } from '@/config/home-content'

defineProps<{ compact?: boolean }>()

const TITLE_LINES = ['与朋友一起', '建造属于我们的世界']
const SUB = 'Java 版 · 无需正版账号 · 管理长期活跃，随时可以进来玩。'
const DAYS = Math.floor((Date.now() - new Date('2025-07-23T11:57:00+08:00').getTime()) / 86400000)

const hostRef = ref<HTMLElement | null>(null)
const cvRef = ref<HTMLCanvasElement | null>(null)
const bg = shotAt(0)

let ctx: CanvasRenderingContext2D | null = null
let off: HTMLCanvasElement | null = null
let cssW = 0
let cssH = 0
let dpr = 1
let raf = 0
const pointer = { x: -9999, y: -9999, px: -9999, py: -9999, vx: 0, on: false }
/** 0~1：指针带来的错位强度，离开后自己衰减 */
let energy = 0
let ro: ResizeObserver | null = null

const fontOf = (size: number) =>
  `700 ${size}px "MiSans VF", MiSans, -apple-system, "PingFang SC", sans-serif`

/** 把标题画进离屏画布，之后每帧只按横条取像素 */
function buildText() {
  const size = Math.round(Math.min(cssW * 0.072, 104))
  const lineH = Math.round(size * 1.22)
  off = document.createElement('canvas')
  off.width = Math.round(cssW * dpr)
  off.height = Math.round(cssH * dpr)
  const c = off.getContext('2d')
  if (!c) return
  c.scale(dpr, dpr)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = fontOf(size)
  c.fillStyle = 'rgba(248, 245, 255, 0.96)'
  const total = TITLE_LINES.length * lineH
  const startY = cssH / 2 - total / 2 + lineH / 2 - cssH * 0.06
  TITLE_LINES.forEach((line, i) => {
    c.fillText(line, cssW / 2, startY + i * lineH)
  })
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
  if (!ctx) return
  buildText()
}

function frame(now: number) {
  raf = requestAnimationFrame(frame)
  const t = now / 1000
  if (!ctx || !off) return

  // 指针能量：移动越快越高，离开后衰减
  const want = pointer.on ? Math.min(1, Math.abs(pointer.vx) / 30 + 0.2) : 0
  energy += (want - energy) * (want > energy ? 0.25 : 0.06)
  pointer.vx *= 0.86

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)

  const band = Math.max(4, Math.round(6 * dpr))
  const rows = Math.ceil(off.height / band)
  const px = pointer.x * dpr
  const py = pointer.y * dpr
  const sigma = 92 * dpr

  for (let i = 0; i < rows; i++) {
    const y = i * band
    let dx = 0
    if (energy > 0.01 && pointer.on) {
      const d = y + band / 2 - py
      const falloff = Math.exp(-(d * d) / (2 * sigma * sigma))
      dx = falloff * energy * (Math.sin(t * 6 + i * 0.55) * 13 + pointer.vx * 1.2) * dpr
      // 指针一侧的横条整体往反方向拉，拉扯感更明显
      dx += falloff * energy * (px - ctx.canvas.width / 2) * 0.012
      // 锁上限：再大就不是「被拉扯」，而是读不出字
      const cap = 26 * dpr
      dx = Math.max(-cap, Math.min(cap, dx))
    }
    ctx.drawImage(off, 0, y, off.width, band, dx, y, off.width, band)
  }

  // 指针处一条扫描线
  if (pointer.on) {
    const g = ctx.createLinearGradient(0, 0, ctx.canvas.width, 0)
    g.addColorStop(0, 'rgba(167, 139, 250, 0)')
    g.addColorStop(0.5, `rgba(167, 139, 250, ${0.35 + energy * 0.4})`)
    g.addColorStop(1, 'rgba(167, 139, 250, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, py, ctx.canvas.width, Math.max(1, dpr))
  }
}

function onMove(e: PointerEvent) {
  const host = hostRef.value
  if (!host) return
  const r = host.getBoundingClientRect()
  pointer.x = e.clientX - r.left
  pointer.y = e.clientY - r.top
  if (pointer.px > -9999) pointer.vx = pointer.x - pointer.px
  pointer.px = pointer.x
  pointer.py = pointer.y
  pointer.on = true
}

function onLeave() {
  pointer.on = false
  pointer.x = -9999
  pointer.y = -9999
  pointer.px = -9999
}

onMounted(() => {
  resize()
  const host = hostRef.value
  if (host) {
    ro = new ResizeObserver(resize)
    ro.observe(host)
    host.addEventListener('pointermove', onMove)
    host.addEventListener('pointerleave', onLeave)
  }
  raf = requestAnimationFrame(frame)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  ro?.disconnect()
  const host = hostRef.value
  host?.removeEventListener('pointermove', onMove)
  host?.removeEventListener('pointerleave', onLeave)
})
</script>

<template>
  <section class="hs" :class="{ 'is-compact': compact }">
    <div class="hs__bg" :style="{ backgroundImage: `url(${bg})` }" aria-hidden="true" />
    <div class="hs__scrim" aria-hidden="true" />

    <p class="hs__kicker">minecraft · 公益服务器</p>

    <div ref="hostRef" class="hs__stage">
      <canvas ref="cvRef" class="hs__cv" aria-hidden="true" />
      <h1 class="hs__sr">
        <template v-for="(l, i) in TITLE_LINES" :key="i">{{ l }}<br /></template>
      </h1>
    </div>

    <p class="hs__sub">{{ SUB }}</p>
    <div class="hs__facts">
      <span>子服 2</span>
      <span>地图重置 0</span>
      <span>已运行 {{ DAYS }} 天</span>
    </div>
    <p class="hs__hint" aria-hidden="true">移动指针拉扯标题</p>
  </section>
</template>

<style scoped>
.hs {
  position: relative;
  min-height: 88vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 120px 0 96px;
  overflow: hidden;
  background: #05050a;
}
.hs.is-compact {
  min-height: 0;
  padding: 56px 0 48px;
}

.hs__bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  filter: saturate(0.75) brightness(0.55);
  transform: scale(1.04);
}
.hs__scrim {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(180deg, rgba(3, 3, 8, 0.72), rgba(3, 3, 8, 0.5) 42%, rgba(3, 3, 8, 0.86)),
    radial-gradient(70% 60% at 50% 42%, rgba(147, 112, 219, 0.16), transparent 72%);
}

.hs__stage {
  position: relative;
  width: min(1240px, 100% - 48px);
  height: clamp(240px, 34vh, 340px);
  cursor: crosshair;
}
.hs.is-compact .hs__stage {
  height: clamp(200px, 26vh, 260px);
}
.hs__cv {
  display: block;
  width: 100%;
  height: 100%;
}
.hs__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

.hs__kicker {
  position: relative;
  margin: 0 0 14px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--primary-color);
}
.hs__facts {
  position: relative;
  display: flex;
  gap: 22px;
  margin-top: 16px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  color: rgba(242, 238, 252, 0.5);
}

.hs__sub {
  position: relative;
  margin: 24px 0 0;
  font-size: 14.5px;
  line-height: 1.7;
  color: rgba(242, 238, 252, 0.62);
  text-align: center;
}

.hs__hint {
  position: relative;
  margin: 18px 0 0;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.1em;
  color: rgba(242, 238, 252, 0.34);
}

@media (max-width: 900px) {
  .hs {
    padding: 96px 0 72px;
  }
  .hs__stage {
    width: calc(100% - 32px);
  }
  .hs__sub {
    padding: 0 20px;
  }
}
</style>
