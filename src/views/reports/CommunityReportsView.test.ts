import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'
import CommunityReportsView from './CommunityReportsView.vue'
import ReportResolutionForm from '@/components/reports/ReportResolutionForm.vue'
import zh from '@/i18n/locales/zh'

const { getMock, postMock, mediaGetMock, revokeMock, authState, toastSuccessMock, toastErrorMock } =
  vi.hoisted(() => ({
    getMock: vi.fn(),
    postMock: vi.fn(),
    mediaGetMock: vi.fn(),
    revokeMock: vi.fn(),
    authState: { canResolve: false },
    toastSuccessMock: vi.fn(),
    toastErrorMock: vi.fn(),
  }))

vi.mock('@/lib/api', () => ({
  api: { get: getMock, post: postMock },
  apiClient: { get: mediaGetMock },
  isAppError: (error: unknown) =>
    typeof error === 'object' && error !== null && 'code' in error,
}))

vi.mock('@/stores/authorization', () => ({
  useAuthorizationStore: () => ({ canResolveReports: () => authState.canResolve }),
}))

vi.mock('@/stores/toast', () => ({
  useToastStore: () => ({ success: toastSuccessMock, error: toastErrorMock }),
}))

const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })

const SplitTextStub = {
  name: 'SplitText',
  props: ['text', 'tag'],
  template: `<component :is="tag || 'p'">{{ text }}</component>`,
}
const AnimatedContentStub = {
  name: 'AnimatedContent',
  template: '<div><slot /></div>',
}
const GlareHoverStub = {
  name: 'GlareHover',
  template: '<div><slot /></div>',
}
const CountUpStub = {
  name: 'CountUp',
  props: ['to'],
  template: '<span>{{ to }}</span>',
}

const CREATED_AT = Date.now() - 10 * 60_000
const EVIDENCE = {
  id: 'rev_1',
  filename: 'shot.webp',
  contentType: 'image/webp',
  size: 1234,
  setId: 'set_1',
  setIndex: 0,
  createdAt: CREATED_AT,
}

const STAFF_REPORT = {
  id: 'report_1',
  targetPlayerName: 'Player_1',
  category: 'cheat' as const,
  description: '测试举报内容',
  linkUrl: null,
  status: 'pending' as const,
  banId: null,
  resolutionMessage: null,
  createdAt: CREATED_AT,
  resolvedAt: null,
  revision: 1,
  evidence: [EVIDENCE],
  reporterUsername: 'reporter',
  reporterAccountDeleted: false,
  voteTally: { violation: 1, noViolation: 0 },
}

const ADMIN_REPORT = {
  ...STAFF_REPORT,
  targetMinecraftUuid: '00000000-0000-4000-8000-000000000001',
  targetMinecraftAccountId: 'mc_1',
  resolutionNote: '内部备注',
  resolvedBy: null,
  votes: [
    {
      voterUsername: 'other_staff',
      voterDeleted: false,
      verdict: 'violation' as const,
      note: '证据充分',
      createdAt: CREATED_AT + 60_000,
      updatedAt: CREATED_AT + 60_000,
    },
  ],
}

const mounted: Array<{ unmount: () => void }> = []
let createdBlobSeq = 0

async function settle(): Promise<void> {
  await flushPromises()
  await flushPromises()
}

async function mountAt(path = '/community/reports') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(CommunityReportsView, {
    global: {
      plugins: [router, i18n],
      stubs: {
        SplitText: SplitTextStub,
        AnimatedContent: AnimatedContentStub,
        GlareHover: GlareHoverStub,
        CountUp: CountUpStub,
      },
    },
  })
  mounted.push(wrapper)
  await settle()
  return { wrapper, router }
}

function totalsFor(url: string): { items: never[]; total: number } | null {
  const [path, query = ''] = url.split('?')
  if (path !== '/reports') return null
  const params = new URLSearchParams(query)
  if (params.get('limit') !== '1') return null
  const status = params.get('status')
  const total = status === 'pending' ? 1 : status === 'banned' ? 2 : status === 'rejected' ? 3 : 6
  return { items: [], total }
}

beforeEach(() => {
  createdBlobSeq = 0
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => `blob:mock-${++createdBlobSeq}`),
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: revokeMock,
  })
})

afterEach(() => {
  while (mounted.length > 0) mounted.pop()!.unmount()
  vi.unstubAllGlobals()
  getMock.mockReset()
  postMock.mockReset()
  mediaGetMock.mockReset()
  revokeMock.mockReset()
  toastSuccessMock.mockReset()
  toastErrorMock.mockReset()
  authState.canResolve = false
})

describe('CommunityReportsView 值班台', () => {
  it('staff 加载真实队列与概览，预览附件 blob，可投票但没有处置入口', async () => {
    let voted = false
    getMock.mockImplementation(async (url: string) => {
      const totals = totalsFor(url)
      if (totals) return totals
      const [path] = url.split('?')
      if (path === '/reports') {
        const report = voted ? { ...STAFF_REPORT, voteTally: { violation: 1, noViolation: 1 } } : STAFF_REPORT
        return { items: [report], total: 1 }
      }
      if (path === '/reports/report_1') {
        return voted ? { ...STAFF_REPORT, voteTally: { violation: 1, noViolation: 1 } } : STAFF_REPORT
      }
      throw new Error(`Unexpected API request: ${url}`)
    })
    mediaGetMock.mockResolvedValue(new Blob(['image'], { type: 'image/webp' }))
    postMock.mockImplementation(async (url: string) => {
      if (url === '/reports/report_1/vote') {
        voted = true
        return { voteTally: { violation: 1, noViolation: 1 } }
      }
      throw new Error(`Unexpected API request: ${url}`)
    })

    const { wrapper } = await mountAt()
    await settle()

    expect(getMock).toHaveBeenCalledWith('/reports?page=1&limit=20&status=pending')
    expect(getMock).toHaveBeenCalledWith('/reports?page=1&limit=1&status=pending')
    expect(wrapper.findAll('.report-metric__value').map((node) => node.text())).toEqual(['1', '2', '3', '6'])
    expect(wrapper.findAll('.report-queue-case')).toHaveLength(1)
    expect(wrapper.find('.report-queue-case').text()).toContain('Player_1')
    expect(wrapper.find('.report-case__title').text()).toBe('Player_1')
    expect(wrapper.find('.report-case__admin').exists()).toBe(false)
    expect(wrapper.find('.report-case__vote-detail').exists()).toBe(false)
    expect(wrapper.find('.hb-root').exists()).toBe(false)
    expect(wrapper.find('.report-resolution').exists()).toBe(false)
    expect(wrapper.find('.report-case__staff-limit').text()).toContain('不能封禁或驳回')

    expect(mediaGetMock).toHaveBeenCalledWith('/media/report-evidence/rev_1', { responseType: 'blob' })
    expect(wrapper.find('.report-evidence__image').attributes('src')).toBe('blob:mock-1')

    const noteInput = wrapper.find('.report-case__vote input.report-input')
    await noteInput.setValue('理由')
    await wrapper.find('[data-vote="no_violation"]').trigger('click')
    await settle()

    expect(postMock).toHaveBeenCalledWith('/reports/report_1/vote', {
      verdict: 'no_violation',
      note: '理由',
    })
    expect(toastSuccessMock).toHaveBeenCalledWith('投票已记录')
    expect(wrapper.find('[data-vote="no_violation"]').attributes('aria-pressed')).toBe('true')
    const tallyText = wrapper.find('.report-case__tally-labels').text().replace(/\s+/g, ' ')
    expect(tallyText).toContain('违规 1')
    expect(tallyText).toContain('不违规 1')
    expect(wrapper.find('.report-case__vote input.report-input').element).toHaveProperty('value', '')

    wrapper.unmount()
    mounted.pop()
    expect(revokeMock).toHaveBeenCalledWith('blob:mock-1')
  })

  it('admin 可见管理员字段与逐票明细，提交处置后刷新队列和案卷', async () => {
    authState.canResolve = true
    let resolved = false
    const currentSummary = () =>
      resolved
        ? { ...STAFF_REPORT, status: 'rejected' as const, resolutionMessage: '已核实并驳回' }
        : STAFF_REPORT
    const currentDetail = () =>
      resolved
        ? {
            ...ADMIN_REPORT,
            status: 'rejected' as const,
            resolutionMessage: '已核实并驳回',
            resolutionNote: '内部备注',
            resolvedBy: 'Admin_User',
            resolvedAt: Date.now(),
          }
        : ADMIN_REPORT
    getMock.mockImplementation(async (url: string) => {
      const totals = totalsFor(url)
      if (totals) return totals
      const [path] = url.split('?')
      if (path === '/reports') return { items: [currentSummary()], total: 1 }
      if (path === '/reports/report_1') return currentDetail()
      throw new Error(`Unexpected API request: ${url}`)
    })
    mediaGetMock.mockResolvedValue(new Blob(['image'], { type: 'image/webp' }))
    postMock.mockImplementation(async (url: string, body: unknown) => {
      if (url === '/admin/reports/report_1/resolve') {
        expect(body).toEqual({ action: 'reject', message: '已核实并驳回', note: '内部备注' })
        resolved = true
        return { ok: true, status: 'rejected', banId: null, deduped: false }
      }
      throw new Error(`Unexpected API request: ${url}`)
    })

    const { wrapper } = await mountAt('/community/reports?status=all')
    await settle()

    expect(getMock).toHaveBeenCalledWith('/reports?page=1&limit=20')
    expect(wrapper.find('.report-case__admin').text()).toContain('00000000-0000-4000-8000-000000000001')
    expect(wrapper.find('.report-case__admin').text()).toContain('内部备注')
    expect(wrapper.find('.report-case__vote-detail').text()).toContain('other_staff')
    expect(wrapper.find('.report-case__vote-detail').text()).toContain('证据充分')
    expect(wrapper.find('.hb-root').exists()).toBe(true)
    expect(wrapper.find('.report-resolution').exists()).toBe(true)
    expect(wrapper.find('.report-resolution').text()).toContain('处置这一条举报')

    wrapper.findComponent(ReportResolutionForm).vm.$emit('resolve', {
      action: 'reject',
      message: '已核实并驳回',
      note: '内部备注',
    })
    await settle()

    expect(postMock).toHaveBeenCalledWith('/admin/reports/report_1/resolve', {
      action: 'reject',
      message: '已核实并驳回',
      note: '内部备注',
    })
    expect(toastSuccessMock).toHaveBeenCalledWith('已处置')
    expect(wrapper.find('[data-test="case-detail"]').attributes('data-status')).toBe('rejected')
    expect(wrapper.find('.report-case__outcome').text()).toContain('已核实并驳回')
    expect(wrapper.find('.report-resolution').exists()).toBe(false)
    expect(wrapper.find('.hb-root').exists()).toBe(false)
    expect(wrapper.find('.report-case__outcome').text()).toContain('Admin_User')
  })

  it('队列支持状态筛选、搜索、分页、清除筛选与移动端返回', async () => {
    getMock.mockImplementation(async (url: string) => {
      const totals = totalsFor(url)
      if (totals) return totals
      const [path, query = ''] = url.split('?')
      const params = new URLSearchParams(query)
      if (path === '/reports') {
        if (params.get('q') === 'Nobody') return { items: [], total: 0 }
        const status = params.get('status')
        if (status && status !== 'pending' && status !== 'all') return { items: [], total: 0 }
        if (params.get('page') === '2') {
          return { items: [{ ...STAFF_REPORT, id: 'report_2', targetPlayerName: 'Player_2' }], total: 45 }
        }
        return { items: [STAFF_REPORT], total: 45 }
      }
      if (path === '/reports/report_2') {
        return { ...STAFF_REPORT, id: 'report_2', targetPlayerName: 'Player_2' }
      }
      if (path === '/reports/report_1') return STAFF_REPORT
      throw new Error(`Unexpected API request: ${url}`)
    })

    const { wrapper, router } = await mountAt()
    await settle()
    expect(wrapper.find('.report-queue__pager').text()).toContain('共 45 条')

    await wrapper.find('[aria-label="下一页"]').trigger('click')
    await settle()
    expect(router.currentRoute.value.query.page).toBe('2')
    expect(getMock).toHaveBeenCalledWith('/reports?page=2&limit=20&status=pending')
    expect(wrapper.find('.report-case__title').text()).toBe('Player_2')

    const rejectedTab = wrapper.findAll('.report-queue__tab').find((tab) => tab.text().includes('已驳回'))
    await rejectedTab!.trigger('click')
    await settle()
    expect(router.currentRoute.value.query.status).toBe('rejected')
    expect(router.currentRoute.value.query.page).toBeUndefined()
    expect(getMock).toHaveBeenCalledWith('/reports?page=1&limit=20&status=rejected')
    expect(wrapper.find('.report-queue__empty').text()).toContain('没有符合条件的举报')

    const clearFilters = wrapper.findAll('.report-queue__empty button').find((button) => button.text() === '清除筛选')
    await clearFilters!.trigger('click')
    await settle()
    expect(router.currentRoute.value.query.status).toBe('all')
    expect(wrapper.findAll('.report-queue-case')).toHaveLength(1)

    // 点击行进入移动端详情面板，返回按钮退出
    await wrapper.find('.report-queue-case').trigger('click')
    await settle()
    expect(wrapper.find('.report-detail').classes()).toContain('is-mobile-open')
    expect(wrapper.find('.report-queue').classes()).toContain('is-mobile-hidden')
    await wrapper.find('[data-test="report-detail-back"]').trigger('click')
    expect(wrapper.find('.report-detail').classes()).not.toContain('is-mobile-open')
    expect(wrapper.find('.report-queue').classes()).not.toContain('is-mobile-hidden')

    const searchInput = wrapper.find('#report-queue-search')
    await searchInput.setValue('Nobody')
    await searchInput.trigger('keyup.enter')
    await settle()
    expect(router.currentRoute.value.query.q).toBe('Nobody')
    expect(getMock).toHaveBeenCalledWith('/reports?page=1&limit=20&q=Nobody')
    expect(wrapper.find('.report-queue__empty').exists()).toBe(true)

    await wrapper.find('.report-queue__search-clear').trigger('click')
    await settle()
    expect(router.currentRoute.value.query.q).toBeUndefined()
    expect(wrapper.findAll('.report-queue-case')).toHaveLength(1)
  })

  it('队列/详情加载失败可重试，映射错误码并恢复内容', async () => {
    let failQueue = true
    let failDetail = true
    getMock.mockImplementation(async (url: string) => {
      const totals = totalsFor(url)
      if (totals) return totals
      const [path] = url.split('?')
      if (path === '/reports') {
        if (failQueue) throw { code: 'NETWORK_ERROR' }
        return { items: [STAFF_REPORT], total: 1 }
      }
      if (path === '/reports/report_1') {
        if (failDetail) throw { code: 'REPORT_NOT_FOUND' }
        return STAFF_REPORT
      }
      throw new Error(`Unexpected API request: ${url}`)
    })

    const { wrapper } = await mountAt()
    await settle()

    expect(wrapper.find('.report-queue__state--error').text()).toContain('网络异常，请检查网络连接后重试')
    expect(wrapper.find('.report-queue__state--error').find('button').text()).toBe('重试')

    failQueue = false
    await wrapper.find('.report-queue__state--error button').trigger('click')
    await settle()

    expect(wrapper.findAll('.report-queue-case')).toHaveLength(1)
    expect(wrapper.find('.report-detail__state--error').text()).toContain('该举报不存在或已被移除')

    failDetail = false
    await wrapper.find('.report-detail__state--error button').trigger('click')
    await settle()
    expect(wrapper.find('.report-case__title').text()).toBe('Player_1')
  })

  it('旧版外链在案卷里只显示停用提示，不渲染 URL 或可点击链接', async () => {
    const legacy = { ...STAFF_REPORT, linkUrl: 'https://untrusted.example/payload.exe' }
    getMock.mockImplementation(async (url: string) => {
      const totals = totalsFor(url)
      if (totals) return totals
      const [path] = url.split('?')
      if (path === '/reports') return { items: [legacy], total: 1 }
      if (path === '/reports/report_1') return legacy
      throw new Error(`Unexpected API request: ${url}`)
    })

    const { wrapper } = await mountAt()
    await settle()

    const detail = wrapper.find('[data-test="case-detail"]')
    const notice = detail.find('[data-test="case-legacy-link"]')
    expect(notice.exists()).toBe(true)
    expect(notice.attributes('role')).toBe('note')
    expect(notice.text()).toBe(
      '该举报来自旧版表单，曾填写外部链接；外链入口已停用，不提供打开，也请不要通过其他途径访问或转发。',
    )
    expect(detail.findAll('a')).toHaveLength(0)
    expect(detail.text()).not.toContain('untrusted.example')
    expect(detail.html()).not.toContain('untrusted.example')
  })

  it('收到队列 SSE 的更高 revision 信号后自动刷新票数且不依赖手动刷新', async () => {
    const instances: MockReportEventSource[] = []
    class MockReportEventSource {
      readonly url: string
      readonly options?: EventSourceInit
      readonly listeners = new Map<string, Array<(event: Event) => void>>()
      onopen: ((event: Event) => void) | null = null
      onmessage: ((event: MessageEvent) => void) | null = null
      onerror: ((event: Event) => void) | null = null
      closed = false

      constructor(url: string, options?: EventSourceInit) {
        this.url = url
        this.options = options
        instances.push(this)
      }

      addEventListener(type: string, listener: (event: Event) => void) {
        const list = this.listeners.get(type) ?? []
        list.push(listener)
        this.listeners.set(type, list)
      }

      emit(type: string, payload?: unknown) {
        if (this.closed) return
        const event =
          payload === undefined
            ? new Event(type)
            : ({ data: JSON.stringify(payload) } as MessageEvent<string>)
        for (const listener of this.listeners.get(type) ?? []) listener(event)
      }

      close() {
        this.closed = true
      }
    }
    vi.stubGlobal('EventSource', MockReportEventSource)

    let externalVote = false
    const current = () =>
      externalVote
        ? { ...STAFF_REPORT, revision: 2, voteTally: { violation: 1, noViolation: 1 } }
        : STAFF_REPORT
    getMock.mockImplementation(async (url: string) => {
      const totals = totalsFor(url)
      if (totals) return totals
      const [path] = url.split('?')
      if (path === '/reports') {
        return { items: [current()], total: 1, counts: { pending: 1, banned: 2, rejected: 3, total: 6 } }
      }
      if (path === '/reports/report_1') return current()
      throw new Error(`Unexpected API request: ${url}`)
    })
    mediaGetMock.mockResolvedValue(new Blob(['image'], { type: 'image/webp' }))

    const { wrapper } = await mountAt()
    await settle()
    const queueStream = instances.find((item) => item.url.endsWith('/reports/queue/stream'))
    const detailStream = instances.find((item) => item.url.endsWith('/reports/report_1/stream'))
    expect(queueStream).toBeTruthy()
    expect(detailStream).toBeTruthy()
    expect(queueStream?.options?.withCredentials).toBe(true)

    const initialTally = wrapper.find('.report-case__tally-labels').text().replace(/\s+/g, ' ')
    expect(initialTally).toContain('违规 1')
    expect(initialTally).toContain('不违规 0')

    externalVote = true
    queueStream?.emit('report', {
      v: 1,
      type: 'report.queue.changed',
      reportId: 'report_1',
      revision: 2,
      event: 'report.vote_changed',
      occurredAt: 1,
      description: '不应被前端采用的业务正文',
    })
    await new Promise((resolve) => setTimeout(resolve, 150))
    await settle()

    const updatedTally = wrapper.find('.report-case__tally-labels').text().replace(/\s+/g, ' ')
    expect(updatedTally).toContain('违规 1')
    expect(updatedTally).toContain('不违规 1')
    expect(wrapper.text()).not.toContain('不应被前端采用的业务正文')
  })
})
