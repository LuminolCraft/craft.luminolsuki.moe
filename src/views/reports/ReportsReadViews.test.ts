import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'
import MyReportsView from './MyReportsView.vue'
import zh from '@/i18n/locales/zh'
import type { MyReport } from '@/types/nexus'

const { getMock, mediaGetMock, revokeMock, toastErrorMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  mediaGetMock: vi.fn(),
  revokeMock: vi.fn(),
  toastErrorMock: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: { get: getMock },
  apiClient: { get: mediaGetMock },
  isAppError: (error: unknown) =>
    typeof error === 'object' && error !== null && 'code' in error,
}))

vi.mock('@/stores/toast', () => ({
  useToastStore: () => ({ error: toastErrorMock, success: vi.fn(), info: vi.fn() }),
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

const CREATED_AT = Date.UTC(2026, 11, 30, 12, 0, 0)
const RESOLVED_AT = CREATED_AT + 2 * 3_600_000

const EVIDENCE = {
  id: 'rev_1',
  filename: 'shot.webp',
  contentType: 'image/webp',
  size: 1234,
  setId: 'set_1',
  setIndex: 0,
  createdAt: CREATED_AT,
}

const PENDING: MyReport = {
  id: 'report_pending',
  targetPlayerName: 'MossyLantern',
  category: 'cheat',
  description: '昨晚在公共通道放置方块封住入口，并拿走箱子里的物品。',
  linkUrl: null,
  status: 'pending',
  banId: null,
  resolutionMessage: null,
  createdAt: CREATED_AT - 60_000,
  resolvedAt: null,
  revision: 1,
  evidence: [],
}

const REJECTED: MyReport = {
  id: 'report_rejected',
  targetPlayerName: 'Player_1',
  category: 'grief',
  description: '在出生点周围恶意放置方块，堵住了公共通道。',
  linkUrl: 'https://legacy.example/clip',
  status: 'rejected',
  banId: null,
  resolutionMessage: '经核实，本次举报已驳回。',
  createdAt: CREATED_AT,
  resolvedAt: RESOLVED_AT,
  revision: 2,
  evidence: [EVIDENCE],
}

const BANNED: MyReport = {
  id: 'report_banned',
  targetPlayerName: 'Player_9',
  category: 'steal',
  description: '趁其他玩家不在线时拿走箱子内的全部物品。',
  linkUrl: null,
  status: 'banned',
  banId: 'ban_9',
  resolutionMessage: '经核查，被举报账号已被封禁。',
  createdAt: CREATED_AT - 3_600_000,
  resolvedAt: RESOLVED_AT,
  revision: 2,
  evidence: [],
}

interface BackendState {
  details: Map<string, MyReport>
  pages: Map<number, string[]>
  total: number
  failList: boolean
  failDetailIds: Set<string>
}

function createBackend(): BackendState {
  return {
    details: new Map<string, MyReport>([
      ['report_rejected', REJECTED],
      ['report_pending', PENDING],
      ['report_banned', BANNED],
    ]),
    pages: new Map<number, string[]>([[1, ['report_rejected', 'report_pending']]]),
    total: 2,
    failList: false,
    failDetailIds: new Set<string>(),
  }
}

/** 与真实后端一致：列表接口返回的 MyReport 不带附件，附件只在详情里出现。 */
function stripEvidence(report: MyReport): MyReport {
  return { ...report, evidence: [] }
}

function installApi(backend: BackendState): void {
  getMock.mockImplementation(async (url: string) => {
    const [path, query = ''] = url.split('?')
    if (path === '/me/reports') {
      if (backend.failList) throw { code: 'NETWORK_ERROR' }
      const params = new URLSearchParams(query)
      const pageNumber = Number(params.get('page') ?? '1')
      const ids = backend.pages.get(pageNumber) ?? []
      return {
        items: ids.map((id) => stripEvidence(backend.details.get(id)!)),
        total: backend.total,
        page: pageNumber,
        limit: 20,
      }
    }
    const match = /^\/me\/reports\/(.+)$/.exec(path ?? '')
    if (match) {
      const id = decodeURIComponent(match[1]!)
      if (backend.failDetailIds.has(id)) throw { code: 'REPORT_NOT_FOUND' }
      const report = backend.details.get(id)
      if (!report) throw { code: 'REPORT_NOT_FOUND' }
      return report
    }
    throw new Error(`Unexpected API request: ${url}`)
  })
}

const mounted: Array<{ unmount: () => void }> = []
let createdBlobSeq = 0

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) await flushPromises()
}

async function mountAt(path = '/me/reports') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/me/reports', component: { template: '<div />' } },
      { path: '/report', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(MyReportsView, {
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
  mediaGetMock.mockResolvedValue(new Blob(['image'], { type: 'image/webp' }))
})

afterEach(() => {
  while (mounted.length > 0) mounted.pop()!.unmount()
  getMock.mockReset()
  mediaGetMock.mockReset()
  revokeMock.mockReset()
  toastErrorMock.mockReset()
})

describe('我的举报（/me/reports）', () => {
  it('加载真实列表与记录总数，自动打开第一条记录并从详情加载附件预览', async () => {
    const backend = createBackend()
    installApi(backend)
    const { wrapper, router } = await mountAt()

    expect(getMock).toHaveBeenCalledWith('/me/reports?page=1&limit=20')
    expect(getMock).toHaveBeenCalledWith('/me/reports/report_rejected')
    expect(getMock).not.toHaveBeenCalledWith('/me/reports/report_pending')
    expect(router.currentRoute.value.query.id).toBe('report_rejected')

    expect(wrapper.find('h1').text()).toContain('我的举报')
    expect(wrapper.find('.report-mine__intro .report-eyebrow').text()).toBe('MY REPORTS / RECORD BOOK')
    expect(wrapper.find('.report-mine__lead').text().length).toBeGreaterThan(10)

    const cases = wrapper.findAll('.report-mine-case')
    expect(cases).toHaveLength(2)
    expect(cases[0]!.classes()).toContain('is-active')
    expect(cases[0]!.attributes('aria-pressed')).toBe('true')
    expect(cases[0]!.attributes('data-record-id')).toBe('report_rejected')
    expect(cases[0]!.find('.report-mine-case__target').text()).toBe('Player_1')
    expect(cases[0]!.find('.report-badge').text()).toBe('已驳回')
    expect(cases[0]!.text()).toContain('破坏建筑')
    expect(cases[0]!.text()).toContain('在出生点周围恶意放置方块')
    expect(cases[0]!.text()).not.toContain('附件')
    expect(cases[1]!.classes()).not.toContain('is-active')
    expect(cases[1]!.find('.report-badge').text()).toBe('处理中')
    expect(cases[1]!.find('.report-mine-case__target').text()).toBe('MossyLantern')
    expect(wrapper.find('.report-mine__list-count').text()).toBe('2')
    expect(wrapper.find('.report-mine__pager').text()).toContain('共 2 条记录')
    expect(wrapper.find('.report-mine__pager-actions').exists()).toBe(false)

    const detail = wrapper.find('[data-test="my-report-detail"]')
    expect(detail.exists()).toBe(true)
    expect(detail.attributes('data-status')).toBe('rejected')
    expect(detail.find('.report-mine-detail__target').text()).toBe('Player_1')
    expect(detail.find('.report-mine-detail__id code').text()).toBe('report_rejected')
    expect(detail.find('.report-mine-detail__desc').text()).toBe(REJECTED.description)
    expect(detail.find('[data-test="my-report-outcome"]').text()).toBe('经核实，本次举报已驳回。')
    const legacy = detail.find('[data-test="my-report-legacy-link"]')
    expect(legacy.exists()).toBe(true)
    expect(legacy.text()).toBe('这条举报来自旧版表单，曾附带外部链接；该链接现已停用，不再提供打开。')
    expect(detail.findAll('a')).toHaveLength(0)
    expect(wrapper.text()).not.toContain('legacy.example')
    expect(wrapper.text()).not.toContain('https://')

    expect(mediaGetMock).toHaveBeenCalledWith('/media/report-evidence/rev_1', { responseType: 'blob' })
    expect(detail.find('.report-evidence__image').attributes('src')).toBe('blob:mock-1')
    expect(detail.find('.report-evidence__filename').text()).toBe('shot.webp')
    expect(detail.find('.report-evidence__caption').text()).toContain('1 / 1')
    expect(toastErrorMock).not.toHaveBeenCalled()

    wrapper.unmount()
    mounted.pop()
    expect(revokeMock).toHaveBeenCalledWith('blob:mock-1')
  })

  it('切换记录：释放旧预览、支持移动端详情返回，并可刷新进度回写真实状态', async () => {
    const backend = createBackend()
    installApi(backend)
    const { wrapper, router } = await mountAt()
    expect(wrapper.find('.report-evidence__image').attributes('src')).toBe('blob:mock-1')

    await wrapper.findAll('.report-mine-case')[1]!.trigger('click')
    await settle()

    expect(router.currentRoute.value.query.id).toBe('report_pending')
    expect(getMock).toHaveBeenCalledWith('/me/reports/report_pending')
    expect(revokeMock).toHaveBeenCalledWith('blob:mock-1')
    expect(wrapper.findAll('.report-mine-case')[1]!.classes()).toContain('is-active')
    expect(wrapper.findAll('.report-mine-case')[0]!.classes()).not.toContain('is-active')

    let detail = wrapper.find('[data-test="my-report-detail"]')
    expect(detail.attributes('data-status')).toBe('pending')
    expect(detail.find('.report-mine-detail__target').text()).toBe('MossyLantern')
    expect(detail.find('.report-mine-case__target').exists()).toBe(false)
    expect(detail.find('.report-mine-outcome--pending').text()).toContain('正在处理中')
    expect(detail.find('[data-test="my-report-outcome"]').exists()).toBe(false)
    expect(detail.find('.report-evidence__image').exists()).toBe(false)
    expect(detail.find('.report-mine-detail__no-evidence').text()).toBe('这条举报没有附件')
    expect(detail.find('[data-test="my-report-legacy-link"]').exists()).toBe(false)
    expect(detail.findAll('.report-mine-timeline__step')[1]!.classes()).toContain('is-current')

    // 移动端：选择记录进入详情面板，返回按钮回到列表。
    expect(wrapper.find('.report-mine__list').classes()).toContain('is-mobile-hidden')
    expect(wrapper.find('.report-mine__detail').classes()).toContain('is-mobile-open')
    await wrapper.find('[data-test="my-report-back"]').trigger('click')
    expect(wrapper.find('.report-mine__list').classes()).not.toContain('is-mobile-hidden')
    expect(wrapper.find('.report-mine__detail').classes()).not.toContain('is-mobile-open')
    expect(wrapper.find('[data-test="my-report-back"]').exists()).toBe(false)
    expect(router.currentRoute.value.query.id).toBe('report_pending')

    // 管理组结案后，点「刷新进度」应回写真实状态到详情与列表。
    backend.details.set('report_pending', {
      ...PENDING,
      status: 'banned',
      banId: 'ban_9',
      resolutionMessage: '经核查，被举报账号已被封禁。',
      resolvedAt: RESOLVED_AT,
    })
    await wrapper.find('[data-test="my-report-refresh"]').trigger('click')
    await settle()

    detail = wrapper.find('[data-test="my-report-detail"]')
    expect(detail.attributes('data-status')).toBe('banned')
    expect(detail.find('[data-test="my-report-outcome"]').text()).toBe('经核查，被举报账号已被封禁。')
    expect(detail.find('.report-mine-outcome--pending').exists()).toBe(false)
    expect(wrapper.findAll('.report-mine-case')[1]!.find('.report-badge').text()).toBe('已封禁')
    expect(wrapper.find('.report-mine-case.is-active').attributes('data-record-id')).toBe('report_pending')
    expect(
      getMock.mock.calls.filter((call) => call[0] === '/me/reports?page=1&limit=20'),
    ).toHaveLength(2)
    expect(
      getMock.mock.calls.filter((call) => call[0] === '/me/reports/report_pending'),
    ).toHaveLength(2)
    expect(wrapper.find('[data-test="my-report-refresh"]').attributes('disabled')).toBeUndefined()
    expect(toastErrorMock).not.toHaveBeenCalled()

    // 刷新失败不清空已有记录，只提示错误。
    backend.failDetailIds.add('report_pending')
    await wrapper.find('[data-test="my-report-refresh"]').trigger('click')
    await settle()
    expect(toastErrorMock).toHaveBeenCalledWith('该举报不存在或已被移除')
    expect(wrapper.find('[data-test="my-report-detail"]').attributes('data-status')).toBe('banned')
    expect(wrapper.find('[data-test="my-report-refresh"]').attributes('disabled')).toBeUndefined()
  })

  it('分页：翻页清空旧选择并自动打开新页第一条，上一页/下一页与 URL 同步', async () => {
    const backend = createBackend()
    backend.total = 25
    backend.pages.set(2, ['report_banned'])
    installApi(backend)
    const { wrapper, router } = await mountAt()

    expect(wrapper.find('.report-mine__list-count').text()).toBe('25')
    expect(wrapper.find('.report-mine__pager').text()).toContain('共 25 条记录')
    expect(wrapper.find('.report-mine__page-num').text()).toContain('第 1 / 2 页')
    const prev = () => wrapper.find('[aria-label="上一页"]')
    const next = () => wrapper.find('[aria-label="下一页"]')
    expect(prev().attributes('disabled')).toBeDefined()
    expect(next().attributes('disabled')).toBeUndefined()

    await next().trigger('click')
    await settle()

    expect(router.currentRoute.value.query.page).toBe('2')
    expect(router.currentRoute.value.query.id).toBe('report_banned')
    expect(getMock).toHaveBeenCalledWith('/me/reports?page=2&limit=20')
    expect(getMock).toHaveBeenCalledWith('/me/reports/report_banned')
    expect(revokeMock).toHaveBeenCalledWith('blob:mock-1')
    expect(wrapper.findAll('.report-mine-case')).toHaveLength(1)
    expect(wrapper.find('.report-mine-case.is-active').attributes('data-record-id')).toBe('report_banned')
    expect(wrapper.find('[data-test="my-report-detail"]').attributes('data-status')).toBe('banned')
    expect(prev().attributes('disabled')).toBeUndefined()
    expect(next().attributes('disabled')).toBeDefined()

    await prev().trigger('click')
    await settle()

    expect(router.currentRoute.value.query.page).toBeUndefined()
    expect(router.currentRoute.value.query.id).toBe('report_rejected')
    expect(getMock).toHaveBeenCalledWith('/me/reports?page=1&limit=20')
    expect(wrapper.findAll('.report-mine-case')).toHaveLength(2)
    expect(wrapper.find('[data-test="my-report-detail"]').attributes('data-status')).toBe('rejected')
  })

  it('URL 页码越界时回到最后一页，而不是显示空列表', async () => {
    const backend = createBackend()
    backend.total = 25
    backend.pages.set(2, ['report_banned'])
    installApi(backend)
    const { wrapper, router } = await mountAt('/me/reports?page=9')

    expect(getMock).toHaveBeenCalledWith('/me/reports?page=9&limit=20')
    expect(getMock).toHaveBeenCalledWith('/me/reports?page=2&limit=20')
    expect(router.currentRoute.value.query.page).toBe('2')
    expect(router.currentRoute.value.query.id).toBe('report_banned')
    expect(wrapper.find('[data-test="my-report-empty"]').exists()).toBe(false)
    expect(wrapper.findAll('.report-mine-case')).toHaveLength(1)
    expect(wrapper.find('.report-mine__page-num').text()).toContain('第 2 / 2 页')
    expect(wrapper.find('[data-test="my-report-detail"]').attributes('data-status')).toBe('banned')
  })

  it('没有举报记录时显示空态与去提交的入口，不请求详情或附件', async () => {
    const backend = createBackend()
    backend.total = 0
    backend.pages.clear()
    installApi(backend)
    const { wrapper } = await mountAt()

    expect(getMock).toHaveBeenCalledTimes(1)
    expect(getMock).toHaveBeenCalledWith('/me/reports?page=1&limit=20')
    expect(mediaGetMock).not.toHaveBeenCalled()
    expect(wrapper.find('.report-mine__layout').exists()).toBe(false)
    expect(wrapper.find('.report-mine__detail').exists()).toBe(false)
    const empty = wrapper.find('[data-test="my-report-empty"]')
    expect(empty.exists()).toBe(true)
    expect(empty.find('.report-mine__empty-title').text()).toBe('还没有提交过举报')
    expect(empty.text()).toContain('社区管理组会跟进处理')
    expect(empty.find('a.report-btn').attributes('href')).toBe('/report')
    expect(empty.find('a.report-btn').text()).toBe('去提交第一条举报')
  })

  it('列表与详情失败都能重试恢复，并按 error.code 映射文案', async () => {
    const backend = createBackend()
    backend.failList = true
    installApi(backend)
    const { wrapper, router } = await mountAt()

    const listError = wrapper.find('[data-test="my-report-list-error"]')
    expect(listError.exists()).toBe(true)
    expect(listError.text()).toContain('网络异常，请检查网络连接后重试')
    expect(listError.find('button').text()).toBe('重试')
    expect(getMock).not.toHaveBeenCalledWith('/me/reports/report_rejected')

    backend.failList = false
    await listError.find('button').trigger('click')
    await settle()

    expect(wrapper.find('[data-test="my-report-list-error"]').exists()).toBe(false)
    expect(wrapper.findAll('.report-mine-case')).toHaveLength(2)
    expect(wrapper.find('[data-test="my-report-detail"]').attributes('data-status')).toBe('rejected')

    backend.failDetailIds.add('report_pending')
    await wrapper.findAll('.report-mine-case')[1]!.trigger('click')
    await settle()

    const detailError = wrapper.find('[data-test="my-report-detail-error"]')
    expect(detailError.exists()).toBe(true)
    expect(detailError.text()).toContain('该举报不存在或已被移除')
    expect(wrapper.findAll('.report-mine-case')).toHaveLength(2)
    expect(router.currentRoute.value.query.id).toBe('report_pending')

    backend.failDetailIds.delete('report_pending')
    await detailError.find('button').trigger('click')
    await settle()

    expect(wrapper.find('[data-test="my-report-detail-error"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="my-report-detail"]').attributes('data-status')).toBe('pending')
    expect(wrapper.find('.report-mine-detail__target').text()).toBe('MossyLantern')
  })
})
