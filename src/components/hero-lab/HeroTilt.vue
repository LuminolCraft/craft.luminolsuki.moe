<!--
  HeroTilt —— 头图示例 C：立体字 + 光场（CSS 3D + Canvas）

  排版：标题压在中间，右侧竖排一行小字，左下角是事实行 —— 不对称，像一张封面。
  技术：标题由三层叠出来的立体字（前景白字 / 中层紫 / 底层深紫），整组按指针做
        perspective 倾斜，三层位移不同 → 产生厚度；背后一块 Canvas 画竖向光带，
        光带亮度按「离指针的距离」算，指针扫过像在光栅里拨开一道口子。
  交互：移动指针 → 标题立体倾斜 + 光带被推开；离开 → 回正。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

defineProps<{ compact?: boolean }>()

const TITLE = '与朋友一起，建造属于我们的世界'
const SIDE = 'JAVA EDITION · 无需正版账号 · 管理长期活跃'
const DAYS = Math.floor((Date.now() - new Date('2025-07-23T11:57:00+08:00').getTime()) / 86400000)

const hostRef = ref<HTMLElement | null>(null)
const cvRef = ref<HTMLCanvasElement | null>(null)
const tiltRef = ref<HTMLElement | null>(null)

let ctx: CanvasRenderingContext2D | null = null
let cssW = 0
let cssH = 0
let dpr = 1
let raf = 0
let ro: ResizeObserver | null = null
const pointer = { x: 0.5, y: 0.5, on: false }
const smooth = { x: 0.5, y: 0.5 }
const beams = Array.from({ length: 46 }, (_, i) => ({
  p: (i + 0.5) / 46,
  w: 0.5 + Math.random() * 1.4,
  s: Math.random() * 6.28,
}))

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
}

function frame(now: number) {
  raf = requestAnimationFrame(frame)
  const t = now / 1000
  smooth.x += (pointer.x - smooth.x) * 0.08
  smooth.y += (pointer.y - smooth.y) * 0.08

  // 标题倾斜：指针位置 → 旋转角
  if (tiltRef.value) {
    const rx = (0.5 - smooth.y) * 14
    const ry = (smooth.x - 0.5) * 20
    tiltRef.value.style.setProperty('--rx', `${rx.toFixed(2)}deg`)
    tiltRef.value.style.setProperty('--ry', `${ry.toFixed(2)}deg`)
  }

  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cssW, cssH)

  const px = smooth.x * cssW
  const py = smooth.y * cssH

  // 指针处一团柔光
  const halo = ctx.createRadialGradient(px, py, 0, px, py, Math.max(cssW, cssH) * 0.42)
  halo.addColorStop(0, 'rgba(167, 139, 250, 0.20)')
  halo.addColorStop(0.45, 'rgba(147, 112, 219, 0.07)')
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, cssW, cssH)

  // 竖向光带：越靠近指针越亮，并被指针「挤」开一点
  for (const b of beams) {
    const base = b.p * cssW
    const d = Math.abs(base - px)
    const near = Math.max(0, 1 - d / (cssW * 0.32))
    const shift = Math.sign(base - px) * near * 16
    const x = base + shift
    const flicker = 0.55 + 0.45 * Math.sin(t * 1.6 + b.s)
    const a = 0.05 + Math.pow(near, 1.6) * 0.78 * flicker
    const g = ctx.createLinearGradient(0, 0, 0, cssH)
    g.addColorStop(0, `rgba(167, 139, 250, 0)`)
    g.addColorStop(0.35, `rgba(167, 139, 250, ${a})`)
    g.addColorStop(0.72, `rgba(120, 235, 195, ${a * 0.5})`)
    g.addColorStop(1, `rgba(167, 139, 250, 0)`)
    ctx.fillStyle = g
    ctx.fillRect(x, 0, b.w * Math.max(1, dpr), cssH)
  }
}

function onMove(e: PointerEvent) {
  const host = hostRef.value
  if (!host) return
  const r = host.getBoundingClientRect()
  pointer.x = (e.clientX - r.left) / r.width
  pointer.y = (e.clientY - r.top) / r.height
  pointer.on = true
}

function onLeave() {
  pointer.on = false
  pointer.x = 0.5
  pointer.y = 0.5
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
  <section ref="hostRef" class="hv" :class="{ 'is-compact': compact }">
    <canvas ref="cvRef" class="hv__cv" aria-hidden="true" />
    <div class="hv__grid" aria-hidden="true" />

    <div class="hv__inner">
      <p class="hv__kicker">minecraft · 公益服务器</p>

      <div ref="tiltRef" class="hv__stack">
        <span class="hv__title hv__title--deep" aria-hidden="true">{{ TITLE }}</span>
        <span class="hv__title hv__title--mid" aria-hidden="true">{{ TITLE }}</span>
        <h1 class="hv__title hv__title--front">{{ TITLE }}</h1>
      </div>

      <p class="hv__side">{{ SIDE }}</p>

      <dl class="hv__facts">
        <div><dt>子服</dt><dd>2</dd></div>
        <div><dt>地图重置</dt><dd>0</dd></div>
        <div><dt>已运行</dt><dd>{{ DAYS }}</dd></div>
      </dl>
    </div>

    <p class="hv__vside" aria-hidden="true">LUMINOLCRAFT · EST. 2025 · SURVIVAL / PURE</p>
    <p class="hv__hint" aria-hidden="true">移动指针 → 立体倾斜 · 光带让路</p>
  </section>
</template>

<style scoped>
.hv {
  position: relative;
  min-height: 88vh;
  display: flex;
  align-items: center;
  padding: 120px 0 96px;
  overflow: hidden;
  background: radial-gradient(120% 100% at 50% 0%, #0b0a14 0%, #05050a 60%);
}
.hv.is-compact {
  min-height: 0;
  padding: 64px 0 56px;
}

.hv__cv {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
/* 极淡的网格，给「光场」一个参照面 */
.hv__grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(color-mix(in srgb, var(--text-color) 5%, transparent) 1px, transparent 1px),
    linear-gradient(90deg, color-mix(in srgb, var(--text-color) 5%, transparent) 1px, transparent 1px);
  background-size: 64px 64px;
  mask-image: radial-gradient(70% 60% at 50% 45%, #000 20%, transparent 78%);
  -webkit-mask-image: radial-gradient(70% 60% at 50% 45%, #000 20%, transparent 78%);
}

.hv__inner {
  position: relative;
  width: min(1200px, 100% - 64px);
  margin: 0 auto;
}

.hv__kicker {
  margin: 0 0 22px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--primary-color);
}

/* —— 立体字：三层同文，整体按指针倾斜，层级错位造厚度 —— */
.hv__stack {
  position: relative;
  --rx: 0deg;
  --ry: 0deg;
  transform-style: preserve-3d;
  transform: perspective(900px) rotateX(var(--rx)) rotateY(var(--ry));
  transition: transform 0.18s ease-out;
}
.hv__title {
  display: block;
  margin: 0;
  max-width: 17ch;
  font-size: clamp(2.2rem, 5.6vw, 4.4rem);
  font-weight: 700;
  line-height: 1.12;
  letter-spacing: -0.02em;
  transform-style: preserve-3d;
}
.hv__title--front {
  position: relative;
  color: var(--text-color);
  transform: translateZ(34px);
  text-shadow: 0 18px 44px rgba(0, 0, 0, 0.55);
}
.hv__title--mid,
.hv__title--deep {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.hv__title--mid {
  color: color-mix(in srgb, var(--primary-color) 55%, transparent);
  transform: translateZ(14px) translate(3px, 3px);
}
.hv__title--deep {
  color: color-mix(in srgb, var(--primary-color) 22%, transparent);
  transform: translateZ(-6px) translate(10px, 10px);
}

.hv__side {
  margin: 30px 0 0;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 45%, transparent);
}

.hv__facts {
  display: flex;
  gap: 40px;
  margin: 34px 0 0;
}
.hv__facts div {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.hv__facts dt {
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 42%, transparent);
}
.hv__facts dd {
  margin: 0;
  font-size: 24px;
  font-weight: 650;
  line-height: 1;
  color: var(--text-color);
  font-variant-numeric: tabular-nums;
}

/* 右侧竖排副标：把右半边的空档占住，画面才像一张封面而不是半张 */
.hv__vside {
  position: absolute;
  top: 120px;
  right: 40px;
  margin: 0;
  writing-mode: vertical-rl;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.32em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 30%, transparent);
}

.hv__hint {
  position: absolute;
  right: 32px;
  bottom: 28px;
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: color-mix(in srgb, var(--text-color) 38%, transparent);
}

@media (max-width: 900px) {
  .hv {
    padding: 96px 0 72px;
  }
  .hv__inner {
    width: calc(100% - 40px);
  }
  .hv__title {
    font-size: clamp(1.7rem, 7vw, 2.6rem);
  }
  .hv__facts {
    gap: 26px;
  }
  /* 右侧竖排副标：把右半边的空档占住，画面才像一张封面而不是半张 */
.hv__vside {
  position: absolute;
  top: 120px;
  right: 40px;
  margin: 0;
  writing-mode: vertical-rl;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.32em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 30%, transparent);
}

.hv__hint {
    display: none;
  }
}
</style>
