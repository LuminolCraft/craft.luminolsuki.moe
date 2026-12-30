import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TicketPortal from './TicketPortal.vue'
import { useToastStore } from '@/stores/toast'
import { useAuthStore } from '@/stores/auth'
import { useAuthorizationStore } from '@/stores/authorization'
import type { User } from '@/types/auth'
import type { CreateTicketInput, TicketDetailView, TicketPageView } from '@/lib/tickets'
import zh from '@/i18n/locales/zh'
import { makeDetail, makeSummary } from './ticketTestUtils'

const { listMyTicketsMock, createTicketMock, pushMock } = vi.hoisted(() => ({
  listMyTicketsMock: vi.fn(),
  createTicketMock: vi.fn(),
  pushMock: vi.fn(),
}))

vi.mock('vue-router', () => ({ useRouter: () => ({ push: pushMock }) }))
vi.mock('@/lib/tickets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/tickets')>()
  return {
    ...actual,
    listMyTickets: listMyTicketsMock,
    createTicket: createTicketMock,
  }
})

const RequestEntryStub = defineComponent({
  name: 'TicketRequestEntry',
  props: ['variant', 'open'],
  emits: ['start'],
  template:
    '<button class="ticket-request-entry" type="button" data-treatment="signal" @click="$emit(\'start\', { x: 120, y: 80 })">打开请求草稿</button>',
})

const RequestOverlayStub = defineComponent({
  name: 'TicketRequestOverlay',
  props: ['open', 'origin', 'submitting', 'submitError', 'createdTicketId'],
  emits: ['submit', 'close', 'done'],
  template: `
    <div v-if="open" class="ticket-request-overlay-stub" :data-origin-x="origin?.x">
      <span class="overlay-error">{{ submitError }}</span>
      <span class="overlay-created">{{ createdTicketId }}</span>
      <button class="overlay-submit" type="button" @click="$emit('submit', { module: 'vanilla', subject: '请求测试', content: '测试描述', attachmentIds: ['tatt_1'] })">完成请求</button>
      <button v-if="createdTicketId" class="overlay-done" type="button" @click="$emit('done', createdTicketId)">返回工单</button>
    </div>
  `,
})

function page(items = [makeSummary()], total = items.length, pageNo = 1): TicketPageView {
  return { items, total, page: pageNo, limit: 20 }
}

function mountPortal(roles: string[] = []) {
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  const authz = useAuthorizationStore(pinia)
  authz.roles = roles
  auth.me = {
    id: 'user_seeduser001',
    username: 'SeedUser1',
    email: 'seed.user1@outlook.com',
    emailVerified: true,
    avatarKey: null,
    birthday: null,
    birthdaySelfEdited: false,
  } satisfies User
  const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })
  const wrapper = mount(TicketPortal, {
    props: { variant: 'modules' },
    global: {
      plugins: [pinia, i18n],
      stubs: {
        TicketRequestEntry: RequestEntryStub,
        TicketRequestOverlay: RequestOverlayStub,
        GlareHover: { template: '<div><slot /></div>' },
        RouterLink: { props: ['to'], template: '<a :data-to="to"><slot /></a>' },
      },
    },
  })
  return { wrapper, pinia }
}

beforeEach(() => {
  vi.resetAllMocks()
  listMyTicketsMock.mockResolvedValue(page())
})

describe('TicketPortal real personal list', () => {
  it('always loads the personal endpoint and renders server summaries', async () => {
    listMyTicketsMock.mockResolvedValue(
      page(
        [
          makeSummary({ id: 'ticket_1', ticketNo: 'TK-1', subject: '进入纯净服时连接超时', status: 'unassigned' }),
          makeSummary({ id: 'ticket_2', ticketNo: 'TK-2', subject: '大厅传送门异常', status: 'waiting_user' }),
        ],
        2,
      ),
    )
    const { wrapper } = mountPortal()
    await flushPromises()

    expect(listMyTicketsMock).toHaveBeenCalledWith({ page: 1, limit: 20 })
    expect(wrapper.find('.ticket-portal__page-head h1').text()).toBe('我的工单')
    expect(wrapper.find('.ticket-portal__cta').attributes('data-treatment')).toBe('signal')
    expect(wrapper.findAll('.ticket-portal__row')).toHaveLength(2)
    expect(wrapper.text()).toContain('进入纯净服时连接超时')
    expect(wrapper.text()).toContain('大厅传送门异常')
    expect(wrapper.find('.ticket-portal__summary').text()).toContain('共 2 张工单')
    expect(wrapper.find('.ticket-portal__summary').text()).toContain('本页 2 张未关闭')
    expect(wrapper.find('.ticket-portal__layout').text()).not.toContain('处理组会收到邮件提醒')
    expect(wrapper.find('.ticket-portal__queue-entry').exists()).toBe(false)
  })

  it('shows a handling-queue entry for admins and ticket group roles', async () => {
    const { wrapper } = mountPortal(['admin'])
    await flushPromises()

    expect(wrapper.find('.ticket-portal__queue-entry').text()).toContain('其他玩家提交的新工单不会出现在“我的工单”')
    expect(wrapper.find('[data-to="/tickets/manage"]').exists()).toBe(true)
  })

  it('does not show the handling-queue entry to ordinary players or plain staff', async () => {
    for (const roles of [['user'], ['staff']]) {
      const { wrapper } = mountPortal(roles)
      await flushPromises()
      expect(wrapper.find('.ticket-portal__queue-entry').exists()).toBe(false)
    }
  })

  it('sends status/module filters and pagination to the API instead of filtering local fixtures', async () => {
    listMyTicketsMock.mockResolvedValue(page([makeSummary()], 45))
    const { wrapper } = mountPortal()
    await flushPromises()

    await wrapper.findAll('select')[0]!.setValue('resolved')
    await flushPromises()
    expect(listMyTicketsMock).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
      status: 'resolved',
    })

    await wrapper.findAll('select')[1]!.setValue('website')
    await flushPromises()
    expect(listMyTicketsMock).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
      status: 'resolved',
      module: 'website',
    })

    await wrapper.findAll('.ticket-portal__pager button')[1]!.trigger('click')
    await flushPromises()
    expect(listMyTicketsMock).toHaveBeenLastCalledWith({
      page: 2,
      limit: 20,
      status: 'resolved',
      module: 'website',
    })
  })

  it('shows the real load error and retries the same query', async () => {
    listMyTicketsMock
      .mockRejectedValueOnce({ code: 'TICKET_NOT_FOUND' })
      .mockResolvedValueOnce(page([makeSummary()], 1))
    const { wrapper } = mountPortal()
    await flushPromises()

    expect(wrapper.find('.ticket-ui__empty').text()).toContain('工单不存在、已清理')
    await wrapper.find('.ticket-ui__empty button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.ticket-portal__row')).toHaveLength(1)
  })

  it('does not close or show success until the create API resolves, then navigates on done', async () => {
    let resolveCreate!: (value: TicketDetailView) => void
    createTicketMock.mockImplementation(
      () => new Promise<TicketDetailView>((resolve) => (resolveCreate = resolve)),
    )
    const { wrapper, pinia } = mountPortal()
    await flushPromises()

    await wrapper.find('.ticket-request-entry').trigger('click')
    expect(wrapper.find('.ticket-request-overlay-stub').exists()).toBe(true)
    expect(wrapper.find('.ticket-request-overlay-stub').attributes('data-origin-x')).toBe('120')

    await wrapper.find('.overlay-submit').trigger('click')
    expect(createTicketMock).toHaveBeenCalledWith({
      module: 'vanilla',
      subject: '请求测试',
      content: '测试描述',
      attachmentIds: ['tatt_1'],
    } satisfies CreateTicketInput)
    expect(wrapper.find('.overlay-created').text()).toBe('')
    expect(wrapper.find('.overlay-done').exists()).toBe(false)
    expect(pushMock).not.toHaveBeenCalled()
    expect(useToastStore(pinia).items).toHaveLength(0)

    resolveCreate(makeDetail({ id: 'ticket_9' }))
    await flushPromises()
    expect(wrapper.find('.overlay-created').text()).toBe('ticket_9')
    expect(useToastStore(pinia).items[0]?.title).toBe('工单已创建')

    await wrapper.find('.overlay-done').trigger('click')
    expect(pushMock).toHaveBeenCalledWith({
      name: 'TicketDetail',
      params: { id: 'ticket_9' },
    })
  })

  it('passes the real submission error back to the form and keeps it open', async () => {
    createTicketMock.mockRejectedValue({ code: 'TICKET_ATTACHMENT_INVALID' })
    const { wrapper } = mountPortal()
    await flushPromises()

    await wrapper.find('.ticket-request-entry').trigger('click')
    await wrapper.find('.overlay-submit').trigger('click')
    await flushPromises()

    expect(wrapper.find('.ticket-request-overlay-stub').exists()).toBe(true)
    expect(wrapper.find('.overlay-error').text()).toContain('所选附件已失效')
    expect(wrapper.find('.overlay-created').text()).toBe('')
    expect(pushMock).not.toHaveBeenCalled()
  })
})
