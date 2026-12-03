/**
 * useHomeAnimations —— 首页跨区块的共享动效
 *
 * 只放「用选择器扫整页、不属于某一个区块」的动画：
 * - `[data-reveal]`：区块进入
 * - `[data-compare-img]`：对比区图片轻微缩放进入
 *
 * 区块自己的动画（Hero 文案拆字、状态带计数、演示区滚动故事、截图带）留在各自组件里，
 * 因为那些动画与组件内部的 ref 强绑定，抽出来只会多一层传参。
 *
 * 增量注册（配合异步区块）：
 * - `start()`：首帧扫描，行为与原来一致（全部注册滚动揭示）。
 * - `registerLateSection(el)`：异步区块补入后调用，只注册该容器内的目标元素。
 *   补入时容器已在视口内/已被滚过 → 元素直接终态（不建动画，进入动效就是区块壳的
 *   180ms 淡入，一个区块只允许一种进入动效）；容器仍在视口外 → 照常交给
 *   ScrollTrigger 揭示。晚注册的元素用 WeakSet 去重，杜绝双重动画。
 */
import { onUnmounted, type Ref } from 'vue'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

function collectTargets(root: ParentNode): HTMLElement[] {
  const out: HTMLElement[] = []
  if (root instanceof Element && root.matches('[data-reveal],[data-compare-img]')) {
    out.push(root as HTMLElement)
  }
  out.push(...root.querySelectorAll<HTMLElement>('[data-reveal],[data-compare-img]'))
  return out
}

/**
 * 页面级的进入动效。
 *
 * @param scope 首页根元素；选择器与 ScrollTrigger 都限定在它内部
 */
export function useHomeReveal(scope: Ref<HTMLElement | null>) {
  let ctx: gsap.Context | null = null
  let mm: gsap.MatchMedia | null = null
  /** 已注册过的元素（无论走揭示还是直接终态），防止双重注册 */
  const seen = new WeakSet<Element>()
  /** start() 之前到达的晚区块，等上下文建好后补扫 */
  const queued: HTMLElement[] = []
  let refreshTimer: ReturnType<typeof setTimeout> | null = null

  /** 补入会改变文档高度，防抖刷新一次，让已建的 ScrollTrigger 起止点跟上布局 */
  function scheduleRefresh(): void {
    if (refreshTimer) clearTimeout(refreshTimer)
    refreshTimer = setTimeout(() => {
      refreshTimer = null
      ScrollTrigger.refresh()
    }, 180)
  }

  function register(container: ParentNode, straightIn: boolean): void {
    if (!mm) return
    const fresh = collectTargets(container).filter((el) => !seen.has(el))
    if (!fresh.length) return
    fresh.forEach((el) => seen.add(el))

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // 视口内/已滚过的晚区块：直接终态，不建揭示（区块壳淡入就是唯一进入动效）
      if (straightIn) return
      fresh.forEach((el) => {
        if (el.hasAttribute('data-reveal')) {
          gsap.from(el, {
            y: 24,
            autoAlpha: 0,
            duration: 0.6,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 80%', once: true },
          })
        } else {
          gsap.fromTo(
            el,
            { scale: 1.02 },
            {
              scale: 1,
              duration: 0.8,
              ease: 'power2.out',
              scrollTrigger: { trigger: el, start: 'top 85%', once: true },
            },
          )
        }
      })
    })

    mm.add('(prefers-reduced-motion: reduce)', () => {
      // 减少动效：清掉进入动画留下的内联样式，内容直接可见
      gsap.set(fresh, { clearProps: 'all' })
    })
  }

  const start = (): void => {
    const root = scope.value
    if (!root) return

    ctx = gsap.context(() => {
      mm = gsap.matchMedia()
      // 异步区块在 start() 之前就补入的极端情况：先按「晚到」语义补扫
      // （必须先于整页扫描，否则它们会被当成首帧内容注册滚动揭示，与壳淡入双重动画）
      while (queued.length) {
        const el = queued.shift()!
        register(el, el.getBoundingClientRect().top < window.innerHeight)
      }
      // 首帧扫描：当时已存在的元素按原行为注册（即便首帧没有也保留，兼容同步区块）
      register(root, false)
    }, root)

    scheduleRefresh()
  }

  /**
   * 异步区块内容挂载后调用（在组件 onMounted / nextTick 之后）。
   * @param container 区块根元素（或任意包含 [data-reveal] 的容器）
   */
  const registerLateSection = (container: HTMLElement | null): void => {
    if (!container) return
    if (!ctx || !mm) {
      queued.push(container)
      return
    }
    // 补入时已在视口内或已被滚过 → 直接终态；否则照常滚动揭示
    const straightIn = container.getBoundingClientRect().top < window.innerHeight
    register(container, straightIn)
    scheduleRefresh()
  }

  onUnmounted(() => {
    if (refreshTimer) clearTimeout(refreshTimer)
    mm?.revert()
    ctx?.revert()
    ctx = null
    mm = null
  })

  return { start, registerLateSection }
}
