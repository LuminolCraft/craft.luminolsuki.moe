import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { useSecurityRealtime } from './useSecurityRealtime'

const api = vi.hoisted(() => ({
  createTicket: vi.fn(),
}))
const wsUrl = vi.hoisted(() =>
  vi.fn<() => string | null>(() => 'wss://api.test/api/v1/security/ws?ticket=t'),
)

vi.mock('@/lib/security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/security')>()
  return {
    ...actual,
    createSecurityWsTicket: api.createTicket,
    securityWsUrl: wsUrl,
  }
})

class MockSocket {
  static instances: MockSocket[] = []
  readonly url: string
  readyState = 0
  onopen: ((e?: unknown) => void) | null = null
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror: ((e?: unknown) => void) | null = null
  onclose: ((e?: unknown) => void) | null = null
  close = vi.fn(() => {
    this.readyState = 3
  })
  constructor(url: string) {
    this.url = url
    MockSocket.instances.push(this)
  }
  open() {
    this.readyState = 1
    this.onopen?.()
  }
  emitSignal() {
    this.onmessage?.({
      data: JSON.stringify({
        v: 1,
        type: 'security.changed',
        resource: 'incident',
        incidentId: 'sec_1',
        event: 'incident.created',
        occurredAt: 1,
      }),
    })
  }
  drop() {
    this.readyState = 3
    this.onclose?.()
  }
}

function harness(onRefresh: (reason: string) => Promise<void> | void, paused: () => boolean) {
  return defineComponent({
    setup(_props, { expose }) {
      const realtime = useSecurityRealtime({ onRefresh, isPaused: paused })
      expose({ flushDeferred: realtime.flushDeferred })
      return () => h('div', realtime.status.value)
    },
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000_000)
  MockSocket.instances = []
  api.createTicket.mockReset()
  api.createTicket.mockResolvedValue({ ticket: 't', expiresIn: 60 })
  wsUrl.mockReset()
  wsUrl.mockReturnValue('wss://api.test/api/v1/security/ws?ticket=t')
  vi.stubGlobal('WebSocket', MockSocket as never)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('useSecurityRealtime', () => {
  it('连接成功后不跑高频轮询；200ms 合并多个信号只刷新一次；卸载后关闭 socket 并清理 timer', async () => {
    const refresh = vi.fn(async () => {})
    const wrapper = mount(harness(refresh, () => false))
    await flushPromises()
    expect(refresh).toHaveBeenCalledWith('initial')
    expect(api.createTicket).toHaveBeenCalledTimes(1)
    expect(MockSocket.instances).toHaveLength(1)
    expect(MockSocket.instances[0]!.url).toBe('wss://api.test/api/v1/security/ws?ticket=t')
    expect(wrapper.text()).toBe('connecting')

    const socket = MockSocket.instances[0]!
    socket.open()
    await flushPromises()
    expect(wrapper.text()).toBe('connected')
    expect(refresh).toHaveBeenLastCalledWith('connected')

    refresh.mockClear()
    await vi.advanceTimersByTimeAsync(30_000)
    expect(refresh).not.toHaveBeenCalled()

    socket.emitSignal()
    socket.emitSignal()
    await vi.advanceTimersByTimeAsync(100)
    expect(refresh).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(120)
    await flushPromises()
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledWith('signal')

    refresh.mockClear()
    await vi.advanceTimersByTimeAsync(300_000)
    await flushPromises()
    expect(refresh).toHaveBeenCalledWith('reconcile')

    wrapper.unmount()
    expect(socket.close).toHaveBeenCalled()
    refresh.mockClear()
    await vi.advanceTimersByTimeAsync(600_000)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('断开后退回 30 秒兜底轮询，重连成功立即拉取；隐藏时暂停轮询', async () => {
    const refresh = vi.fn(async () => {})
    const wrapper = mount(harness(refresh, () => false))
    await flushPromises()
    const socket = MockSocket.instances[0]!
    socket.open()
    await flushPromises()
    refresh.mockClear()

    socket.drop()
    await flushPromises()
    expect(wrapper.text()).toBe('reconnecting')
    await vi.advanceTimersByTimeAsync(30_000)
    await flushPromises()
    expect(refresh).toHaveBeenCalledWith('fallback')

    // 重连退避最多 30 秒（含 jitter），推进 30 秒后应已重连成功。
    refresh.mockClear()
    await vi.advanceTimersByTimeAsync(30_000)
    await flushPromises()
    expect(api.createTicket.mock.calls.length).toBeGreaterThanOrEqual(2)
    const second = MockSocket.instances[MockSocket.instances.length - 1]!
    second.open()
    await flushPromises()
    expect(wrapper.text()).toBe('connected')
    expect(refresh).toHaveBeenCalledWith('connected')

    // 隐藏状态不轮询
    refresh.mockClear()
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    try {
      second.drop()
      await vi.advanceTimersByTimeAsync(30_000)
      await flushPromises()
      expect(refresh).not.toHaveBeenCalledWith('fallback')
    } finally {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
    }
    wrapper.unmount()
  })

  it('未配置直连 WS 地址或没有 WebSocket 时进入轮询兜底，不发连接请求', async () => {
    wsUrl.mockReturnValue(null)
    const refresh = vi.fn(async () => {})
    const wrapper = mount(harness(refresh, () => false))
    await flushPromises()
    expect(wrapper.text()).toBe('fallback')
    expect(MockSocket.instances).toHaveLength(0)
    refresh.mockClear()
    await vi.advanceTimersByTimeAsync(30_000)
    await flushPromises()
    expect(refresh).toHaveBeenCalledWith('fallback')
    wrapper.unmount()
  })

  it('弹层/提交暂停期间累计信号，暂停解除后只补刷一次', async () => {
    const refresh = vi.fn(async () => {})
    const paused = ref(true)
    const wrapper = mount(harness(refresh, () => paused.value))
    await flushPromises()
    const socket = MockSocket.instances[0]!
    socket.open()
    await flushPromises()
    refresh.mockClear()

    socket.emitSignal()
    socket.emitSignal()
    await vi.advanceTimersByTimeAsync(500)
    expect(refresh).not.toHaveBeenCalled()

    paused.value = false
    ;(wrapper.vm as unknown as { flushDeferred: () => void }).flushDeferred()
    await vi.advanceTimersByTimeAsync(200)
    await flushPromises()
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledWith('signal')
    await vi.advanceTimersByTimeAsync(500)
    expect(refresh).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('签发 ticket 遇到 401/403 时停止重试并显示已暂停', async () => {
    api.createTicket.mockRejectedValue({ code: 'FORBIDDEN', message: 'no' })
    const refresh = vi.fn(async () => {})
    const wrapper = mount(harness(refresh, () => false))
    await flushPromises()
    expect(wrapper.text()).toBe('disabled')
    api.createTicket.mockClear()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(api.createTicket).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
