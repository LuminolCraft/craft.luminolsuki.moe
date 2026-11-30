<!--
  HeroTilt —— 头图示例 C：立体字 + 光场（CSS 3D + Canvas）

  排版：标题压在中间，右侧竖排一行小字 —— 不对称，像一张封面。
  背景：沿用首页那套 MorphSlider 截图轮播（GPU 位移变形切换），按 B 方案的方式压暗、
        去饱和，再叠一层渐变 scrim，图只当底纹，不吃标题。
  技术：标题由三层叠出来的立体字（前景白字 / 中层紫 / 底层深紫），整组按指针做
        perspective 倾斜，三层位移不同 → 产生厚度；上面再盖一块 Canvas 画竖向光带，
        光带亮度按「离指针的距离」算，指针扫过像在光栅里拨开一道口子。
  交互：移动指针 → 标题立体倾斜 + 光带让路；离开 → 回正。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import MorphSlider from '@/components/bits/MorphSlider.vue'
import { SHOTS, shotAt } from '@/config/home-content'

defineProps<{ compact?: boolean }>()

const TITLE = '与朋友一起，建造属于我们的世界'
const SIDE = 'JAVA EDITION · 纯净 / 综合两套玩法 · 2025.07 开服'

/** 轮播只用 6 张：每张都是 1920×1080 的 GPU 纹理，全上会吃掉一百多 MB 显存 */
const MORPH_ITEMS = [0, 4, 8, 12, 16, 20]
  .filter(i => i < SHOTS.length)
  .map(i => ({ image: shotAt(i) }))

/** 每次进入从不同的图开始，首屏不至于永远同一张 */
const MORPH_START = Math.floor(Math.random() * MORPH_ITEMS.length)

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
/** 光带属性只存宽度与相位：位置按实际条数重算，窄屏才不会挤成一团 */
const beams = Array.from({ length: 46 }, () => ({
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

  // 指针处一团柔光（压在轮播图上，比纯光场时收一档，别把截图糊掉）
  const halo = ctx.createRadialGradient(px, py, 0, px, py, Math.max(cssW, cssH) * 0.42)
  halo.addColorStop(0, 'rgba(167, 139, 250, 0.13)')
  halo.addColorStop(0.45, 'rgba(147, 112, 219, 0.05)')
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, cssW, cssH)

  // 竖向光带：越靠近指针越亮，并被指针「挤」开一点。
  // 条数跟画布宽度走 —— 窄屏硬塞 46 条会挤成一片扫描线噪点。
  const density = Math.min(1, cssW / 1100)
  const count = Math.max(10, Math.round(beams.length * density))
  const strength = 0.44 * (0.5 + 0.5 * density)
  for (let i = 0; i < count; i++) {
    const b = beams[Math.floor((i * beams.length) / count)]!
    const base = ((i + 0.5) / count) * cssW
    const d = Math.abs(base - px)
    const near = Math.max(0, 1 - d / (cssW * 0.32))
    const shift = Math.sign(base - px) * near * 16
    const x = base + shift
    const flicker = 0.55 + 0.45 * Math.sin(t * 1.6 + b.s)
    const a = 0.03 + Math.pow(near, 1.8) * strength * flicker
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
    <!-- 背景：截图轮播 → 压暗去饱和 → 渐变 scrim；光带与文字都压在上面 -->
    <div class="hv__bg" aria-hidden="true">
      <MorphSlider
        :items="MORPH_ITEMS"
        :start-index="MORPH_START"
        transition="melt"
        :duration="1.2"
        :intensity="0.5"
        :scale="2.2"
        :aberration="0.2"
        :drift="0.35"
        autoplay
        :autoplay-delay="6"
        :radius="0"
        overlay-color="#000000"
        decorative
        :pause-on-hover="false"
      />
    </div>
    <div class="hv__scrim" aria-hidden="true" />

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
  /* 轮播图未就绪时的底色，也是图片四周的兜底 */
  background: #05050a;
}
.hv.is-compact {
  min-height: 0;
  padding: 64px 0 56px;
}

/* —— 背景：轮播 + 压暗 + 渐变 scrim（参数取自 B 方案，图片只当底纹）—— */
.hv__bg {
  position: absolute;
  inset: 0;
  transform: scale(1.04);
  filter: saturate(0.78) brightness(0.58);
  pointer-events: none;
}
.hv__scrim {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(180deg, rgba(3, 3, 8, 0.72), rgba(3, 3, 8, 0.46) 44%, rgba(3, 3, 8, 0.88)),
    radial-gradient(70% 60% at 50% 42%, rgba(147, 112, 219, 0.16), transparent 72%);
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
  /* 窄屏放不下右侧竖排副标与操作提示，一并收掉 */
  .hv__vside,
  .hv__hint {
    display: none;
  }
}
</style>
