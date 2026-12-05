<!--
  HeroLight —— 首页头图（浅色主题）：建造现场 + 可变字

  左边是标题，右边是一块真正在「建造」的体素微缩场景（VoxelDiorama：地形 + 小屋 + 两棵树，
  进场时方块从地下依次升起，点击重播，拖拽旋转，悬停抬起单块）。
  标题第二行用 VariableProximity：中文逐字跟着指针距离连续变重（MiSans VF 的 wght 轴 340→760），
  只有一行会变 —— 三行都变会让整块文字跳动，一行变才有「被指针压过」的局部感。

  排版（1440×900 基准）：外边距 84，左栏 504，右栏到 1356；文字右缘与岛体左缘之间留 100px 纯纸空白，
  不叠压、不加任何蒙版 —— 这是让标题和 3D 不打架的唯一办法。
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
const VoxelDiorama = defineAsyncComponent({
  loader: () => import('../hero/VoxelDiorama.vue'),
  onError(_error, retry, fail, attempts) {
    if (attempts <= 1) retry()
    else {
      sceneFailed.value = true
      fail()
    }
  },
})

const hostRef = ref<HTMLElement | null>(null)
const ready = ref(false)

const LINE_1 = HERO_COPY.light.line1
const LINE_2 = HERO_COPY.light.line2
const LINE_3 = HERO_COPY.light.line3
const LEAD = HERO_COPY.light.lead

/* ---- 复制服务器地址：复制成功按钮文字不变宽（先测宽再锁死） ---- */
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
  // 场景开始建造后再让文案进场：不然文字提前落位、方块后到，像两段不相干的动画
  window.setTimeout(() => (ready.value = true), 120)
})
</script>

<template>
  <section ref="hostRef" class="hl" :class="{ 'is-ready': ready }">
    <div class="hl__dots" aria-hidden="true" />

    <header class="hl__top">
      <span class="hl__brand">LUMINOLCRAFT</span>
      <span class="hl__meta">JAVA EDITION · PURE / SURVIVAL · 1.21.x</span>
    </header>

    <div class="hl__body">
      <div class="hl__copy">
        <p class="hl__kicker"><i></i>公益服务器 · 无需正版账号</p>

        <h1 class="hl__title">
          <span class="hl__line">{{ LINE_1 }}</span>
          <span class="hl__line hl__line--live">
            <VariableProximity
              :label="LINE_2"
              :container-ref="hostRef"
              :radius="260"
              falloff="gaussian"
              :smoothing="0.16"
              from-font-variation-settings="'wght' 340"
              to-font-variation-settings="'wght' 760"
              :scale="1.012"
              :lift="0.02"
            />
          </span>
          <span class="hl__line">{{ LINE_3 }}</span>
        </h1>

        <p class="hl__lead">{{ LEAD }}</p>

        <div class="hl__acts">
          <a class="hl__btn hl__btn--solid" :href="QQ_GROUP" target="_blank" rel="noopener">
            加入交流群
          </a>
          <button ref="copyRef" class="hl__btn hl__btn--ghost" type="button" @click="copyAddress">
            <span class="hl__addr">{{ copied ? '已复制' : SERVER_ADDRESS }}</span>
          </button>
        </div>
      </div>

      <div class="hl__scene">
        <VoxelDiorama v-if="!reduceMotion && !sceneFailed" @ready="ready = true" />
        <p v-if="!reduceMotion && !sceneFailed" class="hl__hint">拖拽旋转 · 点击场景重播建造</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hl {
  position: relative;
  min-height: 100vh;
  padding: 118px 0 56px;
  overflow: hidden;
  background: #f7f5fb;
  color: #191423;
}
@supports (min-height: 100svh) {
  .hl {
    min-height: 100svh;
  }
}

/* 右上角极淡点阵：给纸面一点纹理，不参与任何交互 */
.hl__dots {
  position: absolute;
  top: 0;
  right: 0;
  width: 620px;
  height: 520px;
  pointer-events: none;
  background-image: radial-gradient(rgba(25, 20, 35, 0.16) 1px, transparent 1px);
  background-size: 22px 22px;
  mask-image: radial-gradient(120% 120% at 100% 0%, #000 0%, transparent 68%);
  opacity: 0.55;
}

.hl__top {
  position: relative;
  width: min(1600px, 100% - 96px);
  margin: 0 auto;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(25, 20, 35, 0.1);
  font-size: 10.5px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #6b6478;
}
.hl__brand {
  font-weight: 600;
  letter-spacing: 0.24em;
  color: #191423;
}

/*
 * 内容整体限宽并居中：2560 这类宽屏下如果让两栏自由伸展，
 * 文字会被顶到屏幕最左边、3D 又孤零零飘在右侧，中间空出一大条。
 */
.hl__body {
  position: relative;
  width: min(1600px, 100% - 96px);
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 512px) minmax(0, clamp(660px, 46vw, 960px));
  gap: clamp(56px, 5vw, 96px);
  justify-content: center;
  align-items: center;
  min-height: calc(100svh - 200px);
}

.hl__copy {
  /* 文案整体略微上移，和岛体的视觉重心对齐 */
  margin-top: -24px;
}

.hl__kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 18px;
  font-size: 10.5px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #6d4fd0;
}
.hl__kicker i {
  width: 24px;
  height: 1px;
  background: currentColor;
  opacity: 0.6;
}

.hl__title {
  margin: 0;
  font-size: clamp(2.3rem, 5vw, 5.2rem);
  font-weight: 340;
  line-height: 1.12;
  letter-spacing: -0.035em;
  color: #191423;
}
.hl__line {
  display: block;
  /* 变重的那行会略微变宽，留一点余量避免换行 */
  padding-right: 0.04em;
}

.hl__lead {
  margin: 26px 0 0;
  max-width: 420px;
  font-size: 14.5px;
  line-height: 1.75;
  color: #5d5770;
}

.hl__acts {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 32px;
}
.hl__btn {
  display: inline-flex;
  align-items: center;
  height: 44px;
  padding: 0 20px;
  border-radius: 8px;
  border: 0;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    transform 0.18s ease;
}
.hl__btn--solid {
  background: #191423;
  color: #fafafa;
}
.hl__btn--solid:hover {
  background: #322a45;
  transform: translateY(-1px);
}
.hl__btn--ghost {
  border: 1px solid rgba(25, 20, 35, 0.16);
  background: rgba(255, 255, 255, 0.6);
  color: #3d3550;
}
.hl__btn--ghost:hover {
  border-color: rgba(109, 79, 208, 0.5);
}
.hl__addr {
  font-size: 13px;
  letter-spacing: 0.04em;
  font-variant-numeric: tabular-nums;
}

/* 3D 场景：只给位置，尺寸由网格单元撑开 */
.hl__scene {
  position: relative;
  height: clamp(560px, 62svh, 900px);
  margin-left: 0;
}
.hl__hint {
  position: absolute;
  left: 2px;
  /* 放在画布下沿之外：模型放大后会盖住它 */
  bottom: -22px;
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #6b6478;
  pointer-events: none;
}

/* 文案入场：等场景起手后再落位，避免两套动画错拍 */
.hl__copy > * {
  opacity: 0;
  transform: translateY(10px);
  transition:
    opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}
.is-ready .hl__copy > * {
  opacity: 1;
  transform: none;
}
.is-ready .hl__kicker {
  transition-delay: 0.02s;
}
.is-ready .hl__title {
  transition-delay: 0.08s;
}
.is-ready .hl__lead {
  transition-delay: 0.16s;
}
.is-ready .hl__acts {
  transition-delay: 0.22s;
}

@media (max-width: 1200px) {
  .hl__top,
  .hl__body {
    width: calc(100% - 80px);
  }
}

@media (max-width: 1100px) {
  .hl {
    padding: 104px 0 48px;
  }
  .hl__top,
  .hl__body {
    width: calc(100% - 80px);
  }
  .hl__body {
    gap: 40px;
  }
}

@media (max-width: 900px) {
  .hl {
    padding: 92px 0 40px;
  }
  .hl__top,
  .hl__body {
    width: calc(100% - 40px);
  }
  .hl__body {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
    min-height: 0;
  }
  .hl__copy {
    margin-top: 8px;
  }
  .hl__title {
    font-size: clamp(2rem, 8.6vw, 2.6rem);
  }
  .hl__scene {
    height: 42svh;
    margin-left: 0;
    margin-top: -4px;
    order: 2;
  }
  .hl__hint {
    right: 0;
    bottom: 4px;
  }
  .hl__dots {
    width: 320px;
    height: 280px;
  }
  .hl__meta {
    display: none;
  }
}
</style>
