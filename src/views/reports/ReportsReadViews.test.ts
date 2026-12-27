import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import MyReportsView from './MyReportsView.vue'
import CommunityReportsView from './CommunityReportsView.vue'
import zh from '@/i18n/locales/zh'

const { getMock, postMock, mediaGetMock, authState, toastSuccessMock, toastErrorMock } = vi.hoisted(
  () => ({
    getMock: vi.fn(),
    postMock: vi.fn(),
    mediaGetMock: vi.fn(),
    authState: { canResolve: false },
    toastSuccessMock: vi.fn(),
    toastErrorMock: vi.fn(),
  }),
)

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

const STAFF_REPORT = {
  id: 'report_1',
  targetPlayerName: 'Player_1',
  category: 'cheat' as const,
  description: '测试举报内容',
  linkUrl: null,
  status: 'pending' as const,
  banId: null,
  resolutionMessage: null,
  createdAt: 1_700_000_000_000,
  resolvedAt: null,
  evidence: [],
  reporterUsername: 'reporter',
  reporterAccountDeleted: false,
  voteTally: { violation: 1, noViolation: 0 },
}

afterEach(() => {
  getMock.mockReset()
  postMock.mockReset()
  mediaGetMock.mockReset()
  toastSuccessMock.mockReset()
  toastErrorMock.mockReset()
  authState.canResolve = false
})

describe('举报只读页面', () => {
  it('我的举报加载当前用户列表并显示处理状态', async () => {
    getMock.mockResolvedValue({ items: [STAFF_REPORT], total: 1 })
    const wrapper = mount(MyReportsView, { global: { plugins: [i18n] } })
    await flushPromises()

    expect(getMock).toHaveBeenCalledWith('/me/reports?page=1&limit=20')
    expect(wrapper.find('.report-card__target').text()).toBe('Player_1')
    expect(wrapper.find('.status-badge').text()).toBe('处理中')
  })

  it('staff 可查看队列、详情和投票入口，但不会看到处置控件', async () => {
    getMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/reports?')) return { items: [STAFF_REPORT], total: 1 }
      if (url === '/reports/report_1') return STAFF_REPORT
      throw new Error(`Unexpected API request: ${url}`)
    })
    const wrapper = mount(CommunityReportsView, { global: { plugins: [i18n] } })
    await flushPromises()

    expect(wrapper.find('.row').text()).toContain('Player_1')
    await wrapper.find('.row').trigger('click')
    await flushPromises()

    expect(wrapper.find('.drawer').exists()).toBe(true)
    expect(wrapper.text()).toContain('投票')
    expect(wrapper.findAll('input[type="radio"]')).toHaveLength(0)
    expect(mediaGetMock).not.toHaveBeenCalled()
  })

  it('moderator 及以上查看待处理举报时显示处置选项', async () => {
    authState.canResolve = true
    const moderatorReport = {
      ...STAFF_REPORT,
      targetMinecraftUuid: null,
      targetMinecraftAccountId: null,
      resolutionNote: null,
      resolvedBy: null,
      votes: [],
    }
    getMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/reports?')) return { items: [STAFF_REPORT], total: 1 }
      if (url === '/reports/report_1') return moderatorReport
      throw new Error(`Unexpected API request: ${url}`)
    })
    const wrapper = mount(CommunityReportsView, { global: { plugins: [i18n] } })
    await flushPromises()
    await wrapper.find('.row').trigger('click')
    await flushPromises()

    expect(wrapper.findAll('input[type="radio"]')).toHaveLength(2)
    expect(wrapper.text()).toContain('确认处置')
  })
})
