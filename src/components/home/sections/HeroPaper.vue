<!--
  HeroPaper —— 首页头图（浅色主题）

  为什么另做一套：深色头图压在暗色截图上，文字必须永远是白的；而浅色页面
  下面全是浅底 + 细网格，一块黑的头图无论怎么渐变都接不顺。所以浅色主题不走
  「照片 + 立体字」，改成一张纸：浅底、居中标尺、下方一片用 Canvas 实时演算的
  地形剖面。

  技术：
  1. Canvas 画 8 条剖面线，正余弦叠加成起伏；指针所在 x 处按距离做高斯衰减，
     整片剖面被「抬」起来 —— 像用手指在地图上拱起一道山脊。
  2. 指针位置画一条垂直测量线 + 与各条剖面的交点，交点带小圆点。
  3. 标题交给 SplitText 逐字入场（bits 组件），首帧就不透明，不用等 LCP。
  4. 版式：居中对齐 + 四角制图角标 + 底部刻度尺，和深色版的左对齐立体字完全两套。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import SplitText from '@/components/bits/SplitText.vue'

const TITLE = '与朋友一起，建造属于我们的世界'
const LEAD = 'Java 版，无需正版账号。纯净与综合两套玩法共用一张地图。'
const META = ['纯净生存', '综合生存', '2025.07 开服']

const hostRef = ref<HTMLElement | null>(null)
const cvRef = ref<HTMLCanvasElement | null>(null)
const innerRef = ref<HTMLElement | null>(null)

let ctx: CanvasRenderingContext2D | null = null
let cssW = 0
let cssH = 0
let dpr = 1
let raf = 0
let ro: ResizeObserver | null = null
let roInner: ResizeObserver | null = null
/** 剖面区域：由正文块底部推出，窄屏文字换行变高时不会和剖面撞上 */
let figTop = 0
let figSpan = 0

const pointer = { x: 0.5, y: 0.5, on: false }
const smooth = { x: 0.5 }

/** 剖面线条数：越靠下的线起伏越大，像越深的地层 */
const LINES = 6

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
  measureFig()
}

function measureFig() {
  const host = hostRef.value
  const inner = innerRef.value
  if (!host || !inner || !cssH) return
  const hr = host.getBoundingClientRect()
  const ir = inner.getBoundingClientRect()
  figTop = Math.min(cssH * 0.82, Math.max(cssH * 0.46, ir.bottom - hr.top + 28))
  // 下界留出底部标尺（bottom 34 + 26 高）
  figSpan = Math.max(88, cssH - 70 - figTop)
}

function frame(now: number) {
  raf = requestAnimationFrame(frame)
  const t = now / 1000
  smooth.x += (pointer.x - smooth.x) * 0.1
  if (!ctx) return

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cssW, cssH)

  const px = smooth.x * cssW
  // 剖面从正文块下方开始，宽度与位置随内容高度走
  const top = figTop || cssH * 0.64
  const span = figSpan || cssH * 0.2
  const step = cssW > 900 ? 6 : 9
  // 振幅随宽度收：窄屏跨度小，同样的振幅会变成尖牙一样的心电图
  const ampScale = Math.min(1, cssW / 900)

  const hits: { x: number; y: number }[] = []

  for (let i = 0; i < LINES; i++) {
    const k = i / (LINES - 1)
    const baseY = top + k * span
    const amp = (10 + k * 26) * ampScale
    // 每条线相位不同，整体还在缓慢漂移，静止时也不像死图
    const phase = t * 0.28 + i * 0.85

    ctx.beginPath()
    for (let x = 0; x <= cssW; x += step) {
      const u = x / cssW
      const wave =
        Math.sin(u * Math.PI * (1.7 + i * 0.32) + phase) * amp * 0.62 +
        Math.sin(u * Math.PI * (4.3 + i * 0.46) - t * 0.2) * amp * 0.3

      const dist = Math.abs(x - px)
      const near = Math.max(0, 1 - dist / 360)
      // 指针处把整片剖面抬起来，越靠下的线抬得越多
      const lift = near * near * (64 + k * 46) * (0.55 + 0.45 * ampScale)

      const y = baseY + wave - lift
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
      if (i === Math.floor(LINES / 2) && Math.abs(dist) < step) hits.push({ x, y })
    }
    ctx.strokeStyle = `rgba(124, 92, 220, ${0.16 + k * 0.24})`
    ctx.lineWidth = 1.15
    ctx.lineJoin = 'round'
    ctx.stroke()
  }

  if (!pointer.on) return

  // 测量线：从剖面顶界一直拉到最下那条线
  ctx.save()
  ctx.setLineDash([3, 5])
  ctx.strokeStyle = 'rgba(124, 92, 220, 0.42)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(px, top - 26)
  ctx.lineTo(px, top + span + 24)
  ctx.stroke()
  ctx.restore()

  // 指针落在中线上的交点
  for (const h of hits) {
    ctx.beginPath()
    ctx.arc(h.x, h.y, 3, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(124, 92, 220, 0.85)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(h.x, h.y, 7, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(124, 92, 220, 0.28)'
    ctx.stroke()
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
}

onMounted(() => {
  resize()
  const host = hostRef.value
  if (host) {
    ro = new ResizeObserver(resize)
    ro.observe(host)
    if (innerRef.value) {
      roInner = new ResizeObserver(measureFig)
      roInner.observe(innerRef.value)
    }
    // 字体落地后行高会变，再量一次剖面位置
    document.fonts?.ready.then(measureFig).catch(() => {})
    host.addEventListener('pointermove', onMove)
    host.addEventListener('pointerleave', onLeave)
  }
  raf = requestAnimationFrame(frame)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  ro?.disconnect()
  roInner?.disconnect()
  const host = hostRef.value
  host?.removeEventListener('pointermove', onMove)
  host?.removeEventListener('pointerleave', onLeave)
})
</script>

<template>
  <section ref="hostRef" class="hero-p">
    <canvas ref="cvRef" class="hero-p__cv" aria-hidden="true" />

    <!-- 制图角标：四个 L 形，把画面框成一张图纸 -->
    <span class="hero-p__mark hero-p__mark--tl" aria-hidden="true" />
    <span class="hero-p__mark hero-p__mark--tr" aria-hidden="true" />
    <span class="hero-p__mark hero-p__mark--bl" aria-hidden="true" />
    <span class="hero-p__mark hero-p__mark--br" aria-hidden="true" />

    <div ref="innerRef" class="hero-p__inner">
      <p class="hero-p__eyebrow"><i aria-hidden="true" />MINECRAFT · 公益服务器</p>

      <SplitText
        tag="h1"
        class="hero-p__title"
        :text="TITLE"
        :from="{ y: 26 }"
        :to="{ y: 0 }"
        :delay="26"
        :duration="0.7"
        stagger-from="center"
      />

      <p class="hero-p__lead">{{ LEAD }}</p>

      <ul class="hero-p__meta">
        <li v-for="m in META" :key="m">{{ m }}</li>
      </ul>
    </div>

    <div class="hero-p__ruler" aria-hidden="true">
      <span>0</span>
      <span>500</span>
      <span>1000</span>
    </div>
  </section>
</template>

<style scoped>
.hero-p {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 104px 0 168px;
  overflow: hidden;
  background: var(--background-color);
  /* 图纸点阵：很淡，只给「纸」一点颗粒 */
  background-image: radial-gradient(
    color-mix(in srgb, var(--text-color) 7%, transparent) 0.8px,
    transparent 0.8px
  );
  background-size: 22px 22px;
  color: var(--text-color);
}
@supports (min-height: 100svh) {
  .hero-p {
    min-height: 100svh;
  }
}

.hero-p__cv {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

/* —— 四角制图角标 —— */
.hero-p__mark {
  position: absolute;
  width: 18px;
  height: 18px;
  border: 1px solid color-mix(in srgb, var(--text-color) 22%, transparent);
  pointer-events: none;
}
.hero-p__mark--tl {
  top: 108px;
  left: 40px;
  border-right: 0;
  border-bottom: 0;
}
.hero-p__mark--tr {
  top: 108px;
  right: 40px;
  border-left: 0;
  border-bottom: 0;
}
.hero-p__mark--bl {
  bottom: 56px;
  left: 40px;
  border-right: 0;
  border-top: 0;
}
.hero-p__mark--br {
  bottom: 56px;
  right: 40px;
  border-left: 0;
  border-top: 0;
}

.hero-p__inner {
  position: relative;
  z-index: 2;
  width: min(1080px, 100% - 64px);
  margin: 0 auto;
  text-align: center;
}

.hero-p__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 26px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 62%, transparent);
}
.hero-p__eyebrow i {
  width: 22px;
  height: 1px;
  background: var(--primary-color);
}

.hero-p__title {
  margin: 0;
  font-size: clamp(2.3rem, 5.4vw, 4.6rem);
  font-weight: 700;
  line-height: 1.14;
  letter-spacing: -0.03em;
  color: var(--text-color);
  text-wrap: balance;
}

.hero-p__lead {
  max-width: 46ch;
  margin: 24px auto 0;
  font-size: 15.5px;
  line-height: 1.7;
  color: color-mix(in srgb, var(--text-color) 62%, transparent);
}

.hero-p__meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0;
  margin: 30px 0 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 48%, transparent);
}
.hero-p__meta li {
  padding: 0 16px;
  border-left: 1px solid color-mix(in srgb, var(--text-color) 18%, transparent);
}
.hero-p__meta li:first-child {
  padding-left: 0;
  border-left: 0;
}
.hero-p__meta li:last-child {
  padding-right: 0;
}

/* —— 底部刻度尺：1px 基线 + 每 10 单位一个刻度 —— */
.hero-p__ruler {
  position: absolute;
  left: 40px;
  right: 40px;
  bottom: 34px;
  height: 26px;
  padding-top: 10px;
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.12em;
  color: color-mix(in srgb, var(--text-color) 34%, transparent);
  border-top: 1px solid color-mix(in srgb, var(--text-color) 16%, transparent);
  background-image: repeating-linear-gradient(
    90deg,
    color-mix(in srgb, var(--text-color) 20%, transparent) 0 1px,
    transparent 1px 34px
  );
  background-size: 100% 5px;
  background-repeat: repeat-x;
  background-position: 0 0;
}

@media (max-width: 900px) {
  .hero-p {
    padding: 108px 0 72px;
  }
  .hero-p__inner {
    width: calc(100% - 40px);
  }
  .hero-p__title {
    font-size: clamp(1.8rem, 7.4vw, 2.8rem);
  }
  .hero-p__lead {
    font-size: 14px;
  }
  .hero-p__mark {
    display: none;
  }
  .hero-p__ruler {
    left: 20px;
    right: 20px;
    bottom: 22px;
  }
}
</style>
