<!--
  HomeShell —— 首屏静态壳（构建期 SSR 预渲染，注入 dist/index.html 的 #shell）

  为什么存在：首屏内容此前 100% 依赖 JS，FCP 等于「bootstrap 下载完」。
  壳让 HTML 自带 Navbar 骨架 / Hero 文案 / Status 摘要，首帧即上屏；
  Vue 挂载完成后 App.vue 移除 #shell（见其 onMounted 的双 rAF），#app 由
  `#shell ~ #app` 选择器自动恢复可见，全程无布局偏移。

  约束（构建期渲染，零浏览器依赖）：
  - 只 import 文案常量（home-content.ts），不 import store / router / gsap / WebGL；
  - 深浅主题各渲染一份文案，用 data-theme 选择器切换（SSR 时无法读 cookie）；
  - 样式在 src/shell/shell-css.ts（构建期注入 <style>），本组件不写 <style>。
-->
<script setup lang="ts">
import { HERO_COPY, QQ_GROUP } from '@/config/home-content'

/** 与 src/components/Navbar.vue 的访客态链接一致（i18n zh 文案） */
const NAV_LINKS = [
  { href: '/', label: '首页' },
  { href: '/SimpleRules', label: '规则' },
  { href: '/Support', label: '支持' },
  { href: '/news', label: '新闻' },
  { href: '/Luminol', label: '助手' },
] as const
</script>

<template>
  <div id="shell">
    <nav class="sh-nav" aria-label="站点导航（静态）">
      <span class="sh-burger" aria-hidden="true"><span></span><span></span><span></span></span>
      <a class="sh-brand" href="/">
        <span class="sh-logo" aria-hidden="true"></span><b><i>Luminol</i>Craft</b>
      </a>
      <div class="sh-links">
        <a v-for="link in NAV_LINKS" :key="link.href" :href="link.href">{{ link.label }}</a>
      </div>
      <a class="sh-login" href="/login">登录</a>
    </nav>

    <main class="sh-hero">
      <div class="sh-hero__inner">
        <div class="sh-copy-wrap">
          <div class="sh-copy sh-copy--dark">
            <p class="sh-kicker"><i></i>公益服务器 · 无需正版账号</p>
            <h1 class="sh-title">
              <span>{{ HERO_COPY.dark.line1 }}</span>
              <span>{{ HERO_COPY.dark.line2 }}</span>
            </h1>
            <p class="sh-lead">{{ HERO_COPY.dark.lead }}</p>
            <div class="sh-acts">
              <a class="sh-cta" :href="QQ_GROUP" target="_blank" rel="noopener">加入交流群</a>
              <a class="sh-cta sh-cta--ghost" href="/news">看看他们在建什么</a>
            </div>
          </div>
          <div class="sh-copy sh-copy--light">
            <p class="sh-kicker"><i></i>公益服务器 · 无需正版账号</p>
            <h1 class="sh-title">
              <span>{{ HERO_COPY.light.line1 }}</span>
              <span>{{ HERO_COPY.light.line2 }}</span>
              <span>{{ HERO_COPY.light.line3 }}</span>
            </h1>
            <p class="sh-lead">{{ HERO_COPY.light.lead }}</p>
            <div class="sh-acts">
              <a class="sh-cta" :href="QQ_GROUP" target="_blank" rel="noopener">加入交流群</a>
              <a class="sh-cta sh-cta--ghost" href="/news">看看他们在建什么</a>
            </div>
          </div>
        </div>
      </div>
    </main>

    <section class="sh-status" aria-label="服务器状态（静态摘要）">
      <div class="sh-status__grid">
        <div class="sh-cell">
          <div class="sh-num"><span>—/—</span></div>
          <div class="sh-label">在线玩家</div>
        </div>
        <div class="sh-cell">
          <div class="sh-num">26.3</div>
          <div class="sh-label">纯净生存服务器版本</div>
        </div>
        <div class="sh-cell">
          <div class="sh-num">1.21.7/8</div>
          <div class="sh-label">综合生存服务器版本</div>
        </div>
        <div class="sh-cell">
          <div class="sh-num"><span class="sh-dot"></span>检测中</div>
          <div class="sh-label">运行状态</div>
        </div>
      </div>
    </section>
  </div>
</template>
