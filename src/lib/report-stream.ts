import { API_BASE_URL } from '@/lib/api-base'

export const REPORT_STREAM_EVENT_SOURCE = 'report'

export type ReportStreamEventType =
  | 'report.changed'
  | 'report.queue.changed'

export interface ReportStreamEvent {
  v: 1
  type: ReportStreamEventType
  reportId: string
  revision: number
  event: string
  occurredAt: number
}

const ALLOWED_EVENTS = new Set([
  'report.created',
  'report.vote_changed',
  'report.evidence_added',
  'report.resolved',
  'report.purged',
])

/** 只接受服务端白名单协议的最小变化信号；任何附加业务字段都不会被采用。 */
export function parseReportStreamEvent(raw: unknown): ReportStreamEvent | null {
  if (typeof raw !== 'object' || raw === null) return null
  const input = raw as Record<string, unknown>
  if (input.v !== 1) return null
  if (input.type !== 'report.changed' && input.type !== 'report.queue.changed') return null
  if (
    typeof input.reportId !== 'string' ||
    input.reportId.length === 0 ||
    input.reportId.length > 128
  ) {
    return null
  }
  if (
    typeof input.revision !== 'number' ||
    !Number.isInteger(input.revision) ||
    input.revision < 1
  ) {
    return null
  }
  if (typeof input.event !== 'string' || !ALLOWED_EVENTS.has(input.event)) return null
  if (typeof input.occurredAt !== 'number' || !Number.isFinite(input.occurredAt)) return null
  return {
    v: 1,
    type: input.type,
    reportId: input.reportId,
    revision: input.revision,
    event: input.event,
    occurredAt: input.occurredAt,
  }
}

function apiBase(): string {
  return API_BASE_URL.startsWith('http') ? API_BASE_URL : window.location.origin
}

export function reportQueueStreamUrl(): string {
  return `${apiBase()}/api/v1/reports/queue/stream`
}

export function reportDetailStreamUrl(id: string): string {
  return `${apiBase()}/api/v1/reports/${encodeURIComponent(id)}/stream`
}

export interface ReportSseOptions {
  url: string
  onEvent: (event: ReportStreamEvent) => void
  onReady?: () => void
  /** SSE 断开/不支持时的低频兜底刷新（默认 30 秒；仅页面可见时触发）。 */
  onFallback?: () => void
  fallbackMs?: number
}

const RECONNECT_BASE_MS = 1_000
const RECONNECT_MAX_MS = 30_000
const DEFAULT_FALLBACK_MS = 30_000

/**
 * 举报 SSE 生命周期：EventSource + 指数退避重连 + 断线兜底轮询。
 * 业务数据始终由调用方收到信号后重新 GET，不在本模块保存任何业务状态。
 */
export class ReportSseConnection {
  private source: EventSource | null = null
  private stopped = true
  private connected = false
  private generation = 0
  private attempt = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private fallbackTimer: ReturnType<typeof setInterval> | null = null

  constructor(private readonly options: ReportSseOptions) {}

  get isConnected(): boolean {
    return this.connected
  }

  start(): void {
    if (!this.stopped) return
    this.stopped = false
    this.connect()
  }

  stop(): void {
    this.stopped = true
    this.generation += 1
    this.connected = false
    this.closeSource()
    this.clearReconnect()
    this.stopFallback()
    this.attempt = 0
  }

  private closeSource(): void {
    if (!this.source) return
    this.source.onopen = null
    this.source.onmessage = null
    this.source.onerror = null
    try {
      this.source.close()
    } catch {
      /* 已关闭忽略 */
    }
    this.source = null
  }

  private clearReconnect(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  private stopFallback(): void {
    if (this.fallbackTimer !== null) {
      clearInterval(this.fallbackTimer)
      this.fallbackTimer = null
    }
  }

  private startFallback(): void {
    if (this.fallbackTimer !== null || !this.options.onFallback) return
    const fallbackMs = this.options.fallbackMs ?? DEFAULT_FALLBACK_MS
    this.fallbackTimer = setInterval(() => {
      if (this.stopped) return
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
      this.options.onFallback?.()
    }, fallbackMs)
  }

  private connect(): void {
    if (this.stopped) return
    if (typeof EventSource === 'undefined') {
      this.startFallback()
      return
    }
    const gen = ++this.generation
    let source: EventSource
    try {
      source = new EventSource(this.options.url, { withCredentials: true })
    } catch {
      this.startFallback()
      this.scheduleReconnect()
      return
    }
    this.source = source
    source.addEventListener('ready', () => {
      if (gen !== this.generation || this.stopped) return
      this.connected = true
      this.attempt = 0
      this.clearReconnect()
      this.stopFallback()
      this.options.onReady?.()
    })
    source.addEventListener(REPORT_STREAM_EVENT_SOURCE, (event: Event) => {
      if (gen !== this.generation || this.stopped) return
      try {
        const parsed = parseReportStreamEvent(
          JSON.parse((event as MessageEvent<string>).data) as unknown,
        )
        if (parsed) this.options.onEvent(parsed)
      } catch {
        /* 非 JSON/非法帧忽略，不破坏页面 */
      }
    })
    source.onerror = () => {
      if (gen !== this.generation || this.stopped) return
      this.connected = false
      source.close()
      if (this.source === source) this.source = null
      this.startFallback()
      this.scheduleReconnect()
    }
  }

  private scheduleReconnect(): void {
    if (this.stopped || this.reconnectTimer !== null) return
    const backoff = Math.min(
      RECONNECT_MAX_MS,
      RECONNECT_BASE_MS * 2 ** Math.min(this.attempt, 5),
    )
    this.attempt += 1
    const delay = Math.round(backoff * (0.8 + Math.random() * 0.4))
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      if (!this.stopped) this.connect()
    }, delay)
  }
}
