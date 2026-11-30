<!--
  LightBlocks —— 浅色头图示例 C：方块矩阵

  Canvas 等距投影画一片方块地面，高度由低频正弦决定；指针扫过处方块被抬起，
  像在俯瞰一块正在长起来的存档。标题压在正上方。

  做法：
  1. 网格 N × N，按 (col + row) 从远到近排序绘制，保证遮挡正确；
  2. 每块三个面：顶面菱形 + 左 / 右两个侧面，浅色主题下靠三个灰度层次分开体积；
  3. 高度 = 基础起伏 + 指针高斯抬升，抬得越高顶面越亮（被照亮的感觉）；
  4. 相机参数随视口宽度调，窄屏自动减小格子尺寸，避免铺不下。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import SplitText from '@/components/bits/SplitText.vue'

const TITLE = '与朋友一起，建造属于我们的世界'
const LEAD = 'Java 版，无需正版账号。纯净与综合两套玩法共用一张地图。'

/** 网格边长（块数） */
const N = 15

const hostRef = ref<HTMLElement | null>(null)
const cvRef = ref<HTMLCanvasElement | null>(null)

let ctx: CanvasRenderingContext2D | null = null
let cssW = 0
let cssH = 0
let dpr = 1
let raf = 0
let ro: ResizeObserver | null = null

const pointer = { x: 0.5, y: 0.62, on: false }
const smooth = { x: 0.5, y: 0.62 }

/**
 * 高度场：中心抬起的「一座岛」+ 一点噪声。
 * 单纯把 (col+row) 的投影位置叠上起伏会变成金字塔，边缘必须是平的。
 */
function heightAt(col: number, row: number): number {
  const cx = N / 2 + Math.sin(1.3) * 1.4
  const cy = N / 2 + Math.cos(2.1) * 1.4
  const d = Math.hypot(col - cx, row - cy) / (N * 0.58)
  const island = Math.max(0, 1 - d) ** 1.5
  const noise = (Math.sin(col * 0.82 + row * 0.5) + Math.cos(row * 0.7 - col * 0.32)) * 0.5
  return Math.max(0, island * 4.2 + noise * island * 1.1)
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
}

function frame(now: number) {
  raf = requestAnimationFrame(frame)
  if (!ctx) return
  const t = now / 1000
  smooth.x += (pointer.x - smooth.x) * 0.1
  smooth.y += (pointer.y - smooth.y) * 0.1

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cssW, cssH)

  // 相机：格子宽度按视口宽收，保证整片地面放得下
  const tw = Math.min(cssW / (N * 1.25), cssH / (N * 0.78))
  const th = tw * 0.5
  const baseX = cssW / 2
  const baseY = cssH * 0.47
  const unit = tw * 0.62 // 每升高一格抬起的像素

  // 指针在地面上的位置（把屏幕坐标反投影到网格坐标，粗略即可）
  const pgx = (smooth.x - 0.5) * N * 1.6 + N / 2
  const pgy = ((smooth.y - 0.58) * N * 1.6) / 0.5 + N / 2

  type Face = { pts: [number, number][]; fill: string }
  const faces: { depth: number; list: Face[] }[] = []

  for (let row = 0; row < N; row++) {
    for (let col = 0; col < N; col++) {
      const h0 = heightAt(col, row)
      // 指针附近的块抬起来
      const d = Math.hypot(col + 0.5 - pgx, row + 0.5 - pgy)
      const lift = pointer.on ? Math.max(0, 1 - d / 2.2) ** 2 * 1.5 : 0
      const h = h0 + lift
      const liftMix = Math.min(1, lift / 1.5)

      // 等距投影
      const sx = baseX + (col - row) * (tw / 2)
      const sy = baseY + (col + row) * (th / 2) - (Math.sin(t * 0.4 + (col + row) * 0.06) * 2 + 20)

      const topY = sy - h * unit
      const left: [number, number] = [sx - tw / 2, topY]
      const top: [number, number] = [sx, topY - th / 2]
      const right: [number, number] = [sx + tw / 2, topY]
      const bottom: [number, number] = [sx, topY + th / 2]

      const down = h * unit
      const list: Face[] = [
        // 顶面
        {
          pts: [left, top, right, bottom],
          fill: `rgba(${226 - liftMix * 14}, ${216 - liftMix * 24}, ${252 - liftMix * 6}, ${0.62 + h * 0.06 + liftMix * 0.22})`,
        },
        // 左面
        {
          pts: [left, bottom, [bottom[0], bottom[1] + down], [left[0], left[1] + down]],
          fill: `rgba(178, 167, 222, ${0.44 + h * 0.05})`,
        },
        // 右面
        {
          pts: [bottom, right, [right[0], right[1] + down], [bottom[0], bottom[1] + down]],
          fill: `rgba(148, 135, 198, ${0.4 + h * 0.05})`,
        },
      ]
      faces.push({ depth: col + row, list })
    }
  }

  faces.sort((a, b) => a.depth - b.depth)
  for (const f of faces) {
    for (const face of f.list) {
      ctx.beginPath()
      ctx.moveTo(face.pts[0]![0], face.pts[0]![1])
      for (let i = 1; i < face.pts.length; i++) ctx.lineTo(face.pts[i]![0], face.pts[i]![1])
      ctx.closePath()
      ctx.fillStyle = face.fill
      ctx.fill()
      ctx.strokeStyle = 'rgba(124, 92, 220, 0.16)'
      ctx.lineWidth = 0.6
      ctx.stroke()
    }
  }
}

function onMove(e: PointerEvent) {
  const host = hostRef.value
  if (!host) return
  const r = host.getBoundingClientRect()
  pointer.x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
  pointer.y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
  pointer.on = true
}

function onLeave() {
  pointer.on = false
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
  <section ref="hostRef" class="lb">
    <canvas ref="cvRef" class="lb__cv" aria-hidden="true" />

    <div class="lb__inner">
      <p class="lb__eyebrow"><i aria-hidden="true" />MINECRAFT · 公益服务器</p>
      <SplitText
        tag="h1"
        class="lb__title"
        :text="TITLE"
        :from="{ y: 26 }"
        :to="{ y: 0 }"
        :delay="26"
        :duration="0.7"
        stagger-from="center"
      />
      <p class="lb__lead">{{ LEAD }}</p>
    </div>

    <p class="lb__corner lb__corner--tl" aria-hidden="true">{{ N }} × {{ N }} CHUNKS</p>
    <p class="lb__corner lb__corner--tr" aria-hidden="true">ISOMETRIC / LIVE</p>
  </section>
</template>

<style scoped>
.lb {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  padding: 112px 0 0;
  overflow: hidden;
  background: var(--background-color);
  color: var(--text-color);
}
@supports (min-height: 100svh) {
  .lb {
    min-height: 100svh;
  }
}
.lb__cv {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.lb__inner {
  position: relative;
  z-index: 2;
  width: min(1040px, 100% - 64px);
  margin: 0 auto;
  text-align: center;
  padding-top: 12px;
}
.lb__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 22px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 62%, transparent);
}
.lb__eyebrow i {
  width: 22px;
  height: 1px;
  background: var(--primary-color);
}
.lb__title {
  margin: 0;
  font-size: clamp(2.2rem, 5vw, 4.1rem);
  font-weight: 700;
  line-height: 1.12;
  letter-spacing: -0.03em;
  text-wrap: balance;
}
.lb__lead {
  max-width: 46ch;
  margin: 20px auto 0;
  font-size: 15px;
  line-height: 1.7;
  color: color-mix(in srgb, var(--text-color) 60%, transparent);
}
.lb__corner {
  position: absolute;
  z-index: 2;
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 32%, transparent);
}
.lb__corner--tl {
  top: 92px;
  left: 40px;
}
.lb__corner--tr {
  top: 92px;
  right: 40px;
}
@media (max-width: 900px) {
  .lb {
    padding-top: 96px;
  }
  .lb__title {
    font-size: clamp(1.7rem, 7vw, 2.6rem);
  }
  .lb__corner {
    display: none;
  }
}
</style>
