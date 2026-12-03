// src/router/navigation-ux.ts
//
// 路由无感跳转的 UX 层（与 src/router/index.ts 的守卫解耦，由 App.vue 挂载/卸载）：
//
// 1. 懒加载 chunk 预取：导航 hover（mouseenter 捕获）/ focus（focusin）时提前
//    调用目标路由的懒加载组件 loader，点击即命中模块缓存；
// 2. 超时内联提示：守卫/chunk 迟迟未就绪（点击后 >1500ms 仍未换页）时，
//    在点击处出一行内联文字（非遮罩/进度条，不加 aria-live），换页即消；
//    只对用户真实点击触发——同路径点击与守卫重定向产生的内部导航不触发；
// 3. 换页收尾：焦点移入新页 main（tabindex="-1"，无 main 时退回路由容器）
//    并同步 document.title（meta.og.title → meta.title → 兜底）；
// 4. 换页缓冲：≤150ms opacity 0.6→1 淡入（无位移/缩放/模糊），
//    reduced-motion 直接呈现。切换瞬间背景恒定（页面底色不变），无白闪黑闪。
//
// 前提是 vue-router 默认行为「维持旧页至就绪再原子换页」：就绪前什么都不出。
import { nextTick } from 'vue'
import type { Router, RouteRecordNormalized } from 'vue-router'

/** 站内链接解析结果的结构子集（router.resolve 的返回值天然满足） */
interface ResolvedLink {
  path: string
  fullPath: string
  matched: RouteRecordNormalized[]
}

/** 点击后多久仍未换页才出内联提示 */
const SLOW_NAV_MS = 1500
/** 换页缓冲时长（规范上限 150ms，仅 opacity 0.6→1） */
const SWAP_FADE_MS = 150
const HINT_TEXT = '正在跳转…'
const STYLE_ID = 'route-ux-style'

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** 与 vue-router 判定懒加载组件同口径：纯函数（非函数式组件/带选项对象）才是 loader */
function isLazyLoader(comp: unknown): comp is () => unknown {
  return (
    typeof comp === 'function' &&
    !('displayName' in comp) &&
    !('props' in comp) &&
    !('__vccOpts' in comp)
  )
}

export function installNavigationUx(router: Router): () => void {
  let disposed = false

  // ---------- 1. hover / focus 预取懒加载 chunk ----------
  // 动态 import 本身有模块缓存：这里只负责提前触发，导航时直接命中。
  const prefetched = new WeakSet<object>()

  function prefetchMatched(matched: RouteRecordNormalized[]): void {
    for (const record of matched) {
      const comps = (record.components ?? {}) as Record<string, unknown>
      for (const name of Object.keys(comps)) {
        const comp = comps[name]
        if (!isLazyLoader(comp) || prefetched.has(comp)) continue
        prefetched.add(comp)
        try {
          const ret = comp()
          if (ret && typeof (ret as Promise<unknown>).catch === 'function') {
            void (ret as Promise<unknown>).catch(() => {
              /* 预取失败不打扰用户，真导航时再报 */
            })
          }
        } catch {
          /* 误判为 loader 的函数组件：忽略 */
        }
      }
    }
  }

  function resolveAnchor(e: Event): HTMLAnchorElement | null {
    const target = e.target
    if (!(target instanceof Element)) return null
    const anchor = target.closest('a[href]')
    return anchor instanceof HTMLAnchorElement ? anchor : null
  }

  /** 站内可导航链接 → 解析结果；外链/下载/新窗口返回 null */
  function resolveInAppLink(anchor: HTMLAnchorElement): ResolvedLink | null {
    const href = anchor.getAttribute('href')
    if (!href || anchor.hasAttribute('download')) return null
    const anchorTarget = anchor.getAttribute('target')
    if (anchorTarget && anchorTarget !== '_self') return null
    let url: URL
    try {
      url = new URL(href, window.location.href)
    } catch {
      return null
    }
    if (url.origin !== window.location.origin) return null
    const resolved = router.resolve(url.pathname + url.search + url.hash)
    return resolved.matched.length > 0 ? resolved : null
  }

  function onHoverPrefetch(e: Event): void {
    if (disposed) return
    const anchor = resolveAnchor(e)
    if (!anchor) return
    const resolved = resolveInAppLink(anchor)
    if (resolved) prefetchMatched(resolved.matched)
  }

  // mouseenter 不冒泡，用捕获阶段做全局委托；focusin 自带冒泡
  document.addEventListener('mouseenter', onHoverPrefetch, true)
  document.addEventListener('focusin', onHoverPrefetch)

  // ---------- 2. >1500ms 未换页的点击处内联提示 ----------
  let hintEl: HTMLElement | null = null
  let hintTimer: number | undefined
  /** 每次合格点击 +1，用于分辨提示归属哪次导航意图 */
  let clickSeq = 0
  /** 当前导航链开始时的 clickSeq 快照（beforeEach 里更新） */
  let navClickSeq = 0

  function ensureHintStyle(): void {
    if (document.getElementById(STYLE_ID)) return
    const style = document.createElement('style')
    style.id = STYLE_ID
    // 一行内联文字：无遮罩、无进度条、不拦截指针，主题变量取色
    style.textContent = [
      '.route-nav-hint{position:fixed;z-index:2147483000;',
      'padding:2px 8px;border-radius:6px;',
      "font:500 12px/18px var(--font-primary,'MiSans VF',system-ui,sans-serif);",
      'letter-spacing:.02em;color:var(--text-secondary,#8a8a8a);',
      'background:var(--background-color,#fff);',
      'border:1px solid var(--border-color,rgba(128,128,128,.28));',
      'pointer-events:none;white-space:nowrap;',
      'max-width:calc(100vw - 24px);overflow:hidden;text-overflow:ellipsis}',
    ].join('')
    document.head.appendChild(style)
  }

  function hideHint(): void {
    hintEl?.remove()
    hintEl = null
  }

  function clearPendingHint(): void {
    if (hintTimer !== undefined) {
      window.clearTimeout(hintTimer)
      hintTimer = undefined
    }
    hideHint()
  }

  function showHint(x: number, y: number): void {
    ensureHintStyle()
    hideHint()
    const el = document.createElement('div')
    el.className = 'route-nav-hint'
    el.textContent = HINT_TEXT
    // 贴着点击处偏移一格，夹在视口内
    el.style.left = `${Math.max(8, Math.min(x + 12, window.innerWidth - 160))}px`
    el.style.top = `${Math.max(8, Math.min(y + 18, window.innerHeight - 32))}px`
    document.body.appendChild(el)
    hintEl = el
  }

  function onClick(e: MouseEvent): void {
    if (disposed) return
    // 仅主键、无修饰键、未被路由提前接管的点击
    if (e.defaultPrevented || e.button !== 0) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const anchor = resolveAnchor(e)
    if (!anchor) return
    const resolved = resolveInAppLink(anchor)
    if (!resolved) return
    // 同路径（含 hash/纯查询内跳转）不触发；守卫重定向是内部导航，天然无点击点
    if (resolved.path === router.currentRoute.value.path) return

    clearPendingHint()
    clickSeq += 1
    const seq = clickSeq
    const x = e.clientX
    const y = e.clientY
    hintTimer = window.setTimeout(() => {
      hintTimer = undefined
      // 期间又有新点击（新意图）则放弃本次提示
      if (disposed || seq !== clickSeq) return
      showHint(x, y)
    }, SLOW_NAV_MS)
  }
  document.addEventListener('click', onClick, true)

  // ---------- 3/4. 换页收尾：提示清除 + 标题 + 焦点 + 缓冲淡入 ----------
  let fadeAnim: Animation | undefined

  const offBefore = router.beforeEach(() => {
    // 记录本次导航链对应哪次点击意图（重定向会多次进入，快照以最后一次为准）
    navClickSeq = clickSeq
  })

  const offAfter = router.afterEach((to, from, failure) => {
    // 本次导航已出结果（成功换页/失败/重复）且未被更新的点击接管 → 提示使命结束
    if (navClickSeq === clickSeq) clearPendingHint()
    if (disposed || failure) return

    // hash-only 变化不算换页：不换标题、不动焦点、不放缓冲
    const swapped = to.fullPath.split('#')[0] !== from.fullPath.split('#')[0]
    if (!swapped) return

    const og = to.meta.og as { title?: string } | undefined
    document.title = og?.title || (to.meta.title as string | undefined) || 'LuminolCraft'

    // 初始导航（直接落地/刷新）不抢焦点、不放缓冲
    if (from.matched.length === 0) return

    const host = document.querySelector<HTMLElement>('.route-host')
    if (host && !prefersReducedMotion()) {
      // 规范允许的唯一缓冲：≤150ms opacity 0.6→1，无位移/缩放/模糊
      fadeAnim?.cancel()
      fadeAnim = host.animate([{ opacity: 0.6 }, { opacity: 1 }], {
        duration: SWAP_FADE_MS,
        easing: 'ease-out',
      })
    }

    // 等新页 DOM 真正换上再移焦点；preventScroll 不干扰 scrollBehavior 定位
    void nextTick(() => {
      if (disposed) return
      const main = document.querySelector<HTMLElement>('#app main') ?? host
      if (!main) return
      main.setAttribute('tabindex', '-1')
      main.focus({ preventScroll: true })
    })
  })

  const offError = router.onError(() => {
    // 导航失败（如 chunk 加载失败）不留残提示
    if (navClickSeq === clickSeq) clearPendingHint()
  })

  return () => {
    disposed = true
    clearPendingHint()
    fadeAnim?.cancel()
    offBefore()
    offAfter()
    offError()
    document.removeEventListener('mouseenter', onHoverPrefetch, true)
    document.removeEventListener('focusin', onHoverPrefetch)
    document.removeEventListener('click', onClick, true)
    document.getElementById(STYLE_ID)?.remove()
  }
}
