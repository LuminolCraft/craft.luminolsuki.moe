<!-- src/views/Home.vue -->
<!--
  首页外壳。

  样式：src/styles/desktop/home-styles.css 与 src/styles/mobile/home-mobile.css，
        每个选择器都挂在 .home-page 之下（与 News / Support 同一套约定）。
  动效：跨区块的进入动画在 composables/useHomeAnimations.ts，
        区块自己的动画（Hero 轮播、状态计数、演示区滚动故事、截图带）在各自组件里。
  内容：文案与素材在 config/home-content.ts，团队成员在 config/team-members.ts。

  首帧只保 Hero + Status（必保内容）；折叠线以下（ConnectFlow → Team，含 SectionBreak×4）
  全部走 AsyncSection：壳首帧即渲染（--lazy-min-h 定高占位防 CLS），距视口 1600px 预取，
  且 window load 后按 DOM 顺序错峰补载（100ms 一个），快拖滚动条也不会撞见空壳。
  补入仅 opacity 180ms。区块挂载后由 useHomeReveal.registerLateSection 增量注册
  [data-reveal] / [data-compare-img]——视口外照常滚动揭示，视口内/已滚过直接终态，禁双重动画。
-->
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useHomeReveal } from '@/composables/useHomeAnimations'
import AsyncSection from '@/components/common/AsyncSection.vue'
import HeroSection from '@/components/home/sections/HeroSection.vue'
import StatusSection from '@/components/home/sections/StatusSection.vue'

const pageEl = ref<HTMLElement | null>(null)

const { start, registerLateSection } = useHomeReveal(pageEl)

onMounted(() => {
  // 首帧只有 Hero/Status 是同步的；异步区块挂载后由 registerLateSection 增量注册
  start()
})

const loadConnectFlow = () => import('@/components/home/sections/ConnectFlowCanvas.vue')
const loadSectionBreak = () => import('@/components/home/sections/SectionBreak.vue')
const loadBansPublic = () => import('@/components/home/sections/BansPublicSection.vue')
const loadShowcase = () => import('@/components/home/sections/ShowcaseSection.vue')
const loadGallery = () => import('@/components/home/sections/GallerySection.vue')
const loadSvgContour = () => import('@/components/home/sections/SvgContourSection.vue')
const loadSvgTimeline = () => import('@/components/home/sections/SvgTimelineSection.vue')
const loadCompare = () => import('@/components/home/sections/CompareSection.vue')
const loadTeam = () => import('@/components/home/sections/TeamSection.vue')

const BREAK_SCALE = {
  motif: 'scale',
  text: '进入之前先说清规矩：哪些行为会被处理，处理结果又如何公示。',
}
const BREAK_DOTS = {
  motif: 'dots',
  text: '处理记录止于此。余下的人，仍在其间建造。',
}
const BREAK_CONTOUR = {
  motif: 'contour',
  text: '以上截图均取自同一张地图 —— 自开服起，它未曾重置。',
}
const BREAK_WAVE = {
  motif: 'wave',
  text: '十四个月后，两张图从同一台机器上分出两条路，差别并不在硬件。',
}
</script>

<template>
  <div ref="pageEl" class="home-page">
    <!-- 必保首帧 -->
    <HeroSection />
    <StatusSection />

    <!-- 折叠线以下：异步区块（壳首帧即渲染，预取后淡入补入） -->
    <AsyncSection
      class="lazy-shell lazy-shell--cf"
      :loader="loadConnectFlow"
      :on-section-mounted="registerLateSection"
    />
    <AsyncSection
      class="lazy-shell lazy-shell--sb"
      :loader="loadSectionBreak"
      :section-props="BREAK_SCALE"
      :on-section-mounted="registerLateSection"
    />
    <AsyncSection
      class="lazy-shell lazy-shell--bans"
      :loader="loadBansPublic"
      :on-section-mounted="registerLateSection"
    />
    <AsyncSection
      class="lazy-shell lazy-shell--sb"
      :loader="loadSectionBreak"
      :section-props="BREAK_DOTS"
      :on-section-mounted="registerLateSection"
    />
    <AsyncSection
      class="lazy-shell lazy-shell--showcase"
      :loader="loadShowcase"
      :on-section-mounted="registerLateSection"
    />
    <AsyncSection
      class="lazy-shell lazy-shell--gallery"
      :loader="loadGallery"
      :on-section-mounted="registerLateSection"
    />
    <AsyncSection
      class="lazy-shell lazy-shell--sb"
      :loader="loadSectionBreak"
      :section-props="BREAK_CONTOUR"
      :on-section-mounted="registerLateSection"
    />
    <AsyncSection
      class="lazy-shell lazy-shell--ct"
      :loader="loadSvgContour"
      :on-section-mounted="registerLateSection"
    />
    <AsyncSection
      class="lazy-shell lazy-shell--tl"
      :loader="loadSvgTimeline"
      :on-section-mounted="registerLateSection"
    />
    <AsyncSection
      class="lazy-shell lazy-shell--sb"
      :loader="loadSectionBreak"
      :section-props="BREAK_WAVE"
      :on-section-mounted="registerLateSection"
    />
    <AsyncSection
      class="lazy-shell lazy-shell--compare"
      :loader="loadCompare"
      :on-section-mounted="registerLateSection"
    />
    <AsyncSection
      class="lazy-shell lazy-shell--team"
      :loader="loadTeam"
      :on-section-mounted="registerLateSection"
    />
  </div>
</template>

<style>
/* 首页样式：桌面与窄屏分别在两个共享样式文件里（与 News / Support 同一套约定）。
   每个选择器都挂在 .home-page 之下，保证不会外泄到其他页面。 */
@import '@/styles/desktop/home-styles.css';
@import '@/styles/desktop/home-sections.css';
@import '@/styles/mobile/home-mobile.css';

/* ------------------------------------------------------------------ */
/* 异步区块壳的占位高度（--lazy-min-h → AsyncSection 的 min-height）     */
/*                                                                     */
/* 由各区块现有样式/内容推定终高，取略小值：宁可补入时轻微增高，          */
/* 也不要留出大块空白。精确值在下面每个选择器的注释里。                  */
/* ------------------------------------------------------------------ */
.home-page .lazy-shell--cf {
  /* .cf：上下 padding 206 + 头部约 177 + 画布 1136×400/1040≈437 ≈ 820 */
  --lazy-min-h: 800px;
}
.home-page .lazy-shell--sb {
  /* .sb__row：26+26 padding + 13px×1.7 单行文本 ≈ 75 */
  --lazy-min-h: 74px;
}
.home-page .lazy-shell--bans {
  /* .lp-sec：206 + 头部约 144 + 面板（32+40+表格 6 行+分页 ≈ 412）≈ 834 */
  --lazy-min-h: 800px;
}
.home-page .lazy-shell--showcase {
  /* .showcase：padding-top 96 + .showcase__grid min-height 240vh（钉住滚动，精确值） */
  --lazy-min-h: calc(240vh + 96px);
}
.home-page .lazy-shell--gallery {
  /* .gallery：152 + 头部约 132 + 壁画 max(420px, 62vh) ≈ 284 + 62vh */
  --lazy-min-h: calc(62vh + 280px);
}
.home-page .lazy-shell--ct {
  /* .ct：206 + 栅格 max(文案≈251, 图形 603×480/1000≈289) ≈ 495 */
  --lazy-min-h: 480px;
}
.home-page .lazy-shell--tl {
  /* .tl：206 + 头部约 181 + 画布 1136×400/1000≈454 + 脚注 30 ≈ 871 */
  --lazy-min-h: 850px;
}
.home-page .lazy-shell--compare {
  /* .compare：192 + 双卡（图+文+标签 ≈ 645）+ 维度手风琴（320+标签）≈ 1227 */
  --lazy-min-h: 1180px;
}
.home-page .lazy-shell--team {
  /* .team：192 + 头部约 110 + 列表 6×104 + margin 40 ≈ 966 */
  --lazy-min-h: 940px;
}

/* 展示区在 ≤1024 退化成普通流式（无 240vh 钉住） */
@media (max-width: 1024px) {
  .home-page .lazy-shell--showcase {
    --lazy-min-h: 720px;
  }
  .home-page .lazy-shell--compare {
    --lazy-min-h: 1100px;
  }
}

/* 壁画在 900–1279 是 56vh */
@media (min-width: 900px) and (max-width: 1279px) {
  .home-page .lazy-shell--gallery {
    --lazy-min-h: calc(56vh + 280px);
  }
}

/* 地形区在 ≤980 变单列（图形更宽更高） */
@media (min-width: 901px) and (max-width: 980px) {
  .home-page .lazy-shell--ct {
    --lazy-min-h: 880px;
  }
}

@media (max-width: 900px) {
  .home-page .lazy-shell--cf {
    /* 窄屏竖排 5 张卡片：140 + 头部约 178 + 卡片流约 410 ≈ 728 */
    --lazy-min-h: 700px;
  }
  .home-page .lazy-shell--sb {
    /* 窄屏文案换行两行：20+20 + 2×22 ≈ 85 */
    --lazy-min-h: 82px;
  }
  .home-page .lazy-shell--bans {
    --lazy-min-h: 720px;
  }
  .home-page .lazy-shell--gallery {
    /* 窄屏横向截图带：80×2 + 头部约 147 + 轨道 82vw×10/16≈208 ≈ 515 */
    --lazy-min-h: 500px;
  }
  .home-page .lazy-shell--ct {
    /* 单列：140 + 文案约 251 + 28 + 图形（≈360×0.48≈173）≈ 592 */
    --lazy-min-h: 570px;
  }
  .home-page .lazy-shell--tl {
    /* 140 + 头部约 209 + 滑动提示 20 + 画布（min-width 1000 → 400-30）+ 脚注 30 ≈ 769 */
    --lazy-min-h: 740px;
  }
  .home-page .lazy-shell--compare {
    /* 单列双卡 + 手风琴：160 + 2×557 + 56 + 390 ≈ 1720，留余量取 1550 */
    --lazy-min-h: 1550px;
  }
  .home-page .lazy-shell--team {
    --lazy-min-h: 880px;
  }
}

@media (max-width: 480px) {
  .home-page .lazy-shell--team {
    /* 窄屏行内换行：160 + 头部约 145 + 6×150 ≈ 1205 */
    --lazy-min-h: 1150px;
  }
}
</style>
