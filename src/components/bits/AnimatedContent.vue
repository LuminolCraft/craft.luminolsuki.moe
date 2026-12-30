<!--
  AnimatedContent — 带位移、缩放、模糊、透视和柔和擦除的内容入场

  移植自 Vue Bits「Animated Content」（https://vue-bits.dev/animations/animated-content）
  注册表源码：https://vue-bits.dev/r/AnimatedContent.json
  原作者 David Haz · MIT + Commons Clause 许可

  改写要点：
  - 保留上游的 GSAP 时间线、ScrollTrigger 和清理逻辑；不在本文件重复注册 GSAP 插件
  - 支持 mount 触发：工单浮层不依赖滚动，挂载即播放入场
  - 无 Tailwind；调用方通过 className/style 传入样式
  - prefers-reduced-motion 下直接显示最终状态
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch, type StyleValue } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

export type AnimatedContentWipe = 'none' | 'up' | 'down' | 'left' | 'right' | 'center'
export type AnimatedContentStaggerFrom = 'start' | 'end' | 'center' | 'edges' | 'random'

interface AnimatedContentProps {
  container?: Element | string | null
  distance?: number
  direction?: 'vertical' | 'horizontal'
  reverse?: boolean
  duration?: number
  ease?: string
  initialOpacity?: number
  animateOpacity?: boolean
  scale?: number
  blur?: number
  rotate?: number
  tilt?: number
  wipe?: AnimatedContentWipe
  threshold?: number
  delay?: number
  stagger?: number
  staggerFrom?: AnimatedContentStaggerFrom
  trigger?: 'scroll' | 'mount'
  once?: boolean
  scrub?: boolean | number
  disappearAfter?: number
  disappearDuration?: number
  disappearEase?: string
  className?: string
  style?: StyleValue
}

const WIPES: Record<string, string> = {
  up: 'linear-gradient(to top, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))',
  down: 'linear-gradient(to bottom, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))',
  left: 'linear-gradient(to left, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))',
  right: 'linear-gradient(to right, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))',
  center:
    'radial-gradient(farthest-corner at 50% 50%, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))',
}

const props = withDefaults(defineProps<AnimatedContentProps>(), {
  container: null,
  distance: 100,
  direction: 'vertical',
  reverse: false,
  duration: 0.8,
  ease: 'power3.out',
  initialOpacity: 0,
  animateOpacity: true,
  scale: 1,
  blur: 0,
  rotate: 0,
  tilt: 0,
  wipe: 'none',
  threshold: 0.1,
  delay: 0,
  stagger: 0,
  staggerFrom: 'start',
  trigger: 'scroll',
  once: true,
  scrub: false,
  disappearAfter: 0,
  disappearDuration: 0.5,
  disappearEase: 'power3.in',
  className: '',
  style: undefined,
})

const emit = defineEmits<{
  start: []
  complete: []
  disappearanceComplete: []
}>()

const rootRef = useTemplateRef<HTMLDivElement>('rootRef')
let teardown: (() => void) | null = null

function build() {
  const el = rootRef.value
  if (!el) return null

  el.style.visibility = 'hidden'

  let scroller: Element | string | null =
    props.container || document.getElementById('snap-main-container') || null
  if (typeof scroller === 'string') scroller = document.querySelector(scroller)

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

  const ctx = gsap.context(() => {
    const targets: Element[] = props.stagger > 0 && el.children.length ? Array.from(el.children) : [el]
    const horizontal = props.direction === 'horizontal'
    const axis = horizontal ? 'x' : 'y'
    const sign = props.reverse ? -1 : 1
    const mask = WIPES[props.wipe]

    gsap.set(el, { visibility: 'visible' })

    if (reduce) {
      emit('complete')
      return
    }

    const from: gsap.TweenVars = {
      [axis]: props.distance * sign,
      scale: props.scale,
      opacity: props.animateOpacity ? props.initialOpacity : 1,
    }
    const to: gsap.TweenVars = {
      [axis]: 0,
      scale: 1,
      opacity: 1,
      duration: props.duration,
      ease: props.ease,
    }

    if (props.blur > 0) {
      from.filter = `blur(${props.blur}px)`
      to.filter = 'blur(0px)'
    }
    if (props.rotate) {
      from.rotation = props.rotate * sign
      to.rotation = 0
    }
    if (props.tilt) {
      const tiltAxis = horizontal ? 'rotationY' : 'rotationX'
      from[tiltAxis] = horizontal ? -props.tilt * sign : props.tilt * sign
      to[tiltAxis] = 0
      from.transformPerspective = 900
      to.transformPerspective = 900
    }
    if (mask) {
      gsap.set(targets, { maskImage: mask, webkitMaskImage: mask })
      from['--ac-wipe'] = 0
      to['--ac-wipe'] = 1
    }
    if (props.stagger > 0) to.stagger = { each: props.stagger, from: props.staggerFrom }

    const settle = () => {
      if (props.scrub) return
      gsap.set(targets, {
        clearProps: mask ? 'filter,transform,maskImage,webkitMaskImage' : 'filter,transform',
      })
    }

    const disappear = () => {
      if (props.disappearAfter <= 0) return
      const out: gsap.TweenVars = {
        [axis]: -props.distance * sign,
        scale: 0.8,
        opacity: props.animateOpacity ? props.initialOpacity : 0,
        delay: props.disappearAfter,
        duration: props.disappearDuration,
        ease: props.disappearEase,
        onComplete: () => emit('disappearanceComplete'),
      }
      if (props.blur > 0) out.filter = `blur(${props.blur}px)`
      if (props.stagger > 0) out.stagger = { each: props.stagger, from: props.staggerFrom }
      gsap.to(targets, out)
    }

    const tl = gsap.timeline({
      paused: true,
      onStart: () => emit('start'),
      onComplete: () => {
        emit('complete')
        settle()
        if (props.once && !props.scrub) disappear()
      },
    })
    tl.fromTo(targets, from, to, props.scrub ? 0 : Math.max(props.delay, 0))

    if (props.trigger === 'mount') {
      tl.play()
      return
    }

    const start = `top ${(1 - props.threshold) * 100}%`
    if (props.scrub) {
      ScrollTrigger.create({
        trigger: el,
        scroller: scroller || undefined,
        start,
        end: `top ${Math.max((1 - props.threshold) * 100 - 45, 5)}%`,
        scrub: props.scrub === true ? true : Math.max(Number(props.scrub) || 0, 0.01),
        animation: tl,
      })
      return
    }

    ScrollTrigger.create({
      trigger: el,
      scroller: scroller || undefined,
      start,
      once: props.once,
      onEnter: () => tl.play(),
      onLeaveBack: props.once
        ? undefined
        : () => {
            if (mask) gsap.set(targets, { maskImage: mask, webkitMaskImage: mask })
            tl.reverse()
          },
    })
  }, el)

  return () => ctx.revert()
}

function rebuild(): void {
  teardown?.()
  teardown = build()
}

onMounted(rebuild)

watch(
  () => [
    props.container,
    props.distance,
    props.direction,
    props.reverse,
    props.duration,
    props.ease,
    props.initialOpacity,
    props.animateOpacity,
    props.scale,
    props.blur,
    props.rotate,
    props.tilt,
    props.wipe,
    props.threshold,
    props.delay,
    props.stagger,
    props.staggerFrom,
    props.trigger,
    props.once,
    props.scrub,
    props.disappearAfter,
    props.disappearDuration,
    props.disappearEase,
  ],
  rebuild,
  { flush: 'post' },
)

onBeforeUnmount(() => {
  teardown?.()
  teardown = null
})
</script>

<template>
  <div ref="rootRef" :class="props.className" :style="props.style">
    <slot />
  </div>
</template>
