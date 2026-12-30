import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TicketDetail from './TicketDetail.vue'
import { useToastStore } from '@/stores/toast'
import { useAuthStore } from '@/stores/auth'
import { useAuthorizationStore } from '@/stores/authorization'
import type { User } from '@/types/auth'
import type {
  AssignTicketInput,
  TicketPerspective,
  TicketStatusUpdateTarget,
} from '@/lib/tickets'
import zh from '@/i18n/locales/zh'
import { makeDetail, makeMessage } from './ticketTestUtils'

const {
  getMyTicketMock,
  getQueueTicketMock,
  sendMyTicketMessageMock,
  sendStaffTicketMessageMock,
  confirmMyTicketMock,
  reopenMyTicketMock,
  claimTicketMock,
  releaseTicketClaimMock,
  updateTicketStatusMock,
  assignTicketMock,
  listAssignableUsersMock,
} = vi.hoisted(() => ({
  getMyTicketMock: vi.fn(),
  getQueueTicketMock: vi.fn(),
  sendMyTicketMessageMock: vi.fn(),
  sendStaffTicketMessageMock: vi.fn(),
  confirmMyTicketMock: vi.fn(),
  reopenMyTicketMock: vi.fn(),
  claimTicketMock: vi.fn(),
  releaseTicketClaimMock: vi.fn(),
  updateTicketStatusMock: vi.fn(),
  assignTicketMock: vi.fn(),
  listAssignableUsersMock: vi.fn(),
}))

vi.mock('@/lib/tickets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/tickets')>()
  return {
    ...actual,
    getMyTicket: getMyTicketMock,
    getQueueTicket: getQueueTicketMock,
    sendMyTicketMessage: sendMyTicketMessageMock,
    sendStaffTicketMessage: sendStaffTicketMessageMock,
    confirmMyTicket: confirmMyTicketMock,
    reopenMyTicket: reopenMyTicketMock,
    claimTicket: claimTicketMock,
    releaseTicketClaim: releaseTicketClaimMock,
    updateTicketStatus: updateTicketStatusMock,
    assignTicket: assignTicketMock,
    listTicketAssignableUsers: listAssignableUsersMock,
  }
})

const mounted: ReturnType<typeof mount>[] = []

const HoldButtonStub = defineComponent({
  name: 'HoldButton',
  props: ['label', 'done', 'disabled'],
  emits: ['hold'],
  template: '<button class="hold-stub" type="button" :disabled="disabled" @click="$emit(\'hold\')">{{ label }}</button>',
})

const GalleryStub = defineComponent({
  name: 'TicketAttachmentGallery',
  props: ['attachments', 'compact'],
  template:
    '<div v-if="attachments.length" class="gallery-stub">{{ attachments.map((a) => a.fileName).join("|") }}</div>',
})

const PickerStub = defineComponent({
  name: 'TicketAttachmentPicker',
  props: ['modelValue', 'disabled'],
  emits: ['update:modelValue', 'update:busy'],
  template:
    '<div class="picker-stub"><button class="picker-attach" type="button" @click="$emit(\'update:modelValue\', [{ id: \'tatt_9\', fileName: \'reply.webp\', mimeType: \'image/webp\', byteSize: 10, width: 10, height: 10, createdAt: 1 }])">attach</button></div>',
})

const AssignmentStub = defineComponent({
  name: 'TicketAssignmentPanel',
  props: ['ticket', 'busy'],
  emits: ['submit'],
  template:
    '<button class="assignment-submit" type="button" @click="$emit(\'submit\', { responsibleGroup: \'lobby\', assigneeId: \'user_staff2\' })">assign</button>',
})

interface MountOptions {
  perspective?: TicketPerspective
  ticketId?: string
  user?: { id: string; username: string }
  roles?: string[]
}

function mountDetail(options: MountOptions = {}) {
  const perspective = options.perspective ?? 'reporter'
  const ticketId = options.ticketId ?? 'ticket_1'
  const user = options.user ?? { id: 'user_seeduser001', username: 'SeedUser1' }
  const roles = options.roles ?? ['user']
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  auth.me = {
    id: user.id,
    username: user.username,
    email: 'test@example.com',
    emailVerified: true,
    avatarKey: null,
    birthday: null,
    birthdaySelfEdited: false,
  } satisfies User
  useAuthorizationStore(pinia).roles = roles
  const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })
  const wrapper = mount(TicketDetail, {
    attachTo: document.body,
    props: { variant: 'modules', ticketId, perspective },
    global: {
      plugins: [pinia, i18n],
      stubs: {
        BorderGlow: { template: '<div><slot /></div>' },
        StarBorder: { template: '<div><slot /></div>' },
        CountUp: true,
        HoldButton: HoldButtonStub,
        PixelTransition: true,
        SplitFlapText: true,
        TicketAttachmentGallery: GalleryStub,
        TicketAttachmentPicker: PickerStub,
        TicketAssignmentPanel: AssignmentStub,
        RouterLink: { props: ['to'], template: '<a :data-to="to"><slot /></a>' },
      },
    },
  })
  mounted.push(wrapper)
  return { wrapper, pinia }
}

const PUBLIC_MESSAGE = makeMessage({ id: 'm_pub', body: '公开回复：请补充客户端版本。' })
const INTERNAL_MESSAGE = makeMessage({
  id: 'm_int',
  kind: 'internal',
  body: '内部备注：入口节点端口映射异常。',
})
const SYSTEM_MESSAGE = makeMessage({
  id: 'm_sys',
  kind: 'system',
  authorKind: 'system',
  authorId: null,
  authorUsername: null,
  body: 'SeedTicket 认领了工单',
  eventType: 'claimed',
  metadata: { assigneeId: 'user_staff' },
})

beforeEach(() => {
  vi.resetAllMocks()
  listAssignableUsersMock.mockResolvedValue([{ id: 'user_staff2', username: 'SeedTicketLobby' }])
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('TicketDetail reporter perspective', () => {
  it('loads /me only and renders a flat public timeline without thread UI', async () => {
    getMyTicketMock.mockResolvedValue(
      makeDetail({
        status: 'waiting_user',
        messages: [PUBLIC_MESSAGE, INTERNAL_MESSAGE, SYSTEM_MESSAGE],
      }),
    )
    const { wrapper } = mountDetail()
    await flushPromises()

    expect(getMyTicketMock).toHaveBeenCalledWith('ticket_1')
    expect(getQueueTicketMock).not.toHaveBeenCalled()
    expect(wrapper.find('.ticket-detail__access-role').text()).toBe('仅本人可见')
    expect(wrapper.text()).toContain('公开回复：请补充客户端版本。')
    expect(wrapper.text()).not.toContain('内部备注：入口节点端口映射异常')
    expect(wrapper.text()).not.toContain('SeedTicket 认领了工单')
    expect(wrapper.find('.ticket-detail__reply-trigger').exists()).toBe(false)
    expect(wrapper.find('.ticket-detail__inline-reply').exists()).toBe(false)
    expect(wrapper.find('.ticket-detail__reply').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('回复 @')
  })

  it('silently syncs new messages from the other party when the page becomes visible', async () => {
    getMyTicketMock
      .mockResolvedValueOnce(makeDetail({ status: 'in_progress', messages: [] }))
      .mockResolvedValueOnce(
        makeDetail({
          status: 'in_progress',
          messages: [makeMessage({ id: 'm_other', body: '对方刚刚发送的新消息' })],
        }),
      )
    const { wrapper } = mountDetail()
    await flushPromises()
    expect(getMyTicketMock).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).not.toContain('对方刚刚发送的新消息')

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()

    expect(getMyTicketMock).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('对方刚刚发送的新消息')
  })

  it('uses SSE for ticket updates, coalesces higher revisions, and ignores stale signals', async () => {
    const instances: MockEventSource[] = []
    class MockEventSource {
      static readonly CLOSED = 2
      readonly url: string
      readonly options?: EventSourceInit
      readonly listeners = new Map<string, Array<(event: Event) => void>>()
      onopen: ((event: Event) => void) | null = null
      onmessage: ((event: MessageEvent) => void) | null = null
      onerror: ((event: Event) => void) | null = null
      closed = false
      readyState = 0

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
        this.readyState = 2
      }
    }
    vi.stubGlobal('EventSource', MockEventSource)
    getMyTicketMock.mockResolvedValue(makeDetail({ revision: 1, messages: [] }))
    const { wrapper } = mountDetail()
    await flushPromises()
    expect(getMyTicketMock).toHaveBeenCalledTimes(1)
    expect(instances).toHaveLength(1)
    const source = instances[0]
    if (!source) throw new Error('expected ticket EventSource')
    expect(source.url).toContain('/api/v1/me/tickets/ticket_1/stream')
    expect(source.options?.withCredentials).toBe(true)

    source.emit('ready')
    await flushPromises()
    expect(getMyTicketMock).toHaveBeenCalledTimes(2)

    getMyTicketMock.mockResolvedValue(
      makeDetail({
        revision: 2,
        messages: [makeMessage({ id: 'm_sse', body: '对方通过 SSE 推送的新消息' })],
      }),
    )
    source.emit('ticket', {
      v: 1,
      type: 'ticket.changed',
      ticketId: 'ticket_1',
      revision: 2,
      event: 'message.created',
      occurredAt: 1,
    })
    await new Promise((resolve) => setTimeout(resolve, 120))
    await flushPromises()
    expect(getMyTicketMock).toHaveBeenCalledTimes(3)
    expect(wrapper.text()).toContain('对方通过 SSE 推送的新消息')

    // 重复/旧 revision 不再请求详情
    source.emit('ticket', {
      v: 1,
      type: 'ticket.changed',
      ticketId: 'ticket_1',
      revision: 2,
      event: 'message.created',
      occurredAt: 2,
    })
    await new Promise((resolve) => setTimeout(resolve, 120))
    await flushPromises()
    expect(getMyTicketMock).toHaveBeenCalledTimes(3)

    // 短时间多个更高 revision 只合并一次详情请求
    getMyTicketMock.mockResolvedValue(
      makeDetail({
        revision: 4,
        messages: [makeMessage({ id: 'm_sse_latest', body: '合并刷新后的最新消息' })],
      }),
    )
    source.emit('ticket', { type: 'ticket.changed', ticketId: 'ticket_1', revision: 3 })
    source.emit('ticket', { type: 'ticket.changed', ticketId: 'ticket_1', revision: 4 })
    await new Promise((resolve) => setTimeout(resolve, 120))
    await flushPromises()
    expect(getMyTicketMock).toHaveBeenCalledTimes(4)
    expect(wrapper.text()).toContain('合并刷新后的最新消息')
  })

  it('sends a reporter reply with bound attachments and applies the server response', async () => {
    const initial = makeDetail({ status: 'waiting_user' })
    const updated = makeDetail({
      status: 'in_progress',
      messages: [
        makeMessage({
          id: 'm_new',
          authorKind: 'reporter',
          authorId: 'user_seeduser001',
          authorUsername: 'SeedUser1',
          body: '补充：客户端版本 1.21.4。',
          attachments: [
            {
              id: 'tatt_9',
              fileName: 'reply.webp',
              mimeType: 'image/webp',
              byteSize: 10,
              width: 10,
              height: 10,
              createdAt: 1,
            },
          ],
        }),
      ],
    })
    getMyTicketMock.mockResolvedValue(initial)
    sendMyTicketMessageMock.mockResolvedValue(updated)
    const { wrapper, pinia } = mountDetail()
    await flushPromises()

    await wrapper.find('.ticket-detail__reply textarea').setValue('补充：客户端版本 1.21.4。')
    await wrapper.find('.picker-attach').trigger('click')
    await wrapper.find('.ticket-detail__reply').trigger('submit')
    await flushPromises()

    expect(sendMyTicketMessageMock).toHaveBeenCalledWith('ticket_1', {
      body: '补充：客户端版本 1.21.4。',
      attachmentIds: ['tatt_9'],
    })
    expect(wrapper.find('.ticket-detail__status-label').text()).toBe('处理中')
    expect(wrapper.text()).toContain('补充：客户端版本 1.21.4。')
    expect(wrapper.find('.gallery-stub').text()).toContain('reply.webp')
    expect(useToastStore(pinia).items[0]?.title).toBe('回复已发送')
    expect((wrapper.find('.ticket-detail__reply textarea').element as HTMLTextAreaElement).value).toBe('')
  })

  it('confirms a resolved ticket through the real endpoint and shows the closed response', async () => {
    const now = Date.now()
    getMyTicketMock.mockResolvedValue(
      makeDetail({
        status: 'resolved',
        resolvedAt: now - 1000,
        confirmDeadline: now + 24 * 60 * 60 * 1000,
      }),
    )
    confirmMyTicketMock.mockResolvedValue(
      makeDetail({
        status: 'closed',
        resolvedAt: now - 1000,
        confirmDeadline: now + 24 * 60 * 60 * 1000,
        closedAt: now,
        closeReason: 'user_confirmed',
      }),
    )
    const { wrapper, pinia } = mountDetail()
    await flushPromises()

    expect(wrapper.find('.hold-stub').exists()).toBe(true)
    await wrapper.find('.hold-stub').trigger('click')
    await flushPromises()

    expect(confirmMyTicketMock).toHaveBeenCalledWith('ticket_1')
    expect(wrapper.find('.ticket-detail__status-label').text()).toBe('已关闭')
    expect(useToastStore(pinia).items[0]?.title).toBe('已确认解决')
    expect(wrapper.find('.hold-stub').exists()).toBe(false)
  })

  it('reopens within the window with an optional message, and expires confirm/reopen after the deadline', async () => {
    const now = Date.now()
    getMyTicketMock.mockResolvedValue(
      makeDetail({
        status: 'resolved',
        resolvedAt: now - 1000,
        confirmDeadline: now + 24 * 60 * 60 * 1000,
      }),
    )
    reopenMyTicketMock.mockResolvedValue(makeDetail({ status: 'in_progress' }))
    const { wrapper } = mountDetail()
    await flushPromises()

    await wrapper.find('.ticket-detail__control').trigger('click')
    expect(wrapper.find('.ticket-detail__reopen').exists()).toBe(true)
    await wrapper.find('.ticket-detail__reopen textarea').setValue('仍然无法进入')
    await wrapper.find('.ticket-detail__reopen').trigger('submit')
    await flushPromises()
    expect(reopenMyTicketMock).toHaveBeenCalledWith('ticket_1', { message: '仍然无法进入' })
    expect(wrapper.find('.ticket-detail__status-label').text()).toBe('处理中')

    mounted.splice(0).forEach((item) => item.unmount())
    vi.resetAllMocks()
    getMyTicketMock.mockResolvedValue(
      makeDetail({
        status: 'resolved',
        resolvedAt: now - 100_000,
        confirmDeadline: now - 1000,
      }),
    )
    const expired = mountDetail()
    await flushPromises()
    expect(expired.wrapper.find('.hold-stub').exists()).toBe(false)
    expect(expired.wrapper.text()).not.toContain('反馈仍未解决')
    expect(expired.wrapper.find('.ticket-detail__readonly').text()).toContain('确认窗口已过期')
  })
})

describe('TicketDetail staff perspective', () => {
  it('loads the staff endpoint, shows internal/system messages, and sends internal replies with visibility', async () => {
    getQueueTicketMock.mockResolvedValue(
      makeDetail({
        status: 'in_progress',
        messages: [SYSTEM_MESSAGE, PUBLIC_MESSAGE, INTERNAL_MESSAGE],
        attachments: [
          {
            id: 'tatt_init',
            fileName: 'initial.webp',
            mimeType: 'image/webp',
            byteSize: 100,
            width: 100,
            height: 80,
            createdAt: 1,
          },
        ],
      }),
    )
    sendStaffTicketMessageMock.mockResolvedValue(
      makeDetail({
        status: 'in_progress',
        messages: [SYSTEM_MESSAGE, PUBLIC_MESSAGE, INTERNAL_MESSAGE],
        attachments: [
          {
            id: 'tatt_init',
            fileName: 'initial.webp',
            mimeType: 'image/webp',
            byteSize: 100,
            width: 100,
            height: 80,
            createdAt: 1,
          },
        ],
      }),
    )
    const { wrapper } = mountDetail({
      perspective: 'staff',
      user: { id: 'user_staff', username: 'SeedTicket' },
      roles: ['ticket_vanilla'],
    })
    await flushPromises()

    expect(getQueueTicketMock).toHaveBeenCalledWith('ticket_1')
    expect(getMyTicketMock).not.toHaveBeenCalled()
    expect(wrapper.find('.ticket-detail__access-role').text()).toBe('处理方视图')
    expect(wrapper.text()).toContain('内部备注：入口节点端口映射异常')
    expect(wrapper.text()).toContain('SeedTicket 认领了工单')
    expect(wrapper.findAll('.gallery-stub').some((item) => item.text().includes('initial.webp'))).toBe(true)
    expect(wrapper.find('.ticket-detail__reply-trigger').exists()).toBe(false)

    await wrapper.find('.ticket-detail__reply textarea').setValue('内部核对：先查入口节点。')
    const switches = wrapper.findAll('.ticket-detail__visibility-switch button')
    expect(switches.map((item) => item.text())).toEqual(['公开回复', '内部备注'])
    await switches[1]!.trigger('click')
    await wrapper.find('.picker-attach').trigger('click')
    await wrapper.find('.ticket-detail__reply').trigger('submit')
    await flushPromises()

    expect(sendStaffTicketMessageMock).toHaveBeenCalledWith('ticket_1', {
      body: '内部核对：先查入口节点。',
      visibility: 'internal',
      attachmentIds: ['tatt_9'],
    })
  })

  it('keeps same-group non-assignees read-only and hides write controls', async () => {
    getQueueTicketMock.mockResolvedValue(
      makeDetail({ status: 'in_progress', assignee: { id: 'user_staff', username: 'SeedTicket' } }),
    )
    const { wrapper } = mountDetail({
      perspective: 'staff',
      user: { id: 'user_other', username: 'SeedTicketOther' },
      roles: ['ticket_vanilla'],
    })
    await flushPromises()

    expect(wrapper.find('.ticket-detail__reply').exists()).toBe(false)
    expect(wrapper.find('.ticket-detail__status-actions').exists()).toBe(false)
    expect(wrapper.find('.ticket-detail__control--error').exists()).toBe(false)
    expect(wrapper.find('.ticket-detail__readonly').text()).toContain('不是该工单的负责人')
  })

  it('allows a real group member to claim, but an admin without the group role cannot claim and can assign instead', async () => {
    getQueueTicketMock.mockResolvedValue(
      makeDetail({ status: 'unassigned', assignee: null }),
    )
    claimTicketMock.mockResolvedValue(makeDetail({ status: 'in_progress' }))
    const claimer = mountDetail({
      perspective: 'staff',
      user: { id: 'user_staff', username: 'SeedTicket' },
      roles: ['ticket_vanilla'],
    })
    await flushPromises()

    const claimButton = claimer.wrapper.findAll('.ticket-detail__actions .ticket-ui__button--primary')[0]!
    expect(claimButton.text()).toBe('认领工单')
    await claimButton.trigger('click')
    await flushPromises()
    expect(claimTicketMock).toHaveBeenCalledWith('ticket_1')
    expect(claimer.wrapper.find('.ticket-detail__status-label').text()).toBe('处理中')
    mounted.splice(0).forEach((item) => item.unmount())

    vi.resetAllMocks()
    listAssignableUsersMock.mockResolvedValue([{ id: 'user_staff2', username: 'SeedTicketLobby' }])
    getQueueTicketMock.mockResolvedValue(makeDetail({ status: 'unassigned', assignee: null }))
    assignTicketMock.mockResolvedValue(
      makeDetail({
        status: 'in_progress',
        responsibleGroup: 'lobby',
        responsibleGroupLabel: '大厅',
        assignee: { id: 'user_staff2', username: 'SeedTicketLobby' },
      }),
    )
    const admin = mountDetail({
      perspective: 'staff',
      user: { id: 'user_admin', username: 'SeedAdmin' },
      roles: ['admin'],
    })
    await flushPromises()

    expect(admin.wrapper.findAll('.ticket-detail__actions .ticket-ui__button--primary')).toHaveLength(0)
    expect(admin.wrapper.find('.ticket-detail__claim-note').text()).toContain('认领要求实际持有当前负责组')
    const assignToggle = admin.wrapper.findAll('.ticket-detail__control').find((item) => item.text().includes('管理指派'))!
    await assignToggle.trigger('click')
    expect(admin.wrapper.find('.assignment-submit').exists()).toBe(true)
    await admin.wrapper.find('.assignment-submit').trigger('click')
    await flushPromises()

    expect(assignTicketMock).toHaveBeenCalledWith('ticket_1', {
      responsibleGroup: 'lobby',
      assigneeId: 'user_staff2',
    } satisfies AssignTicketInput)
    expect(admin.wrapper.find('.assignment-submit').exists()).toBe(false)
    expect(admin.wrapper.find('.ticket-detail__status-label').text()).toBe('处理中')
  })

  it('lets the assignee change active status, release even from resolved with confirmation, and blocks reply after resolution', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    getQueueTicketMock.mockResolvedValue(makeDetail({ status: 'in_progress' }))
    updateTicketStatusMock.mockResolvedValue(
      makeDetail({
        status: 'resolved',
        resolvedAt: 1000,
        confirmDeadline: 2000,
      }),
    )
    const { wrapper } = mountDetail({
      perspective: 'staff',
      user: { id: 'user_staff', username: 'SeedTicket' },
      roles: ['ticket_vanilla'],
    })
    await flushPromises()

    const resolvedButton = wrapper.findAll('.ticket-detail__status-button').find((item) => item.text() === '已解决')!
    await resolvedButton.trigger('click')
    await flushPromises()
    expect(updateTicketStatusMock).toHaveBeenCalledWith('ticket_1', 'resolved' satisfies TicketStatusUpdateTarget)
    expect(wrapper.find('.ticket-detail__status-label').text()).toBe('已解决')
    expect(wrapper.find('.ticket-detail__reply').exists()).toBe(false)
    expect(wrapper.find('.ticket-detail__status-actions').exists()).toBe(false)

    const releaseButton = wrapper.find('.ticket-detail__control--error')
    expect(releaseButton.exists()).toBe(true)
    releaseTicketClaimMock.mockResolvedValue(
      makeDetail({ status: 'unassigned', assignee: null }),
    )
    await releaseButton.trigger('click')
    await flushPromises()
    expect(window.confirm).toHaveBeenCalled()
    expect(releaseTicketClaimMock).toHaveBeenCalledWith('ticket_1')
    expect(wrapper.find('.ticket-detail__status-label').text()).toBe('待认领')
  })

  it('reloads authoritative detail after a 409 and keeps the error visible', async () => {
    getQueueTicketMock
      .mockResolvedValueOnce(makeDetail({ status: 'in_progress' }))
      .mockResolvedValueOnce(
        makeDetail({
          status: 'resolved',
          resolvedAt: 1000,
          confirmDeadline: 2000,
        }),
      )
    sendStaffTicketMessageMock.mockRejectedValue({ code: 'TICKET_STATE_CONFLICT' })
    const { wrapper } = mountDetail({
      perspective: 'staff',
      user: { id: 'user_staff', username: 'SeedTicket' },
      roles: ['ticket_vanilla'],
    })
    await flushPromises()

    await wrapper.find('.ticket-detail__reply textarea').setValue('这条回复会撞上状态变化')
    await wrapper.find('.ticket-detail__reply').trigger('submit')
    await flushPromises()

    expect(getQueueTicketMock).toHaveBeenCalledTimes(2)
    expect(wrapper.find('.ticket-detail__action-error').text()).toContain('状态或负责人已变化')
    expect(wrapper.find('.ticket-detail__status-label').text()).toBe('已解决')
    expect(wrapper.find('.ticket-detail__reply').exists()).toBe(false)
  })
})

it('does not render ticket data for an unavailable ticket', async () => {
  getMyTicketMock.mockRejectedValue({ code: 'TICKET_NOT_FOUND' })
  const { wrapper } = mountDetail()
  await flushPromises()

  expect(wrapper.find('.ticket-detail__denied').exists()).toBe(true)
  expect(wrapper.find('.ticket-detail__original').exists()).toBe(false)
  expect(wrapper.find('.ticket-detail__denied').text()).toContain('工单不存在')
})
