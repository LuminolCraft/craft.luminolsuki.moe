<!--
  LightMagazine —— 浅色头图示例 B：杂志封面

  排版：左边顶到版心的大标题（SplitText 逐字），右边一张实机截图以 3D 斜贴上去，
  指针移动时整块按相反方向轻微转动 —— 像把一张相片拿在手里微调角度。
  纸面：顶部一条主色细带 + 期号，底部版权行，四周留白很宽，靠字号和留白撑住。

  技术：CSS 3D（perspective + rotateX/Y 由 JS 写自定义属性）+ SplitText；
  截图不加暗化、不加滤镜，浅色主题下照片本身就是彩色，不需要再压。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import SplitText from '@/components/bits/SplitText.vue'
import GlareHover from '@/components/bits/GlareHover.vue'
import { shotAt } from '@/config/home-content'

const TITLE = '与朋友一起，建造属于我们的世界'
const LEAD = 'Java 版，无需正版账号。纯净与综合两套玩法共用一张地图。'
const SHOT = shotAt(6)

const hostRef = ref<HTMLElement | null>(null)
const shotRef = ref<HTMLElement | null>(null)

const pointer = { x: 0.5, y: 0.5 }
const smooth = { x: 0.5, y: 0.5 }
let raf = 0

function frame() {
  raf = requestAnimationFrame(frame)
  smooth.x += (pointer.x - smooth.x) * 0.09
  smooth.y += (pointer.y - smooth.y) * 0.09
  const el = shotRef.value
  if (!el) return
  // 卡片朝指针的反方向转：有一种「被推了一下」的手感
  el.style.setProperty('--rx', `${((0.5 - smooth.y) * 8).toFixed(2)}deg`)
  el.style.setProperty('--ry', `${((smooth.x - 0.5) * 14).toFixed(2)}deg`)
}

function onMove(e: PointerEvent) {
  const host = hostRef.value
  if (!host) return
  const r = host.getBoundingClientRect()
  pointer.x = (e.clientX - r.left) / r.width
  pointer.y = (e.clientY - r.top) / r.height
}

function onLeave() {
  pointer.x = 0.5
  pointer.y = 0.5
}

onMounted(() => {
  const host = hostRef.value
  host?.addEventListener('pointermove', onMove)
  host?.addEventListener('pointerleave', onLeave)
  raf = requestAnimationFrame(frame)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  const host = hostRef.value
  host?.removeEventListener('pointermove', onMove)
  host?.removeEventListener('pointerleave', onLeave)
})
</script>

<template>
  <section ref="hostRef" class="lm">
    <div class="lm__band" aria-hidden="true" />

    <header class="lm__top">
      <span>ISSUE 2025.07</span>
      <span>LUMINOLCRAFT · SURVIVAL / PURE</span>
    </header>

    <div class="lm__grid">
      <div class="lm__text">
        <p class="lm__kicker">MINECRAFT · 公益服务器</p>
        <SplitText
          tag="h1"
          class="lm__title"
          :text="TITLE"
          :from="{ y: 28 }"
          :to="{ y: 0 }"
          :delay="24"
          :duration="0.72"
          stagger-from="start"
        />
        <p class="lm__lead">{{ LEAD }}</p>
        <ul class="lm__meta">
          <li>纯净生存</li>
          <li>综合生存</li>
          <li>2025.07 开服</li>
        </ul>
      </div>

      <figure ref="shotRef" class="lm__shot">
        <GlareHover
          class="lm__shot-inner"
          bare
          glare-color="#ffffff"
          :glare-opacity="0.42"
          :glare-size="220"
          :transition-duration="700"
        >
          <img class="lm__img" :src="SHOT" alt="服务器实机截图" />
        </GlareHover>
        <figcaption>截图 · 出生点以东</figcaption>
      </figure>
    </div>

    <footer class="lm__foot">
      <span>LUMINOLCRAFT</span>
      <span>EST. 2025 · 无需正版账号 · 管理长期活跃</span>
    </footer>
  </section>
</template>

<style scoped>
.lm {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 120px 64px 72px;
  overflow: hidden;
  background: var(--background-color);
  color: var(--text-color);
}
@supports (min-height: 100svh) {
  .lm {
    min-height: 100svh;
  }
}

/* 顶部一条主色细带：把纸「装订」一下 */
.lm__band {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(
    90deg,
    var(--primary-color) 0%,
    color-mix(in srgb, var(--primary-color) 35%, transparent) 42%,
    transparent 100%
  );
}

.lm__top,
.lm__foot {
  position: absolute;
  left: 64px;
  right: 64px;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 40%, transparent);
}
.lm__top {
  top: 92px;
}
.lm__foot {
  bottom: 32px;
  padding-top: 12px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 14%, transparent);
}

.lm__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  align-items: center;
  gap: 64px;
  width: 100%;
  max-width: 1320px;
  margin: 0 auto;
}

.lm__kicker {
  margin: 0 0 20px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--primary-color);
}

.lm__title {
  margin: 0;
  font-size: clamp(2rem, 3.2vw, 3.2rem);
  font-weight: 700;
  line-height: 1.08;
  letter-spacing: -0.035em;
  text-wrap: balance;
}

.lm__lead {
  max-width: 38ch;
  margin: 26px 0 0;
  font-size: 15px;
  line-height: 1.75;
  color: color-mix(in srgb, var(--text-color) 62%, transparent);
}

.lm__meta {
  display: flex;
  margin: 34px 0 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 46%, transparent);
}
.lm__meta li {
  padding: 0 14px;
  border-left: 1px solid color-mix(in srgb, var(--text-color) 18%, transparent);
}
.lm__meta li:first-child {
  padding-left: 0;
  border-left: 0;
}

/* —— 斜贴的截图 —— */
.lm__shot {
  position: relative;
  margin: 0;
  --rx: 0deg;
  --ry: 0deg;
  transform: perspective(1200px) rotateX(var(--rx)) rotateY(var(--ry));
  transform-style: preserve-3d;
  transition: transform 0.16s ease-out;
}
.lm__shot-inner {
  display: block;
  border-radius: 10px;
  box-shadow:
    0 44px 74px -38px rgba(40, 26, 90, 0.58),
    0 0 0 1px color-mix(in srgb, var(--text-color) 10%, transparent);
}
.lm__img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 10px;
}
.lm__shot figcaption {
  margin-top: 14px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 38%, transparent);
  text-align: right;
}

@media (max-width: 900px) {
  .lm {
    padding: 96px 20px 64px;
  }
  .lm__top,
  .lm__foot {
    left: 20px;
    right: 20px;
  }
  .lm__foot span:last-child {
    display: none;
  }
  .lm__grid {
    grid-template-columns: 1fr;
    gap: 36px;
  }
  .lm__title {
    font-size: clamp(1.9rem, 8vw, 2.8rem);
  }
  .lm__shot {
    transform: none;
  }
}
</style>
