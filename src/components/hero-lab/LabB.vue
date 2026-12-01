<!--
  浅色头图 · 方案 B「线框方块」

  右侧是一整块 WebGL 线框方块阵列：每块朝指针翻面，扫过会自转，点击起涟漪；
  浅色下用纸面作面、紫色作描边、虚线边，读起来像一张结构草图而不是黑墙。
  左下角接一条机场翻牌状态行，把「服务器在跑」这件事做成机械读数。

  组合：Cubes（右侧主体）+ SplitFlapText（底部状态行）。
-->
<script setup lang="ts">
import Cubes from '@/components/bits/Cubes.vue'
import SplitFlapText from '@/components/bits/SplitFlapText.vue'
import { QQ_GROUP, SERVER_ADDRESS } from '@/config/home-content'

const TITLE = '与朋友一起，建造属于我们的世界'

const STATUS = ['PURE SURVIVAL', 'MODDED WORLD', 'JAVA 1.21.4', '24-7 ONLINE']
</script>

<template>
  <section class="lb">
    <div class="lb__copy">
      <p class="lb__kicker"><i></i>JAVA EDITION · 公益服务器</p>

      <h1 class="lb__title">{{ TITLE }}</h1>

      <p class="lb__lead">
        纯净与综合两套玩法共用一张地图。无需正版账号，进服即玩；地址就是下面这一行。
      </p>

      <div class="lb__acts">
        <a class="lb__btn lb__btn--solid" :href="QQ_GROUP" target="_blank" rel="noopener">
          加入交流群
        </a>
        <span class="lb__btn lb__btn--ghost">{{ SERVER_ADDRESS }}</span>
      </div>

      <div class="lb__status">
        <span class="lb__status-k">STATUS</span>
        <SplitFlapText
          :words="STATUS"
          charset="alphanumeric"
          :pad-to="13"
          :font-size="22"
          :gap="4"
          :tile-radius="4"
          tile-color="#f3f1f8"
          text-color="#241d33"
          :depth="0.35"
          :glare="0.16"
          :cycle-delay="3200"
          align="left"
        />
      </div>
    </div>

    <div class="lb__panel">
      <div class="lb__panel-inner">
        <Cubes
          :grid-size="7"
          :gap="0.26"
          face-color="#fafafa"
          edge-color="#3f3189"
          :edge-width="1.15"
          edge-style="dashed"
          :face-opacity="0.86"
          :shading="0.7"
          :max-angle="42"
          :radius="3.2"
          :speed="1"
          :brush="1.1"
          :perspective="0.55"
          ripple-color="#6d4fd0"
          :ripple-speed="1"
        />
      </div>
      <span class="lb__panel-tag lb__panel-tag--tl">7 x 7 / WIREFRAME</span>
      <span class="lb__panel-tag lb__panel-tag--br">DRAG · CLICK</span>
    </div>
  </section>
</template>

<style scoped>
.lb {
  position: relative;
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 1.02fr) minmax(0, 0.98fr);
  align-items: center;
  gap: 56px;
  padding: 120px 48px 64px;
  overflow: hidden;
  background: #fafafa;
  color: #191423;
}
@supports (min-height: 100svh) {
  .lb {
    min-height: 100svh;
  }
}

.lb__copy {
  max-width: 580px;
  justify-self: end;
}

.lb__kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 22px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #6d4fd0;
}
.lb__kicker i {
  width: 26px;
  height: 1px;
  background: currentColor;
  opacity: 0.6;
}

.lb__title {
  margin: 0;
  font-size: clamp(2.2rem, 3.6vw, 3.4rem);
  font-weight: 700;
  line-height: 1.16;
  letter-spacing: -0.03em;
  text-wrap: balance;
}

.lb__lead {
  margin: 24px 0 0;
  max-width: 30em;
  font-size: 15.5px;
  line-height: 1.75;
  color: #5d5770;
}

.lb__acts {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 32px;
}
.lb__btn {
  display: inline-flex;
  align-items: center;
  height: 44px;
  padding: 0 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    transform 0.18s ease;
}
.lb__btn--solid {
  background: #191423;
  color: #fafafa;
}
.lb__btn--solid:hover {
  background: #322a45;
  transform: translateY(-1px);
}
.lb__btn--ghost {
  border: 1px solid rgba(25, 20, 35, 0.16);
  color: #3d3550;
  font-family: var(--font-mono);
  font-size: 12.5px;
  letter-spacing: 0.06em;
}
.lb__btn--ghost:hover {
  border-color: rgba(109, 79, 208, 0.5);
}

.lb__status {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 44px;
  padding-top: 18px;
  border-top: 1px solid rgba(25, 20, 35, 0.1);
}
.lb__status-k {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.2em;
  color: #a09aad;
}

/* 右侧面板：只给尺寸，方块由 canvas 自己铺满 */
.lb__panel {
  position: relative;
  height: min(74vh, 640px);
  border: 1px solid rgba(25, 20, 35, 0.1);
  border-radius: 14px;
  background: radial-gradient(120% 100% at 30% 10%, #ffffff 0%, #fafafa 55%, #f4f2f8 100%);
  overflow: hidden;
}
.lb__panel-inner {
  position: absolute;
  inset: 0;
}
.lb__panel-tag {
  position: absolute;
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.16em;
  color: #a09aad;
  pointer-events: none;
}
.lb__panel-tag--tl {
  top: 14px;
  left: 16px;
}
.lb__panel-tag--br {
  right: 16px;
  bottom: 14px;
}

@media (max-width: 1000px) {
  .lb {
    grid-template-columns: minmax(0, 1fr);
    gap: 36px;
    padding: 96px 24px 48px;
  }
  .lb__copy {
    max-width: none;
    justify-self: start;
  }
  .lb__panel {
    height: 380px;
    order: 2;
  }
  .lb__status {
    margin-top: 30px;
  }
}
@media (max-width: 560px) {
  .lb__panel {
    height: 300px;
  }
  .lb__btn {
    flex: 1;
    justify-content: center;
  }
}
</style>
