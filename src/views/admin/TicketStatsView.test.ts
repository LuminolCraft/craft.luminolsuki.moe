import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import TicketStatsView from './TicketStatsView.vue'
import zh from '@/i18n/locales/zh'
import { makeStats } from '@/components/tickets/ticketTestUtils'

const { getTicketStatsMock } = vi.hoisted(() => ({ getTicketStatsMock: vi.fn() }))
vi.mock('@/lib/tickets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/tickets')>()
  return { ...actual, getTicketStats: getTicketStatsMock }
})

function mountPage() {
  const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })
  return mount(TicketStatsView, { global: { plugins: [i18n] } })
}

beforeEach(() => {
  vi.resetAllMocks()
  getTicketStatsMock.mockResolvedValue(makeStats())
})

describe('Admin TicketStatsView', () => {
  it('loads the real stats endpoint and renders only aggregate totals and month/module buckets', async () => {
    const wrapper = mountPage()
    await flushPromises()

    expect(getTicketStatsMock).toHaveBeenCalledWith({})
    expect(wrapper.text()).toContain('工单统计')
    expect(wrapper.findAll('.ticket-stats__card')).toHaveLength(3)
    expect(wrapper.find('.ticket-stats__table').text()).toContain('2026-12')
    expect(wrapper.find('.ticket-stats__table').text()).toContain('纯净服')
    expect(wrapper.find('.ticket-stats__table').text()).toContain('5 分钟')
    expect(wrapper.find('.ticket-stats__table').text()).toContain('20 分钟')
    expect(wrapper.text()).toContain('不返回单号、用户名或处理人维度')
  })

  it('sends module and month bounds to the API and rejects a reversed range locally', async () => {
    const wrapper = mountPage()
    await flushPromises()

    const selects = wrapper.findAll('select')
    const monthInputs = wrapper.findAll('input[type="month"]')
    await selects[0]!.setValue('lobby')
    await monthInputs[0]!.setValue('2026-01')
    await monthInputs[1]!.setValue('2026-03')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(getTicketStatsMock).toHaveBeenLastCalledWith({
      module: 'lobby',
      fromMonth: '2026-01',
      toMonth: '2026-03',
    })

    getTicketStatsMock.mockClear()
    await monthInputs[0]!.setValue('2026-04')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(getTicketStatsMock).not.toHaveBeenCalled()
    expect(wrapper.find('.page-error').text()).toContain('起始月份不能晚于结束月份')
  })

  it('renders null averages as no-sample and shows the empty state', async () => {
    getTicketStatsMock.mockResolvedValue({
      totals: {
        createdCount: 0,
        firstResponseCount: 0,
        firstResponseTotalMs: 0,
        avgFirstResponseMs: null,
        closedCount: 0,
        resolutionTotalMs: 0,
        avgResolutionMs: null,
      },
      items: [],
    })
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('暂无样本')
    expect(wrapper.text()).toContain('当前筛选范围内暂无统计数据')
    expect(wrapper.find('.ticket-stats__table').exists()).toBe(false)
  })
})
