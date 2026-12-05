<!--
  HeroDark —— 首页头图（深色主题）：夜里的同一座岛

  和浅色共用同一个体素模型与同一套建造动画，只是换了时间：白天是纸面与自然光，夜里是冷月光 + 屋里暖窗灯。
  方块压成低明度紫灰，只有窗户、火把和月光边缘是亮的；远处一层星点，岛体缓慢浮沉、可拖拽旋转。

  这里不放任何数字。TPS、在线人数、开服天数这类玩意没有真实来源，写上去就是假数据，
  所以底部只留真实存在的东西：版本、玩法、地址。
-->
<script setup lang="ts">
import { defineAsyncComponent, onMounted, ref } from 'vue'
import VariableProximity from '@/components/bits/VariableProximity.vue'
import { HERO_COPY, QQ_GROUP, SERVER_ADDRESS } from '@/config/home-content'

// three.js（~644KB）异步加载：文字/按钮不等 3D 场景，首屏主包不含 three。
// 失败兜底：网络抖动重试一次，再失败就回退 hero 现有静态呈现（不炸版，只收掉悬停提示）。
// reduced-motion：3D 不自动启动（场景组件无内部分支，这里直接不挂载）。
const reduceMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const sceneFailed = ref(false)
const NightDiorama = defineAsyncComponent({
  loader: () => import('../hero/NightDiorama.vue'),
  onError(_error, retry, fail, attempts) {
    if (attempts <= 1) retry()
    else {
      sceneFailed.value = true
      fail()
    }
  },
})

const hostRef = ref<HTMLElement | null>(null)
const sceneRef = ref<HTMLElement | null>(null)

const LINE_1 = HERO_COPY.dark.line1
const LINE_2 = HERO_COPY.dark.line2
const LEAD = HERO_COPY.dark.lead

const ready = ref(false)

const copied = ref(false)
const copyRef = ref<HTMLButtonElement | null>(null)
let copyTimer: ReturnType<typeof setTimeout> | null = null

async function copyAddress() {
  try {
    await navigator.clipboard.writeText(SERVER_ADDRESS)
  } catch {
    return
  }
  const el = copyRef.value
  if (el) el.style.minWidth = `${el.offsetWidth}px`
  copied.value = true
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    copied.value = false
    if (copyRef.value) copyRef.value.style.minWidth = ''
  }, 2000)
}

onMounted(() => {
  window.setTimeout(() => (ready.value = true), 120)
})
</script>

<template>
  <section ref="hostRef" class="hd" :class="{ 'is-ready': ready }">
    <header class="hd__top">
      <span class="hd__brand">LUMINOLCRAFT</span>
      <span class="hd__edition">JAVA EDITION · PURE / SURVIVAL · 1.21.x</span>
    </header>

    <div class="hd__body">
      <div class="hd__copy">
        <p class="hd__kicker"><i></i>公益服务器 · 无需正版账号</p>

        <h1 class="hd__title">
          <span class="hd__line">{{ LINE_1 }}</span>
          <span class="hd__line">
            <VariableProximity
              :label="LINE_2"
              :container-ref="hostRef"
              :radius="300"
              falloff="gaussian"
              :smoothing="0.18"
              from-font-variation-settings="'wght' 480"
              to-font-variation-settings="'wght' 800"
              :scale="1.01"
              :lift="0.015"
            />
          </span>
        </h1>

        <p class="hd__lead">{{ LEAD }}</p>

        <div class="hd__acts">
          <a class="hd__btn hd__btn--solid" :href="QQ_GROUP" target="_blank" rel="noopener"
            >加入交流群</a
          >
          <button ref="copyRef" class="hd__btn hd__btn--ghost" type="button" @click="copyAddress">
            {{ copied ? '已复制' : SERVER_ADDRESS }}
          </button>
        </div>
      </div>

      <div ref="sceneRef" class="hd__scene">
        <NightDiorama v-if="!reduceMotion && !sceneFailed" @ready="ready = true" />
        <p v-if="!reduceMotion && !sceneFailed" class="hd__hint">拖拽旋转 · 点击场景重播建造</p>
      </div>
    </div>

    <footer class="hd__foot">
      <span>JAVA 1.21.x</span>
      <span>纯净 / 综合 · 同一张地图</span>
      <span class="hd__foot-end">{{ SERVER_ADDRESS }}</span>
    </footer>
  </section>
</template>

<style scoped>
.hd {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  padding: 26px 0 28px;
  overflow: hidden;
  background: #08070d;
  color: #ece9f8;
}
@supports (min-height: 100svh) {
  .hd {
    min-height: 100svh;
  }
}

.hd__top {
  width: min(1600px, 100% - 96px);
  margin: 0 auto;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.14);
  font-size: 10px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #6f6890;
}
.hd__brand {
  font-weight: 600;
  letter-spacing: 0.26em;
  color: #d8d2ee;
}

/* 和浅色同一套栅格：内容限宽居中，宽屏下文字不贴左边、模型不被甩到很远 */
.hd__body {
  flex: 1;
  width: min(1600px, 100% - 96px);
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 512px) minmax(0, clamp(660px, 46vw, 960px));
  gap: clamp(56px, 5vw, 96px);
  justify-content: center;
  align-items: center;
  min-height: 0;
}

.hd__copy {
  pointer-events: none;
}

.hd__kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 22px;
  font-size: 10.5px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #a78bfa;
}
.hd__kicker i {
  width: 24px;
  height: 1px;
  background: currentColor;
  opacity: 0.7;
}

.hd__title {
  margin: 0;
  font-size: clamp(2rem, 4.3vw, 4.1rem);
  font-weight: 480;
  line-height: 1.12;
  letter-spacing: -0.035em;
  color: #f4f1ff;
}
.hd__line {
  display: block;
  padding-right: 0.04em;
}

.hd__lead {
  margin: 24px 0 0;
  max-width: 460px;
  font-size: 14.5px;
  line-height: 1.75;
  color: #8f88ab;
}

.hd__acts {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 32px;
  pointer-events: auto;
}
.hd__btn {
  display: inline-flex;
  align-items: center;
  height: 44px;
  padding: 0 20px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  text-decoration: none;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    transform 0.18s ease;
}
.hd__btn--solid {
  background: #6d4fd0;
  color: #f7f4ff;
}
.hd__btn--solid:hover {
  background: #7d5fe0;
  transform: translateY(-1px);
}
.hd__btn--ghost {
  background: rgba(167, 139, 250, 0.06);
  border-color: rgba(167, 139, 250, 0.28);
  color: #cfc7ea;
  font-variant-numeric: tabular-nums;
}
.hd__btn--ghost:hover {
  border-color: rgba(167, 139, 250, 0.6);
}

.hd__scene {
  position: relative;
  height: clamp(560px, 62svh, 900px);
}

.hd__hint {
  position: absolute;
  left: 2px;
  bottom: -4px;
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #6f6890;
  pointer-events: none;
}

.hd__foot {
  width: min(1600px, 100% - 96px);
  margin: 0 auto;
  display: flex;
  gap: 24px;
  padding-top: 16px;
  border-top: 1px solid rgba(167, 139, 250, 0.14);
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #6f6890;
}
.hd__foot-end {
  margin-left: auto;
  /* 右下角有站内的悬浮助手按钮，别让地址钻到它下面 */
  margin-right: 118px;
  color: #8f88ab;
  text-transform: none;
  letter-spacing: 0.08em;
}

/* 文案等场景起手后再落位 */
.hd__copy > * {
  opacity: 0;
  transform: translateY(10px);
  transition:
    opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}
.is-ready .hd__copy > * {
  opacity: 1;
  transform: none;
}
.is-ready .hd__title {
  transition-delay: 0.08s;
}
.is-ready .hd__lead {
  transition-delay: 0.16s;
}
.is-ready .hd__acts {
  transition-delay: 0.22s;
}

@media (max-width: 1200px) {
  .hd__top,
  .hd__body,
  .hd__foot {
    width: calc(100% - 80px);
  }
}

@media (max-width: 1100px) {
  .hd {
    padding: 22px 0 24px;
  }
  .hd__body {
    gap: 32px;
  }
}

@media (max-width: 900px) {
  .hd {
    padding: 78px 0 22px;
  }
  .hd__top,
  .hd__body,
  .hd__foot {
    width: calc(100% - 40px);
  }
  .hd__body {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .hd__title {
    font-size: clamp(1.9rem, 8.2vw, 2.5rem);
  }
  .hd__edition,
  .hd__foot {
    display: none;
  }
  .hd__scene {
    height: 44svh;
  }
  .hd__hint {
    left: 0;
    bottom: 2px;
  }
}
</style>
