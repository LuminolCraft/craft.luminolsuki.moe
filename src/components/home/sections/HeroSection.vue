<!--
  HeroSection —— 首页头图

  背景：MorphSlider 截图轮播（6 张，随机起播）。这块满屏 canvas 必须等 LCP 落地后
        再淡入 —— 若它抢在 LCP 之前出现，LCP 就变成了它自己。
        压暗参数 saturate(.78) brightness(.58) + 双层 scrim：图只当底纹，不吃标题。
  主体：三层同文叠出的立体字（前景白 / 中层紫 / 底层深紫），整组按指针做
        perspective 倾斜，三层位移不同 → 产生厚度；上面再盖一块 Canvas 画竖向光带，
        亮度按「离指针的距离」算，指针扫过像在光栅里拨开一道口子。
  交互：移动指针 → 标题立体倾斜 + 光带让路；离开 → 回正。

  历史：曾用 SplitText 逐字入场 + 两个按钮（交流群 / 服务器地址），已随本次改版移除。
-->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import MorphSlider from '@/components/bits/MorphSlider.vue'
import { useLcpDone } from '@/bits/bits-motion'
import { SHOTS, shotAt } from '@/config/home-content'
import { DURATIONS } from '@/gsap/config/durations'
import { EASINGS } from '@/gsap/config/easings'

const TITLE = '与朋友一起，建造属于我们的世界'
const SIDE = 'JAVA EDITION · 纯净 / 综合两套玩法 · 2025.07 开服'
const VSIDE = 'LUMINOLCRAFT · EST. 2025 · SURVIVAL / PURE'

/** 轮播只用 6 张：每张都是 1920×1080 的 GPU 纹理，全上会吃掉一百多 MB 显存 */
const MORPH_ITEMS = [0, 4, 8, 12, 16, 20]
  .filter(i => i < SHOTS.length)
  .map(i => ({ image: shotAt(i) }))

/** 每次进入从不同的图开始，首屏不至于永远同一张 */
const MORPH_START = Math.floor(Math.random() * Math.max(1, MORPH_ITEMS.length))

const lcpDone = useLcpDone()

/** 只门控画布淡入，不门控 h1（h1 是纯文本，藏起来只会白等） */
const morphStyle = computed(() => ({
  opacity: lcpDone.value ? 1 : 0,
  transition: `opacity ${DURATIONS.slow}s ${EASINGS.smooth}`,
}))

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
    g.addColorStop(0, 'rgba(167, 139, 250, 0)')
    g.addColorStop(0.35, `rgba(167, 139, 250, ${a})`)
    g.addColorStop(0.72, `rgba(120, 235, 195, ${a * 0.5})`)
    g.addColorStop(1, 'rgba(167, 139, 250, 0)')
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
  <section ref="hostRef" class="hero">
    <!-- 背景：截图轮播 → 压暗去饱和 → 渐变 scrim；光带与文字都压在上面 -->
    <div class="hero__bg" aria-hidden="true">
      <div class="hero__morph" :style="morphStyle">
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
    </div>
    <div class="hero__scrim" aria-hidden="true" />

    <canvas ref="cvRef" class="hero__cv" aria-hidden="true" />

    <div class="hero__inner">
      <p class="hero__kicker">minecraft · 公益服务器</p>

      <div ref="tiltRef" class="hero__stack">
        <span class="hero__title hero__title--deep" aria-hidden="true">{{ TITLE }}</span>
        <span class="hero__title hero__title--mid" aria-hidden="true">{{ TITLE }}</span>
        <h1 class="hero__title hero__title--front">{{ TITLE }}</h1>
      </div>

      <p class="hero__side">{{ SIDE }}</p>
    </div>

    <p class="hero__vside" aria-hidden="true">{{ VSIDE }}</p>
    <p class="hero__hint" aria-hidden="true">移动指针 → 立体倾斜 · 光带让路</p>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  padding: 128px 0 96px;
  overflow: hidden;
  /* 轮播图未就绪时的底色，也是图片四周的兜底 */
  background: #05050a;
}
@supports (min-height: 100svh) {
  .hero {
    min-height: 100svh;
  }
}

/* —— 背景：轮播 + 压暗 + 渐变 scrim —— */
.hero__bg {
  position: absolute;
  inset: 0;
  transform: scale(1.04);
  filter: saturate(0.78) brightness(0.58);
  pointer-events: none;
}
/* MorphSlider 容器：等 LCP 后由 style 淡入，首帧前露出本层底色 */
.hero__morph {
  position: absolute;
  inset: 0;
  background: var(--bases-dark-bg);
}
.hero__scrim {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    /* 文字区横向压暗：左侧最重、右侧留亮，随机轮播到白天的亮图时标题也读得出来，
       又不至于把整张图压死 */
    linear-gradient(
      100deg,
      rgba(3, 3, 8, 0.8) 0%,
      rgba(3, 3, 8, 0.58) 40%,
      rgba(3, 3, 8, 0.26) 74%,
      rgba(3, 3, 8, 0) 100%
    ),
    linear-gradient(180deg, rgba(3, 3, 8, 0.72), rgba(3, 3, 8, 0.46) 44%, rgba(3, 3, 8, 0.88)),
    radial-gradient(70% 60% at 50% 42%, rgba(147, 112, 219, 0.16), transparent 72%);
}
/* 首屏底部过渡：照片直接切到下一段会像「贴了一张图」，
   让图片在最后 220px 内溶进页面底色。只做深色 —— 浅色下两者本来就接近，
   再叠渐变会糊成一片。 */
[data-theme='dark'] .hero::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 220px;
  z-index: 1;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    transparent 0%,
    color-mix(in srgb, var(--background-color) 55%, transparent) 62%,
    /* 终点留一点透明度：下方是 fixed 网格背景，纯色会把网格切断成一条硬边 */
    color-mix(in srgb, var(--background-color) 88%, transparent) 100%
  );
}

.hero__cv {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.hero__inner {
  position: relative;
  z-index: 2;
  width: min(1200px, 100% - 64px);
  margin: 0 auto;
}

.hero__kicker {
  margin: 0 0 22px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--primary-color);
}

/* —— 立体字：三层同文，整体按指针倾斜，层级错位造厚度 —— */
.hero__stack {
  position: relative;
  --rx: 0deg;
  --ry: 0deg;
  transform-style: preserve-3d;
  transform: perspective(900px) rotateX(var(--rx)) rotateY(var(--ry));
  transition: transform 0.18s ease-out;
}
.hero__title {
  display: block;
  margin: 0;
  max-width: 17ch;
  font-size: clamp(2.2rem, 5.6vw, 4.4rem);
  font-weight: 700;
  line-height: 1.12;
  letter-spacing: -0.02em;
  transform-style: preserve-3d;
}
.hero__title--front {
  position: relative;
  color: var(--text-color);
  transform: translateZ(34px);
  text-shadow: 0 18px 44px rgba(0, 0, 0, 0.55);
}
.hero__title--mid,
.hero__title--deep {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.hero__title--mid {
  color: color-mix(in srgb, var(--primary-color) 48%, transparent);
  transform: translateZ(14px) translate(2px, 2px);
}
.hero__title--deep {
  color: color-mix(in srgb, var(--primary-color) 20%, transparent);
  transform: translateZ(-6px) translate(7px, 7px);
}

.hero__side {
  margin: 30px 0 0;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 45%, transparent);
}

/* 右侧竖排副标：把右半边的空档占住，画面才像一张封面而不是半张 */
.hero__vside {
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

.hero__hint {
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
  .hero {
    padding: 104px 0 72px;
  }
  .hero__inner {
    width: calc(100% - 40px);
  }
  .hero__title {
    font-size: clamp(1.7rem, 7vw, 2.6rem);
  }
  /* 窄屏放不下右侧竖排副标与操作提示，一并收掉 */
  .hero__vside,
  .hero__hint {
    display: none;
  }
}
</style>
