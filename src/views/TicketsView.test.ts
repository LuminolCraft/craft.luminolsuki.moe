import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import TicketsView from './TicketsView.vue'

const hoisted = vi.hoisted(() => ({
  push: vi.fn(),
  route: { name: 'Tickets', params: {} as Record<string, string> },
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: hoisted.push }),
  useRoute: () => hoisted.route,
}))

const PortalStub = defineComponent({
  name: 'TicketPortal',
  props: { variant: String },
  emits: ['open-detail'],
  template:
    '<button class="stub-portal" :data-variant="variant" @click="$emit(\'open-detail\', \'ticket_0001\')">我的工单</button>',
})
const QueueStub = defineComponent({
  name: 'TicketQueue',
  props: { variant: String },
  emits: ['open-detail'],
  template:
    '<button class="stub-queue" :data-variant="variant" @click="$emit(\'open-detail\', \'ticket_manage_1\')">队列</button>',
})
const DetailStub = defineComponent({
  name: 'TicketDetail',
  props: ['variant', 'ticketId', 'perspective'],
  template: '<div class="stub-detail" :data-variant="variant" :data-ticket="ticketId" :data-perspective="perspective" />',
})

const mounted: ReturnType<typeof mount>[] = []

function mountPage() {
  const wrapper = mount(TicketsView, {
    global: {
      stubs: {
        TicketPortal: PortalStub,
        TicketQueue: QueueStub,
        TicketDetail: DetailStub,
      },
    },
  })
  mounted.push(wrapper)
  return wrapper
}

beforeEach(() => {
  hoisted.push.mockReset()
  hoisted.route = { name: 'Tickets', params: {} }
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('TicketsView route-to-perspective mapping', () => {
  it('renders the personal portal and navigates to the personal detail route', async () => {
    const wrapper = mountPage()
    expect(wrapper.find('.stub-portal').attributes('data-variant')).toBe('modules')
    await wrapper.find('.stub-portal').trigger('click')
    expect(hoisted.push).toHaveBeenCalledWith({
      name: 'TicketDetail',
      params: { id: 'ticket_0001' },
    })
  })

  it('uses the reporter perspective only for the personal detail route', async () => {
    hoisted.route = { name: 'TicketDetail', params: { id: 'ticket_1' } }
    const wrapper = mountPage()
    const detail = wrapper.find('.stub-detail')
    expect(detail.attributes('data-ticket')).toBe('ticket_1')
    expect(detail.attributes('data-perspective')).toBe('reporter')
  })

  it('renders the handling queue with the shared ticket theme shell', async () => {
    hoisted.route = { name: 'TicketManage', params: {} }
    const wrapper = mountPage()
    expect(wrapper.find('.stub-queue').exists()).toBe(true)
    expect(wrapper.find('.tickets-page').exists()).toBe(true)
    await wrapper.find('.stub-queue').trigger('click')
    expect(hoisted.push).toHaveBeenCalledWith({
      name: 'TicketManageDetail',
      params: { id: 'ticket_manage_1' },
    })
  })

  it('uses the staff perspective for the management detail route', async () => {
    hoisted.route = { name: 'TicketManageDetail', params: { id: 'ticket_staff_1' } }
    const wrapper = mountPage()
    const detail = wrapper.find('.stub-detail')
    expect(detail.attributes('data-ticket')).toBe('ticket_staff_1')
    expect(detail.attributes('data-perspective')).toBe('staff')
  })
})
