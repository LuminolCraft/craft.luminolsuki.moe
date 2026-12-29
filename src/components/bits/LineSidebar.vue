<script setup lang="ts">
/**
 * LineSidebar（行为层移植）—— 光标邻近高亮。
 *
 * 来源：https://vue-bits.dev/components/line-sidebar
 * 原作者 David Haz · MIT + Commons Clause 许可
 *
 * 改写要点：
 * 1. 上游自己渲染 items 列表（含 index / marker / active 等展示层）；本站抽屉的条目是分组混排的
 *    router-link / 身份卡 / 退出按钮，因此改写为 slot 容器：slot 内任意元素带 `data-nav-item`
 *    即参与邻近高亮，组件本身不渲染列表。
 * 2. 去 Tailwind：上游原子类全部去掉，只保留行为层 + 一个透传样式变量 `--fx`（0..1，由使用方
 *    CSS 消费成位移/混色）。保留 `className` 与 class 透传。
 * 3. 上游用 `el.offsetTop` 求条目中心（依赖列表是同一 offsetParent）；抽屉是滚动容器 + flex，
 *    改用 `getBoundingClientRect()`，容器滚动后依然正确。
 * 4. 降级：`pointerType === 'touch'` 或 `(hover: none)`（触屏/粗指针）直接 return；`prefers-reduced-motion: reduce`
 *    时不写 `--fx`、不启 rAF（上游没有这两条降级）。
 * 5. 平滑：沿用上游的指数平滑（tau = smoothing / 1000，dt 上限 0.05s），数值写入 `--fx`。
 */
import { onMounted, onUnmounted, ref, type CSSProperties } from 'vue'

export type LineSidebarFalloff = 'linear' | 'smooth' | 'sharp'

const FALLOFF_CURVES: Record<LineSidebarFalloff, (p: number) => number> = {
  linear: (p) => p,
  smooth: (p) => p * p * (3 - 2 * p),
  sharp: (p) => p * p * p,
}

const props = withDefaults(
  defineProps<{
    /** 透传类名（上游同名 prop，Vue 里 class 也可直接写） */
    className?: string
    /** 光标邻近半径（px） */
    proximityRadius?: number
    /** 位移上限（px），写成 CSS 变量 `--lsb-max-shift` 供使用方消费 */
    maxShift?: number
    /** 距离衰减曲线 */
    falloff?: LineSidebarFalloff
    /** 指数平滑时间常数（ms） */
    smoothing?: number
    /** 关掉邻近高亮（例如抽屉关闭态） */
    disabled?: boolean
  }>(),
  {
    className: '',
    proximityRadius: 88,
    maxShift: 4,
    falloff: 'smooth',
    smoothing: 90,
    disabled: false,
  },
)

interface ItemState {
  target: number
  cur: number
}

const rootRef = ref<HTMLDivElement | null>(null)

let rootEl: HTMLDivElement | null = null
let tracked: HTMLElement[] = []
let rafId: number | null = null
let lastFrameTime = 0

const states = new WeakMap<HTMLElement, ItemState>()

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function isCoarsePointer(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none)').matches
  )
}

function stateOf(el: HTMLElement): ItemState {
  let state = states.get(el)
  if (!state) {
    state = { target: 0, cur: 0 }
    states.set(el, state)
  }
  return state
}

function collectItems(): HTMLElement[] {
  if (!rootEl) return []
  return Array.from(rootEl.querySelectorAll<HTMLElement>('[data-nav-item]'))
}

function runFrame(now: number): void {
  const dt = Math.min((now - lastFrameTime) / 1000, 0.05)
  lastFrameTime = now
  const tau = Math.max(props.smoothing, 1) / 1000
  const k = 1 - Math.exp(-dt / tau)
  let moving = false
  for (const el of tracked) {
    const state = stateOf(el)
    const next = state.cur + (state.target - state.cur) * k
    const settled = Math.abs(state.target - next) < 0.0015
    state.cur = settled ? state.target : next
    el.style.setProperty('--fx', state.cur.toFixed(4))
    if (!settled) moving = true
  }
  rafId = moving ? requestAnimationFrame(runFrame) : null
}

function startLoop(): void {
  if (rafId !== null || typeof requestAnimationFrame !== 'function') return
  lastFrameTime = performance.now()
  rafId = requestAnimationFrame(runFrame)
}

function handlePointerMove(event: PointerEvent): void {
  if (props.disabled || event.pointerType === 'touch') return
  if (prefersReducedMotion() || isCoarsePointer()) return
  const items = collectItems()
  if (!items.length) return
  tracked = items
  const ease = FALLOFF_CURVES[props.falloff]
  const radius = Math.max(props.proximityRadius, 1)
  for (const el of items) {
    const rect = el.getBoundingClientRect()
    const center = rect.top + rect.height / 2
    const distance = Math.abs(event.clientY - center)
    stateOf(el).target = ease(Math.max(0, 1 - distance / radius))
  }
  startLoop()
}

function handlePointerLeave(): void {
  if (props.disabled || prefersReducedMotion() || !tracked.length) return
  for (const el of tracked) stateOf(el).target = 0
  startLoop()
}

const rootStyle: CSSProperties = {
  '--lsb-max-shift': `${props.maxShift}px`,
  '--lsb-smoothing': `${props.smoothing}ms`,
} as CSSProperties

onMounted(() => {
  rootEl = rootRef.value
  if (!rootEl) return
  rootEl.addEventListener('pointermove', handlePointerMove)
  rootEl.addEventListener('pointerleave', handlePointerLeave)
})

onUnmounted(() => {
  if (rootEl) {
    rootEl.removeEventListener('pointermove', handlePointerMove)
    rootEl.removeEventListener('pointerleave', handlePointerLeave)
    rootEl = null
  }
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  tracked = []
})
</script>

<template>
  <div ref="rootRef" class="lsl-root" :class="className" :style="rootStyle">
    <slot />
  </div>
</template>
