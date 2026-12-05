<!--
  AsyncSection —— 异步区块壳（首页折叠线以下 / 页脚共用）

  职责：区块壳首帧即渲染（min-height 由 --lazy-min-h 提供，页面侧按各区块终高估算），
  动态 import 在「距视口 1600px」或「load 后按 DOM 顺序串行补载」时触发，
  补入只做 opacity 180ms 淡入。

  规则（Phase 1/2 定稿，2026-12-03 修正）：
  - 晚到容器初始 aria-busy="true"，就绪移除；不移动焦点、不 autofocus。
  - 模块一到就挂，**不再因为用户正在滚动而推迟**：之前「活跃期推迟到 idle（上限 2s）」
    会让连续滚动的用户一路撞见空壳，观感比一次 5ms 的挂载开销糟得多。
  - load 之后按 DOM 顺序排队补载剩余区块（串行、空闲期），所以快拖滚动条也不会撞空壳。
  - 等待期给骨架屏（loading 才扫光，waiting 静止），不再吐「加载失败·点击重试」按钮：
    按钮在「发布后 chunk hash 失效」这个最常见原因面前完全无效——旧页面指向的 chunk
    已被新构建删掉，重试多少次都是 404，只有整页刷新才能救。
  - 失败自动退避重试 3 次（600ms / 1600ms），仍失败则整页刷新一次（60s 内只刷一次防死循环）。
  - prefers-reduced-motion：禁淡入与扫光，内容直呈。
  - 挂载后调用 onSectionMounted（useHomeReveal 增量注册 [data-reveal] 用），
    具体走「滚动揭示」还是「直接终态」由该 composable 按补入时刻的视口位置决定。
-->
<script setup lang="ts">
import {
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  type Component,
} from 'vue'
import {
  afterLoadOrTimeout,
  enqueueDeferred,
} from '@/utils/idle-activity'

const props = defineProps<{
  /** 动态 import 工厂：() => import('Xxx.vue') */
  loader: () => Promise<{ default: Component }>
  /** 触发时机：near = 距视口 1200px 预取；idle = load + idle 后补入（页脚用） */
  trigger?: 'near' | 'idle'
  /** 透传给区块组件的 props（如 SectionBreak 的 motif/text） */
  sectionProps?: Record<string, unknown>
  /** 内容挂载后的回调（useHomeReveal 增量注册入口） */
  onSectionMounted?: (el: HTMLElement | null) => void
}>()

type Phase = 'waiting' | 'loading' | 'ready' | 'failed'

/** 单次尝试上限：慢网或抖动靠它兜底，超时按失败处理 */
const ATTEMPT_TIMEOUT = 10000
/** 总尝试次数（含首次） */
const MAX_ATTEMPTS = 3
/** 第 1、2 次失败后的退避时长（ms） */
const BACKOFF = [600, 1600]
/** 整页刷新冷却：60s 内只刷一次，避免 chunk 真缺失时无限刷新 */
const RELOAD_COOLDOWN = 60000
const RELOAD_KEY = 'async-section:reloaded-at'

const phase = ref<Phase>('waiting')
const comp = shallowRef<Component | null>(null)
const shellRef = ref<HTMLElement | null>(null)
const bodyRef = ref<HTMLElement | null>(null)
const shown = ref(false)

let io: IntersectionObserver | null = null
let attemptTimer: ReturnType<typeof setTimeout> | null = null
let retryTimer: ReturnType<typeof setTimeout> | null = null
let attempts = 0
/** 当前有效尝试的编号：超时或已被新尝试取代的旧 promise 结果作废 */
let attemptId = 0

const busy = () => phase.value === 'waiting' || phase.value === 'loading'

function clearTimers(): void {
  if (attemptTimer) {
    clearTimeout(attemptTimer)
    attemptTimer = null
  }
  if (retryTimer) {
    clearTimeout(retryTimer)
    retryTimer = null
  }
}

/**
 * 全部尝试失败后整页刷新一次。
 * 覆盖「发布后 chunk hash 失效」：重试拿不到已被删除的旧文件，只能重新拉 index.html。
 * sessionStorage 记时间戳，冷却期内不再刷，防止服务端真挂时无限刷新。
 */
function reloadOnceForStaleChunk(): void {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0)
    if (Number.isFinite(last) && Date.now() - last < RELOAD_COOLDOWN) return
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    // 隐私模式下 sessionStorage 可能抛错：宁可放弃刷新也不要打断用户
    return
  }
  window.location.reload()
}

function startLoad(): void {
  if (phase.value === 'loading' || phase.value === 'ready') return
  phase.value = 'loading'
  attempts = 0
  runAttempt()
}

function runAttempt(): void {
  attempts += 1
  const id = ++attemptId

  attemptTimer = setTimeout(() => {
    if (id === attemptId) onAttemptFailed(id)
  }, ATTEMPT_TIMEOUT)

  props
    .loader()
    .then((m) => {
      // 超时后迟到的模块照样挂上去，不让用户白等
      if (phase.value === 'ready') return
      clearTimers()
      mount(m.default)
    })
    .catch(() => {
      if (phase.value === 'ready' || id !== attemptId) return
      onAttemptFailed(id)
    })
}

function onAttemptFailed(id: number): void {
  if (id !== attemptId || phase.value === 'ready') return
  clearTimers()
  if (attempts < MAX_ATTEMPTS) {
    retryTimer = setTimeout(runAttempt, BACKOFF[attempts - 1] ?? 1600)
    return
  }
  phase.value = 'failed'
  reloadOnceForStaleChunk()
}

/** 模块就绪即挂：不再等用户停手，只留一帧给淡入 */
function mount(c: Component): void {
  comp.value = c
  phase.value = 'ready'
  void nextTick(() => {
    // 补入前注册滚动揭示（视口判定以挂载时刻为准），随后再放淡入首帧
    props.onSectionMounted?.(bodyRef.value ?? shellRef.value)
    requestAnimationFrame(() => {
      shown.value = true
    })
  })
}

onMounted(() => {
  if (props.trigger === 'idle') {
    // 页脚这类末尾区块：最多等 3.5s 就自己加载，不与首屏抢
    afterLoadOrTimeout(() => startLoad(), 3500)
    return
  }
  // 距视口 ≈1600px（约两屏）预取：进入扩展视口才拉 chunk
  io = new IntersectionObserver(
    (entries) => {
      if (entries.some((en) => en.isIntersecting)) {
        io?.disconnect()
        io = null
        startLoad()
      }
    },
    { rootMargin: '1600px 0px' },
  )
  if (shellRef.value) io.observe(shellRef.value)

  // 兜底：load（或最迟 2.5s）之后按 DOM 顺序串行补载。用户在移动端猛甩、或直接拖
  // 滚动条到底时，中间的区块根本没进过扩展视口，光靠 IntersectionObserver 会留一串空壳。
  afterLoadOrTimeout(() => enqueueDeferred(startLoad))
})

onBeforeUnmount(() => {
  io?.disconnect()
  clearTimers()
})
</script>

<template>
  <div ref="shellRef" class="async-section" :aria-busy="busy() ? 'true' : undefined">
    <div
      v-if="phase === 'ready' && comp"
      ref="bodyRef"
      class="async-section__body"
      :class="{ 'is-in': shown }"
    >
      <component :is="comp" v-bind="sectionProps ?? {}" />
    </div>
    <div
      v-else
      class="async-section__skeleton"
      :class="{ 'is-live': phase === 'loading' }"
      aria-hidden="true"
    >
      <span class="async-section__bar async-section__bar--title"></span>
      <span class="async-section__bar"></span>
      <span class="async-section__bar"></span>
      <span class="async-section__bar async-section__bar--short"></span>
    </div>
  </div>
</template>

<style scoped>
.async-section {
  display: block;
  /* 区块壳首帧即渲染：min-height 由页面侧 --lazy-min-h 提供（各区块终高估算，略小值） */
  min-height: var(--lazy-min-h, 0);
  /* 占位不刷底色：透出 body 的 var(--background-color)，深浅主题都不会白闪黑闪 */
  background: transparent;
}

.async-section__body {
  /* 补入只做透明度，禁位移/缩放/模糊 */
  opacity: 0;
  transition: opacity 180ms ease-out;
}

.async-section__body.is-in {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .async-section__body {
    /* 减少动效：内容直呈，禁淡入 */
    transition: none;
    opacity: 1;
  }
}

/* 骨架屏：waiting / loading / failed 共用，只有 loading 才扫光 */
.async-section__skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 32px 24px;
}

.async-section__bar {
  display: block;
  height: 14px;
  border-radius: 7px;
  background: color-mix(in srgb, currentColor 7%, transparent);
}

.async-section__bar--title {
  width: 34%;
  height: 22px;
  border-radius: 11px;
  margin-bottom: 6px;
}

.async-section__bar--short {
  width: 58%;
}

.async-section__skeleton.is-live .async-section__bar {
  background: linear-gradient(
    90deg,
    color-mix(in srgb, currentColor 5%, transparent) 0%,
    color-mix(in srgb, currentColor 15%, transparent) 50%,
    color-mix(in srgb, currentColor 5%, transparent) 100%
  );
  background-size: 200% 100%;
  animation: async-section-sweep 1.4s ease-in-out infinite;
}

@keyframes async-section-sweep {
  from {
    background-position: 200% 0;
  }
  to {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .async-section__skeleton.is-live .async-section__bar {
    animation: none;
  }
}
</style>
