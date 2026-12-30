import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import TicketRequestOverlay from './TicketRequestOverlay.vue'
import zh from '@/i18n/locales/zh'

const mounted: ReturnType<typeof mount>[] = []

const PickerStub = defineComponent({
  name: 'TicketAttachmentPicker',
  props: ['modelValue', 'disabled'],
  emits: ['update:modelValue', 'update:busy'],
  template: `
    <div class="picker-stub">
      <button class="picker-add" type="button" @click="$emit('update:modelValue', [{ id: 'tatt_1', fileName: 'a.webp', mimeType: 'image/webp', byteSize: 10, width: 10, height: 10, createdAt: 1 }])">add</button>
      <button class="picker-busy" type="button" @click="$emit('update:busy', true)">busy</button>
      <button class="picker-idle" type="button" @click="$emit('update:busy', false)">idle</button>
    </div>
  `,
})

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 20,
    y: 30,
    left: 20,
    top: 30,
    right: 820,
    bottom: 630,
    width: 800,
    height: 600,
    toJSON: () => ({}),
  } as DOMRect)
})

function mountOverlay(extraProps: Record<string, unknown> = {}) {
  const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })
  const wrapper = mount(TicketRequestOverlay, {
    attachTo: document.body,
    props: { open: true, origin: { x: 120, y: 80 }, ...extraProps },
    global: {
      plugins: [i18n],
      stubs: { TicketAttachmentPicker: PickerStub },
    },
  })
  mounted.push(wrapper)
  return wrapper
}

function setValue(selector: string, value: string): void {
  const input = document.body.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)
  if (!input) throw new Error(`Missing input: ${selector}`)
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function click(selector: string): void {
  const button = document.body.querySelector<HTMLButtonElement>(selector)
  if (!button) throw new Error(`Missing button: ${selector}`)
  button.click()
}

function wait(ms = 0): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function activeFlowLabel(): string | undefined {
  return document.body
    .querySelector<HTMLElement>('.ticket-request-overlay__guide .bm-item[data-active]')
    ?.textContent?.trim()
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.restoreAllMocks()
})

describe('TicketRequestOverlay controlled request flow', () => {
  it('emits a request with attachmentIds and only shows success when the parent confirms the created id', async () => {
    const wrapper = mountOverlay()
    await wait()

    const overlay = document.body.querySelector<HTMLElement>('.ticket-request-overlay')
    expect(overlay).not.toBeNull()
    expect(overlay?.style.getPropertyValue('--origin-x')).toBe('100px')
    expect(overlay?.style.getPropertyValue('--origin-y')).toBe('50px')
    expect(document.body.querySelectorAll('.ticket-request-overlay__guide .bm-item')).toHaveLength(3)
    expect(activeFlowLabel()).toBe('问题背景')

    setValue('.ticket-request-overlay__field input', '连接超时')
    setValue('.ticket-request-overlay__field textarea', '从大厅传送进入时发生连接超时。')
    click('.ticket-request-overlay__next')
    await wait(20)
    expect(activeFlowLabel()).toBe('服务归属')

    document.body.querySelector<HTMLInputElement>('input[name="ticket-request-service"][value="website"]')!.click()
    await nextTick()
    expect(document.body.querySelector('.ticket-request-overlay__review')).toBeNull()
    expect(activeFlowLabel()).toBe('服务归属')

    click('.ticket-request-overlay__next')
    await wait(20)
    expect(document.body.querySelector('.ticket-request-overlay__review')).not.toBeNull()
    click('.picker-add')
    await nextTick()
    click('.ticket-request-overlay__next')
    await nextTick()

    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      module: 'website',
      subject: '连接超时',
      content: '从大厅传送进入时发生连接超时。',
      attachmentIds: ['tatt_1'],
    })
    expect(document.body.querySelector('.ticket-request-overlay__success')).toBeNull()

    await wrapper.setProps({ createdTicketId: 'ticket_9' })
    await nextTick()
    expect(document.body.querySelector('.ticket-request-overlay__success')).not.toBeNull()
    click('.ticket-request-overlay__success button')
    expect(wrapper.emitted('done')?.[0]).toEqual(['ticket_9'])
  })

  it('keeps the real server error visible and blocks submit while uploads are still running', async () => {
    const wrapper = mountOverlay({ submitError: '服务端拒绝了这次提交' })
    await wait()

    setValue('.ticket-request-overlay__field input', '连接超时')
    setValue('.ticket-request-overlay__field textarea', '详细描述')
    click('.ticket-request-overlay__next')
    await wait(20)
    document.body.querySelector<HTMLInputElement>('input[value="vanilla"]')!.click()
    await nextTick()
    click('.ticket-request-overlay__next')
    await wait(20)

    expect(document.body.querySelector('.ticket-request-overlay__submit-error')?.textContent).toContain(
      '服务端拒绝了这次提交',
    )
    click('.picker-busy')
    await nextTick()
    expect(document.body.querySelector<HTMLButtonElement>('.ticket-request-overlay__next')?.disabled).toBe(true)
    click('.ticket-request-overlay__next')
    expect(wrapper.emitted('submit')).toBeUndefined()

    click('.picker-idle')
    await nextTick()
    expect(document.body.querySelector<HTMLButtonElement>('.ticket-request-overlay__next')?.disabled).toBe(false)
    await wrapper.setProps({ submitting: true })
    await nextTick()
    expect(document.body.querySelector<HTMLButtonElement>('.ticket-request-overlay__next')?.disabled).toBe(true)
  })

  it('keeps the right menu on the real stage when the form blocks an early jump', async () => {
    mountOverlay()
    await wait()

    document.body.querySelectorAll<HTMLButtonElement>('.ticket-request-overlay__guide .bm-item').item(1)!.click()
    await wait()
    expect(document.body.querySelector('.ticket-request-overlay__field input')).not.toBeNull()
    expect(activeFlowLabel()).toBe('问题背景')
    expect(document.body.querySelectorAll('.ticket-request-overlay__field small.is-error')).toHaveLength(2)
  })

  it('asks before discarding an unfinished request and emits close only after confirmation', async () => {
    const wrapper = mountOverlay()
    await wait()

    setValue('.ticket-request-overlay__field input', '草稿标题')
    click('.ticket-request-overlay__close')
    await nextTick()
    expect(document.body.querySelector('.ticket-request-overlay__discard')).not.toBeNull()

    click('.ticket-request-overlay__keep-editing')
    await nextTick()
    expect(document.body.querySelector('.ticket-request-overlay__discard')).toBeNull()
    expect(wrapper.emitted('close')).toBeUndefined()

    click('.ticket-request-overlay__close')
    await nextTick()
    click('.ticket-request-overlay__discard-button')
    await wait(220)
    expect(wrapper.emitted('close')?.length).toBe(1)
  })
})
