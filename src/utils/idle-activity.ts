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
