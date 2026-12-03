<!--
  AsyncSection —— 异步区块壳（首页折叠线以下 / 页脚共用）

  职责：区块壳首帧即渲染（min-height 由 --lazy-min-h 提供，页面侧按各区块终高估算），
  动态 import 在「距视口 1200px」或「load + idle」时触发，补入只做 opacity 180ms 淡入。

  规则（Phase 1/2 定稿）：
  - 晚到容器初始 aria-busy="true"，就绪移除；不移动焦点、不 autofocus。
  - 用户正在滚动/输入/悬停目标区块时推迟到 idle 挂载，上限 2s 强制补。
  - 慢网晚到上限 6s：超时给「加载失败·点击重试」，按钮重试动态 import。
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
  afterWindowLoad,
  installActivityTracking,
  msSinceActivity,
  scheduleIdle,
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
/** 模块已就绪、等待挂载的时间戳（推迟挂载的 2s 上限从这里起算） */
let readyAt = 0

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
  // 慢网晚到上限 6s：超时给「加载失败·点击重试」出口
  timeoutTimer = setTimeout(() => {
    if (phase.value === 'loading') phase.value = 'error'
  }, 6000)

  props
    .loader()
    .then((m) => {
      // 超时后迟到的模块丢弃，让用户通过重试出口接管（重试走 HTTP 缓存，通常秒回）
      if (phase.value !== 'loading') return
      clearTimer()
      scheduleMount(m.default)
    })
    .catch(() => {
      if (phase.value !== 'loading') return
      clearTimer()
      phase.value = 'error'
    })
}

/** 模块就绪后的挂载调度：活跃期推迟到 idle，2s 强制补 */
function scheduleMount(c: Component): void {
  readyAt = Date.now()
  const attempt = () => {
    if (phase.value !== 'loading') return
    const hovering = shellRef.value?.matches(':hover') === true
    const active = hovering || msSinceActivity() < 250
    if (active && Date.now() - readyAt < 2000) {
      scheduleIdle(attempt)
      return
    }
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
  scheduleIdle(attempt)
}

function retry(): void {
  shown.value = false
  comp.value = null
  phase.value = 'waiting'
  startLoad()
}

onMounted(() => {
  installActivityTracking()
  if (props.trigger === 'idle') {
    afterWindowLoad(() => scheduleIdle(startLoad, 400))
    return
  }
  // 距视口 ≈1200px（1.5 屏）预取：进入扩展视口才拉 chunk，不全部并行秒拉
  io = new IntersectionObserver(
    (entries) => {
      if (entries.some((en) => en.isIntersecting)) {
        io?.disconnect()
        io = null
        startLoad()
      }
    },
    { rootMargin: '1200px 0px' },
  )
  if (shellRef.value) io.observe(shellRef.value)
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
