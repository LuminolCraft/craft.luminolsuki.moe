<!--
  浅色头图 · 方案 C「可变字排版」

  标题用 VariableProximity：中文逐字跟着指针距离连续改变字重（MiSans VF 的 wght 轴 300–900），
  指针经过处字形变粗并微微抬起 —— 不是 hover 切换，是连续插值，所以有「压」的手感。
  背景是 CursorGrid：一格一格的细网格，指针扫过的格子亮起后慢慢回落，像一块感光板。

  组合：VariableProximity（标题）+ CursorGrid（背景）。
-->
<script setup lang="ts">
import { ref } from 'vue'
import VariableProximity from '@/components/bits/VariableProximity.vue'
import CursorGrid from '@/components/bits/CursorGrid.vue'
import { QQ_GROUP } from '@/config/home-content'

const hostRef = ref<HTMLElement | null>(null)

const LINE_1 = '与朋友一起'
const LINE_2 = '建造属于我们的世界'

/** 右侧字重样张：同一字在四个轴值上的样子，把「可变」讲明白 */
const WEIGHTS = [300, 500, 700, 900]
</script>

<template>
  <section ref="hostRef" class="lc">
    <CursorGrid
      class="lc__grid"
      :cell-size="64"
      :radius="210"
      falloff="smooth"
      highlight="area"
      light-mode
      grid-style="lines"
      grid-color="#2a2440"
      color="#6d4fd0"
      :grid-opacity="0.18"
      :max-opacity="0.9"
      :fill-opacity="0.05"
      :line-width="1"
      :hold-time="320"
      :fade-duration="900"
      :spotlight="0.5"
      :edge-fade="0.25"
      :ambient="0.02"
    />

    <div class="lc__inner">
      <div class="lc__left">
        <p class="lc__kicker"><i></i>SURVIVAL · PURE / MODDED</p>

        <h1 class="lc__title">
          <span class="lc__line">
            <VariableProximity
              :label="LINE_1"
              :container-ref="hostRef"
              :radius="230"
              falloff="gaussian"
              :smoothing="0.16"
              from-font-variation-settings="'wght' 300"
              to-font-variation-settings="'wght' 900"
              :scale="1.015"
              :lift="0.02"
            />
          </span>
          <span class="lc__line">
            <VariableProximity
              :label="LINE_2"
              :container-ref="hostRef"
              :radius="230"
              falloff="gaussian"
              :smoothing="0.16"
              from-font-variation-settings="'wght' 300"
              to-font-variation-settings="'wght' 900"
              :scale="1.015"
              :lift="0.02"
            />
          </span>
        </h1>

        <p class="lc__lead">
          一张地图，两套玩法。无需正版账号，进服即玩；把地址发给朋友，今晚就能开工。
        </p>

        <div class="lc__acts">
          <a class="lc__btn" :href="QQ_GROUP" target="_blank" rel="noopener">加入交流群</a>
          <span class="lc__hint">移动指针，字重跟距离连续变化</span>
        </div>
      </div>

      <aside class="lc__spec" aria-hidden="true">
        <span class="lc__spec-k">WGHT · 300 → 900</span>
        <div v-for="w in WEIGHTS" :key="w" class="lc__spec-row">
          <span class="lc__spec-char" :style="{ fontVariationSettings: `'wght' ${w}` }">建</span>
          <span class="lc__spec-w">{{ w }}</span>
        </div>
        <span class="lc__spec-note">MISANS VF</span>
      </aside>
    </div>

    <footer class="lc__ruler" aria-hidden="true">
      <span v-for="n in 24" :key="n" class="lc__tick" :class="{ 'is-major': n % 4 === 1 }" />
      <span class="lc__ruler-label">0</span>
      <span class="lc__ruler-label lc__ruler-label--end">1440</span>
    </footer>
  </section>
</template>

<style scoped>
.lc {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  overflow: hidden;
  background: #fafafa;
  color: #191423;
}
@supports (min-height: 100svh) {
  .lc {
    min-height: 100svh;
  }
}

.lc__grid {
  position: absolute;
  inset: 0;
}

.lc__inner {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 200px;
  align-items: end;
  gap: 48px;
  width: min(1120px, 100% - 96px);
  margin: 0 auto;
  padding: 40px 0 96px;
}

/* 字重样张：竖排四个轴值，右侧的空档由它占住 */
.lc__spec {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 10px;
  border-left: 1px solid rgba(25, 20, 35, 0.1);
  padding-left: 24px;
}
.lc__spec-k,
.lc__spec-note {
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.18em;
  color: #a09aad;
}
.lc__spec-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.lc__spec-char {
  font-size: 40px;
  line-height: 1.1;
  color: #191423;
}
.lc__spec-w {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  color: #7a7488;
}
.lc__spec-note {
  margin-top: 4px;
  color: #b3adbf;
}

.lc__kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 26px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #6d4fd0;
}
.lc__kicker i {
  width: 26px;
  height: 1px;
  background: currentColor;
  opacity: 0.6;
}

.lc__title {
  margin: 0;
  font-size: clamp(2.6rem, 6.4vw, 5rem);
  font-weight: 300;
  line-height: 1.08;
  letter-spacing: -0.03em;
  color: #191423;
}
.lc__line {
  display: block;
  /* 字重插值时会略微变宽，留一点余量避免换行 */
  padding-right: 0.06em;
}

.lc__lead {
  margin: 30px 0 0;
  max-width: 34em;
  font-size: 15.5px;
  line-height: 1.8;
  color: #5d5770;
}

.lc__acts {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-top: 36px;
}
.lc__btn {
  display: inline-flex;
  align-items: center;
  height: 44px;
  padding: 0 22px;
  border-radius: 8px;
  background: #191423;
  color: #fafafa;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  transition:
    background-color 0.18s ease,
    transform 0.18s ease;
}
.lc__btn:hover {
  background: #322a45;
  transform: translateY(-1px);
}
.lc__hint {
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.12em;
  color: #a09aad;
}

/* 底部刻度尺：把画面压住的最后一条技术线 */
.lc__ruler {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 26px;
  display: flex;
  align-items: flex-end;
  gap: 0;
  padding: 0 48px;
  height: 18px;
}
.lc__tick {
  flex: 1;
  height: 5px;
  background: rgba(25, 20, 35, 0.22);
}
.lc__tick.is-major {
  height: 12px;
  background: rgba(25, 20, 35, 0.38);
}
.lc__ruler-label {
  position: absolute;
  bottom: 14px;
  left: 48px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.16em;
  color: #b3adbf;
}
.lc__ruler-label--end {
  left: auto;
  right: 48px;
}

@media (max-width: 900px) {
  .lc__inner {
    grid-template-columns: minmax(0, 1fr);
    width: calc(100% - 40px);
    padding: 32px 0 64px;
  }
  .lc__spec {
    display: none;
  }
  .lc__title {
    font-size: clamp(2rem, 10.5vw, 3rem);
  }
  .lc__ruler {
    padding: 0 20px;
  }
  .lc__ruler-label {
    left: 20px;
  }
  .lc__ruler-label--end {
    right: 20px;
  }
  .lc__acts {
    flex-wrap: wrap;
    gap: 14px;
  }
}
</style>
