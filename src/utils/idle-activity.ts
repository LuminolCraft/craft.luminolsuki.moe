/**
 * idle-activity —— 全站用户活动追踪 + idle 调度（延迟挂载用）
 *
 * 异步补入的目标区块、页脚、AI 挂件都要判断「用户是否正在滚动/输入」，
 * 并把挂载动作推迟到浏览器空闲（requestIdleCallback，setTimeout 兜底）。
 * 这里只记一个「最后一次活动时间戳」，不关心是谁在问。
 */

let lastActivity = Date.now()
let installed = false

function bump(): void {
  lastActivity = Date.now()
}

/** 惰性安装监听（幂等）：只挂被动监听，不阻塞滚动 */
export function installActivityTracking(): void {
  if (installed) return
  installed = true
  const opts = { passive: true, capture: true }
  window.addEventListener('scroll', bump, opts)
  window.addEventListener('keydown', bump, opts)
  window.addEventListener('input', bump, opts)
  window.addEventListener('pointerdown', bump, opts)
}

/** 距最后一次滚动/输入/按下的毫秒数 */
export function msSinceActivity(): number {
  installActivityTracking()
  return Date.now() - lastActivity
}

/**
 * 浏览器空闲时执行；不支持 requestIdleCallback 时用短 setTimeout 兜底。
 * @param timeout 空闲等待上限（ms），到点强制执行
 */
export function scheduleIdle(fn: () => void, timeout = 250): void {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(() => fn(), { timeout })
  } else {
    window.setTimeout(fn, Math.min(timeout, 50))
  }
}

/**
 * window load 之后再执行（SPA 下 load 可能早已触发）。
 */
export function afterWindowLoad(fn: () => void): void {
  if (document.readyState === 'complete') fn()
  else window.addEventListener('load', () => fn(), { once: true })
}

/**
 * load 之后执行，但最多等 `delay` 毫秒就强制执行。
 *
 * 不能只等 load：首页挂了三个第三方样式（MiSans 字体表、Font Awesome、Umami），
 * 任何一个慢都会把 load 拖到五六秒，补载队列跟着一起等——用户早就滚过去了。
 */
export function afterLoadOrTimeout(fn: () => void, delay = 2500): void {
  let done = false
  const run = () => {
    if (done) return
    done = true
    fn()
  }
  if (document.readyState === 'complete') {
    run()
    return
  }
  window.addEventListener('load', run, { once: true })
  window.setTimeout(run, delay)
}

/**
 * 串行补载队列：按 DOM 顺序（页面从上到下）依次触发动态 import。
 *
 * 原来走 requestIdleCallback，实测不可用：首页常驻 GSAP ticker + Lenis rAF，
 * 浏览器几乎从不进入「真正空闲」，每个任务都要等到 1s 上限才执行，13 个区块
 * 排下来就是十几秒——用户早就滚过去了。这里改成纯定时器错峰，100ms 一个：
 * 既不影响首屏（load 之后才开始），也不会把主线程一次性占满。
 */
const deferredQueue: Array<() => void> = []
let draining = false

export function enqueueDeferred(task: () => void): void {
  deferredQueue.push(task)
  if (draining) return
  draining = true
  drainDeferred()
}

function drainDeferred(): void {
  const task = deferredQueue.shift()
  if (!task) {
    draining = false
    return
  }
  window.setTimeout(() => {
    task()
    drainDeferred()
  }, 100)
}
