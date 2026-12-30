import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TicketQueue from './TicketQueue.vue'
import { useAuthorizationStore } from '@/stores/authorization'
import type { TicketPageView } from '@/lib/tickets'
import zh from '@/i18n/locales/zh'
import { makeSummary } from './ticketTestUtils'

const { listQueueTicketsMock } = vi.hoisted(() => ({ listQueueTicketsMock: vi.fn() }))
vi.mock('@/lib/tickets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/tickets')>()
  return { ...actual, listQueueTickets: listQueueTicketsMock }
})

const mounted: ReturnType<typeof mount>[] = []

function page(items = [makeSummary()], total = items.length): TicketPageView {
  return { items, total, page: 1, limit: 20 }
}

function mountQueue(roles: string[] = ['admin']) {
  const pinia = createPinia()
  useAuthorizationStore(pinia).roles = roles
  const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })
  const wrapper = mount(TicketQueue, {
    props: { variant: 'modules' },
    global: {
      plugins: [pinia, i18n],
      stubs: {
        CursorGrid: true,
        Crosshair: true,
        TechText: true,
        CountUp: true,
        RouterLink: { props: ['to'], template: '<a class="router-link-stub" :data-to="to"><slot /></a>' },
      },
    },
  })
  mounted.push(wrapper)
  return { wrapper }
}

beforeEach(() => {
  vi.resetAllMocks()
  listQueueTicketsMock.mockResolvedValue(
    page([makeSummary({ status: 'unassigned', assignee: null })]),
  )
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('TicketQueue real server queue', () => {
  it('loads the global queue for admins and offers the real statistics route without fake write controls', async () => {
    listQueueTicketsMock.mockResolvedValue(
      page(
        [
          makeSummary({ id: 't1', ticketNo: 'TK-1', subject: '纯净服超时', status: 'unassigned', assignee: null }),
          makeSummary({ id: 't2', ticketNo: 'TK-2', subject: '大厅异常', status: 'waiting_user', module: 'lobby', responsibleGroup: 'lobby' }),
        ],
        2,
      ),
    )
    const { wrapper } = mountQueue(['admin'])
    await flushPromises()

    expect(listQueueTicketsMock).toHaveBeenCalledWith({ page: 1, limit: 20 })
    expect(wrapper.findAll('.ticket-queue__row')).toHaveLength(2)
    expect(wrapper.findAll('.router-link-stub').map((link) => link.attributes('data-to'))).toEqual([
      '/tickets?mine=1',
      '/admin/tickets/stats',
    ])
    expect(wrapper.findAll('.ticket-queue__filters select')[2]!.findAll('option')).toHaveLength(5)
    expect(wrapper.text()).not.toContain('认领到 Ren')
    expect(wrapper.text()).not.toContain('应用到当前工单')
    expect(wrapper.find('.ticket-queue__assignment').exists()).toBe(false)
  })

  it('limits a single-group handler to that group, sends group filters, and only offers the detail route for writes', async () => {
    listQueueTicketsMock.mockResolvedValue(
      page([
        makeSummary({
          status: 'unassigned',
          assignee: null,
          responsibleGroup: 'lobby',
          responsibleGroupLabel: '大厅',
        }),
      ]),
    )
    const { wrapper } = mountQueue(['ticket_lobby'])
    await flushPromises()

    expect(wrapper.findAll('.router-link-stub').map((link) => link.attributes('data-to'))).toEqual([
      '/tickets?mine=1',
    ])
    expect(wrapper.find('.ticket-queue__quick-stat').text()).toContain('可处理组')
    const selects = wrapper.findAll('.ticket-queue__filters select')
    expect(selects[2]!.findAll('option').map((item) => item.text())).toEqual(['全部组', '大厅'])

    await selects[2]!.setValue('lobby')
    await flushPromises()
    expect(listQueueTicketsMock).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
      group: 'lobby',
    })
    expect(wrapper.find('.ticket-queue__claim-note').text()).toContain('持有该组角色')
  })

  it('sends status/module filters and pagination to the server, then emits the selected detail id', async () => {
    listQueueTicketsMock.mockResolvedValue(page([makeSummary({ id: 'ticket_1' })], 45))
    const { wrapper } = mountQueue(['owner'])
    await flushPromises()

    const selects = wrapper.findAll('.ticket-queue__filters select')
    await selects[0]!.setValue('suspended')
    await flushPromises()
    expect(listQueueTicketsMock).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
      status: 'suspended',
    })

    await selects[1]!.setValue('synthesis')
    await flushPromises()
    expect(listQueueTicketsMock).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
      status: 'suspended',
      module: 'synthesis',
    })

    const pager = wrapper.findAll('.ticket-queue__pager button')
    await pager[1]!.trigger('click')
    await flushPromises()
    expect(listQueueTicketsMock).toHaveBeenLastCalledWith({
      page: 2,
      limit: 20,
      status: 'suspended',
      module: 'synthesis',
    })

    await wrapper.find('.ticket-queue__actions button').trigger('click')
    expect(wrapper.emitted('open-detail')?.[0]).toEqual(['ticket_1'])
  })
})
