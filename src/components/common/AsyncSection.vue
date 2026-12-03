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
  - 慢网 10s 才给「加载失败·点击重试」；即使已经显示重试，模块后到也直接挂上去，不丢。
  - prefers-reduced-motion：禁淡入，内容直呈。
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
  /** 重试按钮文案 */
  errorLabel?: string
}>()

type Phase = 'waiting' | 'loading' | 'ready' | 'error'

const phase = ref<Phase>('waiting')
const comp = shallowRef<Component | null>(null)
const shellRef = ref<HTMLElement | null>(null)
const bodyRef = ref<HTMLElement | null>(null)
const shown = ref(false)

let io: IntersectionObserver | null = null
let timeoutTimer: ReturnType<typeof setTimeout> | null = null

const busy = () => phase.value === 'waiting' || phase.value === 'loading'

function clearTimer(): void {
  if (timeoutTimer) {
    clearTimeout(timeoutTimer)
    timeoutTimer = null
  }
}

function startLoad(): void {
  if (phase.value === 'loading' || phase.value === 'ready') return
  phase.value = 'loading'
  // 慢网兜底：10s 还没到才给重试入口（真失败时 loader 会先 reject）
  timeoutTimer = setTimeout(() => {
    if (phase.value === 'loading') phase.value = 'error'
  }, 10000)

  props
    .loader()
    .then((m) => {
      // 超时后迟到的模块照样挂上去，不让用户白等或白点重试
      clearTimer()
      if (phase.value === 'ready') return
      mount(m.default)
    })
    .catch(() => {
      if (phase.value === 'ready') return
      clearTimer()
      phase.value = 'error'
    })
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

function retry(): void {
  shown.value = false
  comp.value = null
  phase.value = 'waiting'
  startLoad()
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
  clearTimer()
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
    <div v-else-if="phase === 'error'" class="async-section__error">
      <button type="button" class="async-section__retry" @click="retry">
        {{ errorLabel ?? '加载失败·点击重试' }}
      </button>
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

.async-section__error {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.async-section__retry {
  padding: 8px 18px;
  border: 1px solid var(--border-color, color-mix(in srgb, currentColor 18%, transparent));
  border-radius: 6px;
  background: var(--card-bg, transparent);
  color: var(--text-color, currentColor);
  font-size: 13px;
  line-height: 1.6;
  cursor: pointer;
}

.async-section__retry:hover {
  border-color: var(--primary-color, currentColor);
}
</style>
