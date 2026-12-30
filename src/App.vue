<template>
  <!-- 全站点点击火花：固定画布 + window 级监听，display:contents 不参与布局；
       颜色走 --primary-color，深浅主题下自动解析成对应紫 -->
  <ClickSpark
    fixed
    spark-color="var(--primary-color)"
    :spark-size="10"
    :spark-radius="16"
    :spark-count="8"
    :duration="420"
  />
  <!-- 认证页（meta.hideChrome）隐藏全局导航/页脚，保证分屏布局全屏沉浸 -->
  <Navbar v-if="!route.meta.hideChrome" />
  <!-- .route-host：换页缓冲（≤150ms opacity 0.6→1）与焦点兜底的挂载容器 -->
  <div class="route-host">
    <router-view />
  </div>
  <CookieConsentBanner v-if="!route.meta.hideChrome" />
  <!-- 页脚：load+idle 后异步补入；壳在文档流末尾定高占位，防 CLS -->
  <AsyncSection
    v-if="!route.meta.hideChrome"
    class="footer-shell"
    trigger="idle"
    :loader="loadFooter"
  />
  <!-- 生日祝福（1A）：me 就绪后判定「今天生日」，命中即弹一次（认证页不弹）；
       load+idle 且 500ms 无输入/滚动后才挂载 -->
  <component :is="birthdayComp" v-if="birthdayComp" />
  <!-- AI 悬浮助手：全站可用，认证页（分屏沉浸）不显示；同上延后挂载 -->
  <component :is="aiChatComp" v-if="aiChatComp && !route.meta.hideChrome && !route.meta.hideAiAssistant" />
  <!-- 全站消息提示宿主（SwipeToast）：认证页也要能提示，故不随 hideChrome 隐藏 -->
  <ToastHost />
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef, watch, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useHead } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import Navbar from './components/Navbar.vue'
import CookieConsentBanner from './components/CookieConsentBanner.vue'
import AsyncSection from './components/common/AsyncSection.vue'
import ClickSpark from './components/bits/ClickSpark.vue'
import ToastHost from './components/common/ToastHost.vue'
import { useAuthStore, AUTH_SYNC_KEY } from './stores/auth'
import { useResumeOnReturn } from './composables/useResumeOnReturn'
import { installNavigationUx } from './router/navigation-ux'
import { afterWindowLoad, installActivityTracking, msSinceActivity, scheduleIdle } from './utils/idle-activity'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { t } = useI18n()

// 回到网站时用 toast 提示「继续上次」（仅已登录 + 离开超过 30 分钟）
useResumeOnReturn()

// ---------- 延后挂载：生日祝福 / AI 悬浮助手 ----------
// 规范：load+idle 且 500ms 无连续输入/滚动后挂载；8s 上限强制补，
// 避免用户持续操作时永不出现。
const birthdayComp = shallowRef<Component | null>(null)
const aiChatComp = shallowRef<Component | null>(null)
const allowAiChat = computed(() => !route.meta.hideChrome && !route.meta.hideAiAssistant)

// 工单页使用系统指针：只切门禁属性，其他页面仍使用全局自绘光标。
watch(
  () => Boolean(route.meta.nativeCursor),
  (native) => {
    if (native) document.documentElement.dataset.nativeCursor = 'on'
    else delete document.documentElement.dataset.nativeCursor
  },
  { immediate: true },
)

function mountWhenQuiet(
  loader: () => Promise<{ default: Component }>,
  sink: typeof birthdayComp,
): void {
  afterWindowLoad(() => {
    const deadline = Date.now() + 8000
    const attempt = () => {
      if (msSinceActivity() >= 500 || Date.now() >= deadline) {
        void loader().then((m) => {
          sink.value = m.default
        })
        return
      }
      scheduleIdle(attempt, 200)
    }
    scheduleIdle(attempt, 200)
  })
}

const loadFooter = () => import('./components/Footer.vue')

onMounted(() => {
  installActivityTracking()
  mountWhenQuiet(() => import('./components/birthday/BirthdayGreeting.vue'), birthdayComp)
  if (allowAiChat.value) mountWhenQuiet(() => import('./components/ai/AiChatPopover.vue'), aiChatComp)
})

watch(allowAiChat, (allowed) => {
  if (allowed && !aiChatComp.value) {
    mountWhenQuiet(() => import('./components/ai/AiChatPopover.vue'), aiChatComp)
  }
})

// document.title 优先级与 navigation-ux 的换页同步一致：meta.og.title → meta.title → 兜底
const title = computed(() => {
  const og = route.meta.og as { title?: string } | undefined
  return og?.title || (route.meta.title as string | undefined) || 'LuminolCraft'
})
const description = computed(() => (route.meta.description as string) || t('hero.subtitle'))

useHead({
  title,
  meta: [
    { name: 'description', content: description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
  ],
})

// ---------- 跨标签页登录态同步 ----------
// 其他标签页登录/登出时写入 AUTH_SYNC_KEY（storage 事件只在非写入方触发），
// 本页收到后强制重新校验服务端会话，并按当前路由类型校正：
// 仅未登录页（登录/注册等）已登录 → 回首页；受保护页已登出 → 去登录页。
onMounted(() => {
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key !== AUTH_SYNC_KEY || !e.newValue) return
    void auth.resyncSession().then(() => {
      const cur = router.currentRoute.value
      if (cur.meta.anonOnly && auth.isAuthenticated) {
        void router.replace('/')
      } else if (cur.meta.requiresAuth && !auth.isAuthenticated) {
        void router.replace({ path: '/login', query: { redirect: cur.fullPath } })
      }
    })
  })
})

// ---------- 接管首屏静态壳（index.html 的 #shell） ----------
// #shell 是 HTML 直出的首屏骨架（Navbar/ Hero 文案 / Status 摘要），让 FCP 不再等 JS。
// Vue 首帧提交后（双 rAF 保证已上屏）移除 #shell：
// - #shell 绝对定位、不参与文档流；#app 由 `#shell ~ #app` 选择器控制可见性（保留布局），
//   壳一移除 #app 自动可见 —— 两者互换不产生任何布局偏移（零 CLS）；
// - 不加过渡动画，避免"壳淡出/页面淡入"的二次闪烁。
onMounted(() => {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.getElementById('shell')?.remove()
    })
  })
})

// ---------- 路由无感跳转 UX ----------
// hover/focus 预取懒加载 chunk、>1500ms 点击处内联提示、换页后焦点与标题同步。
let disposeNavUx: (() => void) | undefined
onMounted(() => {
  disposeNavUx = installNavigationUx(router)
})
onUnmounted(() => {
  delete document.documentElement.dataset.nativeCursor
  disposeNavUx?.()
})
</script>
<style>
@import './styles/fonts.css';
@import './styles/theme-colors.css';
@import './styles/grid-backdrop.css';
@import './styles/typography.css';
@import './styles/vercel-design-system.css'; /* Vercel Design System */
@import './styles/responsive.css';
@import './styles/gsap-splittext.css';

/* 页脚壳定高占位（→ AsyncSection 的 min-height）：
   像素横幅 clamp(88px, 12.5vw, 186px) + 链接三行 + colophon + 法务行 ≈ 550，取略小值 */
.footer-shell {
  --lazy-min-h: 530px;
}
@media (max-width: 768px) {
  .footer-shell {
    --lazy-min-h: 560px;
  }
}
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
}

body {
  font-family: var(--vercel-font-family, var(--font-primary));
  font-size: var(--vercel-font-size-base, var(--font-size-base));
  line-height: var(--vercel-leading-relaxed, var(--body-line-height));
  color: var(--text-color);
  background-color: var(--background-color);
}

a {
  text-decoration: none;
  color: var(--link-color);
  transition: all var(--vercel-duration-fast) var(--vercel-ease-out);
}

a:hover {
  color: var(--link-hover-color);
  text-decoration: none;
}
ul li {
  list-style-type: none;
}
/* 全局部分样式 - 保留原有背景 */
section {
  padding: var(--spacing-16) 0;
}

/* 全局标题样式 - Vercel Typography + 原有颜色 */
.section-title {
  font-size: var(--vercel-section-heading, var(--font-size-3xl));
  font-weight: var(--vercel-weight-semibold, var(--font-weight-bold));
  line-height: var(--vercel-leading-snug, var(--line-height-tight));
  margin-bottom: var(--spacing-4);
  color: var(--text-color);
  text-align: center;
  letter-spacing: var(--vercel-tracking-tighter);
}

.section-subtitle {
  font-size: var(--vercel-body-large, var(--font-size-lg));
  font-weight: var(--vercel-weight-normal);
  line-height: var(--vercel-leading-loose, var(--line-height-relaxed));
  margin-bottom: var(--spacing-8);
  color: var(--text-secondary);
  text-align: center;
  max-width: 600px;
  margin-left: auto;
  margin-right: auto;
}

/* Container System - 保留原有间距 */
.container {
  max-width: var(--vercel-container-max-width);
  width: 100%;
  margin: 0 auto;
  padding: 0 var(--spacing-4);
}
</style>
