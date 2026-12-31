import { onBeforeUnmount, onMounted, ref } from 'vue'
import { isAppError } from '@/lib/api'
import { createSecurityWsTicket, parseSecurityRealtimeSignal, securityWsUrl } from '@/lib/security'

export type SecurityRealtimeStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'fallback'
  | 'disabled'

export type SecurityRefreshReason =
  | 'initial'
  | 'connected'
  | 'signal'
  | 'visible'
  | 'focus'
  | 'fallback'
  | 'reconcile'
  | 'expiry'

export interface UseSecurityRealtimeOptions {
  /** 权威快照重新拉取（交给页面现有 load/refreshAll）。 */
  onRefresh: (reason: SecurityRefreshReason) => Promise<void> | void
  /** 弹层打开或提交中：信号只记 dirty，不打断表单。 */
  isPaused?: () => boolean
}

const WS_OPEN = 1
const SIGNAL_DEBOUNCE_MS = 200
const RECONNECT_BASE_MS = 1_000
const RECONNECT_MAX_MS = 30_000
const FOCUS_GUARD_MS = 5_000
const FALLBACK_POLL_MS = 30_000
const RECONCILE_MS = 5 * 60_000

function isAuthFailure(error: unknown): boolean {
  return (
    isAppError(error) &&
    [
      'UNAUTHORIZED',
      'AUTH_REQUIRED',
      'AUTH_SESSION_EXPIRED',
      'AUTH_SESSION_REVOKED',
      'FORBIDDEN',
    ].includes(error.code)
  )
}

/**
 * 安全事件实时生命周期：
 * Hibernatable WebSocket（Worker 域 + 一次性 ticket）只收“有变化”信号；
 * 正常在线每 5 分钟低频 reconcile，断线退回可见时 30 秒轮询；
 * 重连指数退避 + jitter；卸载关闭 socket 并清掉所有 timer/listener。
 */
export function useSecurityRealtime(options: UseSecurityRealtimeOptions) {
  const status = ref<SecurityRealtimeStatus>('idle')
  const isPaused = () => options.isPaused?.() ?? false

  let disposed = false
  let generation = 0
  let socket: WebSocket | null = null
  let reconnectAttempt = 0
  let lastRefreshStartedAt = 0
  let signalPending = false
  let signalTimer: ReturnType<typeof setTimeout> | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let fallbackTimer: ReturnType<typeof setInterval> | null = null
  let reconcileTimer: ReturnType<typeof setInterval> | null = null

  function clearTimer(timer: ReturnType<typeof setTimeout> | null): null {
    if (timer !== null) clearTimeout(timer)
    return null
  }

  function clearIntervalTimer(timer: ReturnType<typeof setInterval> | null): null {
    if (timer !== null) clearInterval(timer)
    return null
  }

  function clearReconnectTimer(): void {
    reconnectTimer = clearTimer(reconnectTimer)
  }

  function stopFallback(): void {
    fallbackTimer = clearIntervalTimer(fallbackTimer)
  }

  function stopReconcile(): void {
    reconcileTimer = clearIntervalTimer(reconcileTimer)
  }

  async function runRefresh(reason: SecurityRefreshReason): Promise<void> {
    if (disposed) return
    lastRefreshStartedAt = Date.now()
    try {
      await options.onRefresh(reason)
    } catch {
      /* 页面自己维护错误态；实时循环不因一次刷新失败而终止 */
    }
  }

  function startFallbackPolling(): void {
    if (fallbackTimer !== null) return
    fallbackTimer = setInterval(() => {
      if (disposed || document.hidden || isPaused()) return
      if (status.value === 'connected' || status.value === 'disabled') return
      void runRefresh('fallback')
    }, FALLBACK_POLL_MS)
  }

  function startReconcile(): void {
    if (reconcileTimer !== null) return
    reconcileTimer = setInterval(() => {
      if (disposed || document.hidden || isPaused()) return
      if (status.value !== 'connected') return
      void runRefresh('reconcile')
    }, RECONCILE_MS)
  }

  function scheduleReconnect(): void {
    if (disposed) return
    clearReconnectTimer()
    status.value = 'reconnecting'
    startFallbackPolling()
    const base = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** reconnectAttempt)
    reconnectAttempt += 1
    const delay = Math.round(base * (0.8 + Math.random() * 0.4))
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      void connect()
    }, delay)
  }

  function enterFallback(): void {
    status.value = 'fallback'
    stopReconcile()
    startFallbackPolling()
  }

  function scheduleSignalRefresh(): void {
    if (signalTimer !== null || !signalPending) return
    signalTimer = setTimeout(() => {
      signalTimer = null
      if (!signalPending) return
      if (isPaused()) return
      signalPending = false
      if (disposed || document.hidden) return
      void runRefresh('signal')
    }, SIGNAL_DEBOUNCE_MS)
  }

  function handleSocketMessage(raw: unknown): void {
    if (typeof raw !== 'string') return
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return
    }
    if (!parseSecurityRealtimeSignal(parsed)) return
    signalPending = true
    if (isPaused()) return
    scheduleSignalRefresh()
  }

  async function connect(): Promise<void> {
    if (disposed) return
    clearReconnectTimer()
    const myGeneration = ++generation
    status.value = status.value === 'reconnecting' ? 'reconnecting' : 'connecting'
    let ticket: string
    try {
      const res = await createSecurityWsTicket()
      ticket = res.ticket
    } catch (error) {
      if (disposed || myGeneration !== generation) return
      if (isAuthFailure(error)) {
        status.value = 'disabled'
        stopFallback()
        stopReconcile()
        return
      }
      scheduleReconnect()
      return
    }
    if (disposed || myGeneration !== generation) return
    const url = securityWsUrl(ticket)
    if (!url || typeof WebSocket === 'undefined') {
      enterFallback()
      return
    }
    let ws: WebSocket
    try {
      ws = new WebSocket(url)
    } catch {
      scheduleReconnect()
      return
    }
    socket = ws
    ws.onopen = () => {
      if (disposed || myGeneration !== generation) return
      reconnectAttempt = 0
      status.value = 'connected'
      stopFallback()
      startReconcile()
      void runRefresh('connected')
    }
    ws.onmessage = (event) => {
      if (disposed || myGeneration !== generation) return
      handleSocketMessage(event.data)
    }
    ws.onerror = () => {
      if (disposed || myGeneration !== generation) return
      try {
        ws.close()
      } catch {
        /* close will trigger onclose in conforming implementations */
      }
    }
    ws.onclose = () => {
      if (disposed || myGeneration !== generation) return
      if (socket === ws) socket = null
      scheduleReconnect()
    }
  }

  function reconnectNow(): void {
    if (disposed || status.value === 'disabled') return
    if (socket && socket.readyState === WS_OPEN) return
    generation += 1
    if (socket) {
      const stale = socket
      socket = null
      stale.onopen = stale.onmessage = stale.onerror = stale.onclose = null
      try {
        stale.close()
      } catch {
        /* ignore */
      }
    }
    reconnectAttempt = 0
    void connect()
  }

  function onVisibilityChange(): void {
    if (document.hidden) return
    if (status.value !== 'connected' && status.value !== 'disabled') reconnectNow()
    if (Date.now() - lastRefreshStartedAt >= FOCUS_GUARD_MS && !isPaused())
      void runRefresh('visible')
  }

  function onWindowFocus(): void {
    if (document.hidden || isPaused()) return
    if (Date.now() - lastRefreshStartedAt < FOCUS_GUARD_MS) return
    void runRefresh('focus')
  }

  function onOnline(): void {
    if (status.value !== 'connected' && status.value !== 'disabled') reconnectNow()
  }

  /** 弹层关闭/提交结束后调用：期间累计的信号只补刷一次。 */
  function flushDeferred(): void {
    if (!signalPending || isPaused()) return
    if (signalTimer === null) scheduleSignalRefresh()
  }

  /** 页面自行发起权威刷新时同步防抖时间戳，避免紧接着 focus 又重复拉一轮。 */
  function markRefreshed(): void {
    lastRefreshStartedAt = Date.now()
  }

  /** 控制/隔离到期：立即刷新权威状态（仍由后端按服务器时间执法）。 */
  function refreshForExpiry(): void {
    if (document.hidden) return
    void runRefresh('expiry')
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', onWindowFocus)
    window.addEventListener('online', onOnline)
    void runRefresh('initial')
    void connect()
  })

  onBeforeUnmount(() => {
    disposed = true
    generation += 1
    clearReconnectTimer()
    stopFallback()
    stopReconcile()
    signalTimer = clearTimer(signalTimer)
    signalPending = false
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('focus', onWindowFocus)
    window.removeEventListener('online', onOnline)
    if (socket) {
      const stale = socket
      socket = null
      stale.onopen = stale.onmessage = stale.onerror = stale.onclose = null
      try {
        stale.close(1000, 'page unmounted')
      } catch {
        /* ignore */
      }
    }
  })

  return {
    status,
    flushDeferred,
    markRefreshed,
    refreshForExpiry,
  }
}
