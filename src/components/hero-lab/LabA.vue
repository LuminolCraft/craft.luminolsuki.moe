<!--
  浅色头图 · 方案 A「矢量图版」

  主体是 TechText：标题平时是实心字形，指针扫过处被拆成虚线矢量路径，带节点手柄与尺寸标注，
  像在制图软件里查看文字轮廓。背景是一层极淡的工程网格 + 四角定位标记，不加任何图片。
  光标换成 Crosshair：全局坐标读数 + 目标锁定框，把整块画面拉进「图纸」的语境。

  组合：TechText（主体）+ Crosshair（光标）+ 纯 CSS 网格（底）。
-->
<script setup lang="ts">
import { ref } from 'vue'
import TechText from '@/components/bits/TechText.vue'
import Crosshair from '@/components/bits/Crosshair.vue'
import { SERVER_ADDRESS } from '@/config/home-content'

const TITLE = '与朋友一起建造世界'
const META = [
  { k: 'ADDR', v: SERVER_ADDRESS },
  { k: 'VER', v: 'JAVA 1.21.4' },
  { k: 'MODE', v: 'PURE / MODDED' },
]

const hostRef = ref<HTMLElement | null>(null)
</script>

<template>
  <section ref="hostRef" class="la">
    <div class="la__grid" aria-hidden="true" />
    <span class="la__frame" aria-hidden="true" />

    <header class="la__top">
      <span class="la__brand">LUMINOLCRAFT · HERO STUDY A</span>
      <span class="la__idx">01 / 03</span>
    </header>

    <div class="la__stage">
      <span class="la__side la__side--l" aria-hidden="true">TITLE / VECTOR PREVIEW</span>
      <span class="la__side la__side--r" aria-hidden="true">NODES 128 · PATHS 41</span>

      <p class="la__kicker"><i></i>JAVA EDITION · 公益服务器</p>

      <div class="la__word">
        <TechText
          :text="TITLE"
          :font-size="228"
          color="#191423"
          accent-color="#6d4fd0"
          :letter-spacing="-0.02"
          reveal="letter"
          :specks="16"
          :reach="300"
          :labels="true"
          :guides="false"
          :draggable="false"
          intro="assemble"
          :intro-duration="1.5"
        />
      </div>

      <p class="la__hint">指针扫过，字形分解为矢量路径 · 悬停暂停</p>

      <ul class="la__legend" aria-hidden="true">
        <li><i class="la__sw la__sw--solid"></i>实心字形</li>
        <li><i class="la__sw la__sw--dash"></i>矢量路径</li>
        <li><i class="la__sw la__sw--node"></i>节点 / 尺寸标注</li>
      </ul>
    </div>

    <footer class="la__foot">
      <div v-for="m in META" :key="m.k" class="la__metric">
        <span class="la__metric-k">{{ m.k }}</span>
        <span class="la__metric-v">{{ m.v }}</span>
      </div>
      <span class="la__scale" aria-hidden="true">SCALE 1:1 · 1440 × 900</span>
    </footer>

    <Crosshair
      :container-ref="hostRef"
      color="#6d4fd0"
      :opacity="0.55"
      :thickness="1"
      :gap="14"
      :fade="160"
      :smoothing="0.22"
      :show-coordinates="false"
      target-effect="lock"
      target-selector="a, button, .la__metric"
    />
  </section>
</template>

<style scoped>
.la {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  padding: 30px 48px 34px;
  overflow: hidden;
  background: #fafafa;
  color: #191423;
}
@supports (min-height: 100svh) {
  .la {
    min-height: 100svh;
  }
}

/* 工程网格：40px 细线 + 200px 主线，只在画面里当底纹，不抢字 */
.la__grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(25, 20, 35, 0.05) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(25, 20, 35, 0.05) 1px, transparent 1px),
    linear-gradient(to right, rgba(25, 20, 35, 0.09) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(25, 20, 35, 0.09) 1px, transparent 1px);
  background-size:
    40px 40px,
    40px 40px,
    200px 200px,
    200px 200px;
  mask-image: radial-gradient(120% 90% at 50% 46%, #000 40%, rgba(0, 0, 0, 0.35) 100%);
}

/* 内嵌细框：把整块画面收成「一张图纸」 */
.la__frame {
  position: absolute;
  inset: 14px;
  border: 1px solid rgba(25, 20, 35, 0.12);
  pointer-events: none;
}

.la__top,
.la__foot {
  position: relative;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 24px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #7a7488;
}
.la__top {
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(25, 20, 35, 0.1);
}
.la__stage {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
  padding: 24px 0 12px;
}

/* 两侧竖排读数：把中缝的空档占住，画面才像一张图纸而不是一行字 */
.la__side {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  writing-mode: vertical-rl;
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.34em;
  text-transform: uppercase;
  color: #b3adbf;
}
.la__side--l {
  left: 0;
}
.la__side--r {
  right: 0;
}

.la__kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #6d4fd0;
}
.la__kicker i {
  width: 26px;
  height: 1px;
  background: currentColor;
  opacity: 0.6;
}

/* TechText 自己按容器算字号，这里只给一个够宽够高的画布 */
.la__word {
  width: 100%;
  height: clamp(150px, 26vh, 260px);
}

.la__hint {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.12em;
  color: #9a94a8;
}

/* 图例：解释指针交互，同时把标题下方的空档压住 */
.la__legend {
  display: flex;
  gap: 26px;
  margin: 18px 0 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #8b8598;
}
.la__legend li {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.la__sw {
  width: 16px;
  height: 10px;
  border: 1px solid #191423;
}
.la__sw--solid {
  background: #191423;
}
.la__sw--dash {
  border-style: dashed;
}
.la__sw--node {
  position: relative;
  border: none;
  background:
    linear-gradient(#191423, #191423) center / 8px 1px no-repeat,
    linear-gradient(#191423, #191423) center / 1px 8px no-repeat;
}
.la__sw--node::after {
  content: '';
  position: absolute;
  right: -3px;
  bottom: -3px;
  width: 4px;
  height: 4px;
  background: #6d4fd0;
}

.la__foot {
  padding-top: 16px;
  border-top: 1px solid rgba(25, 20, 35, 0.1);
  justify-content: flex-start;
  gap: 56px;
}
.la__metric {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.la__metric-k {
  color: #a09aad;
}
.la__metric-v {
  color: #191423;
  letter-spacing: 0.06em;
}
.la__scale {
  margin-left: auto;
  color: #a09aad;
}

@media (max-width: 900px) {
  .la {
    padding: 22px 20px 26px;
  }
  .la__brand,
  .la__scale,
  .la__side,
  .la__legend {
    display: none;
  }
  .la__word {
    height: 120px;
  }
  .la__foot {
    gap: 22px;
    flex-wrap: wrap;
  }
}
</style>
