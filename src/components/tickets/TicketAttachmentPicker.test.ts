import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import TicketAttachmentPicker from './TicketAttachmentPicker.vue'
import zh from '@/i18n/locales/zh'
import type { TicketAttachmentView } from '@/lib/tickets'

const { uploadMock, deleteMock } = vi.hoisted(() => ({
  uploadMock: vi.fn(),
  deleteMock: vi.fn(),
}))

vi.mock('@/lib/tickets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/tickets')>()
  return {
    ...actual,
    uploadTicketAttachment: uploadMock,
    deleteMyTicketAttachment: deleteMock,
  }
})

const ATTACHMENT: TicketAttachmentView = {
  id: 'tatt_1',
  fileName: 'a.webp',
  mimeType: 'image/webp',
  byteSize: 10,
  width: 120,
  height: 80,
  createdAt: 1,
}

const mounted: ReturnType<typeof mount>[] = []
const createObjectUrlMock = vi.fn(() => 'blob:local-preview')
const revokeObjectUrlMock = vi.fn()

function mountPicker() {
  const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })
  const wrapper = mount(TicketAttachmentPicker, {
    props: { modelValue: [] },
    global: { plugins: [i18n] },
  })
  mounted.push(wrapper)
  return wrapper
}

async function chooseFile(wrapper: ReturnType<typeof mount>, file: File) {
  const input = wrapper.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await flushPromises()
}

beforeEach(() => {
  vi.resetAllMocks()
  createObjectUrlMock.mockReturnValue('blob:local-preview')
  const original = globalThis.URL
  vi.stubGlobal(
    'URL',
    Object.assign(original, {
      createObjectURL: createObjectUrlMock,
      revokeObjectURL: revokeObjectUrlMock,
    }),
  )
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.unstubAllGlobals()
})

describe('TicketAttachmentPicker', () => {
  it('uploads with a generated clientToken and only emits the ready server attachment', async () => {
    let resolveUpload!: (value: TicketAttachmentView) => void
    uploadMock.mockImplementation(() => new Promise((resolve) => (resolveUpload = resolve)))
    const wrapper = mountPicker()
    const file = new File(['png'], 'a.png', { type: 'image/png' })
    await chooseFile(wrapper, file)

    expect(uploadMock).toHaveBeenCalledTimes(1)
    const [sentFile, token] = uploadMock.mock.calls[0] as [File, string, AbortSignal]
    expect(sentFile).toBe(file)
    expect(token).toMatch(/^[a-f0-9]{32}$/)
    expect(wrapper.text()).toContain('安全扫描与处理中')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.text()).toContain('添加图片（1/4）')

    resolveUpload(ATTACHMENT)
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')?.slice(-1)[0]).toEqual([[ATTACHMENT]])
    expect(wrapper.text()).toContain('a.webp')
    expect(wrapper.text()).toContain('120 × 80')
  })

  it('shows real scan failures and retries the same file with the same clientToken', async () => {
    uploadMock
      .mockRejectedValueOnce({ code: 'TICKET_SCANNER_UNAVAILABLE' })
      .mockResolvedValueOnce(ATTACHMENT)
    const wrapper = mountPicker()
    await chooseFile(wrapper, new File(['png'], 'a.png', { type: 'image/png' }))

    expect(wrapper.text()).toContain('附件安全扫描暂不可用')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    const firstToken = (uploadMock.mock.calls[0] as [File, string])[1]

    await wrapper.find('.ticket-attach-picker__actions button').trigger('click')
    await flushPromises()
    const secondToken = (uploadMock.mock.calls[1] as [File, string])[1]
    expect(secondToken).toBe(firstToken)
    expect(wrapper.emitted('update:modelValue')?.slice(-1)[0]).toEqual([[ATTACHMENT]])
  })

  it('deletes a ready draft through the API and clears it locally only after success', async () => {
    uploadMock.mockResolvedValue(ATTACHMENT)
    deleteMock.mockResolvedValue({ ok: true, deleted: true })
    const wrapper = mountPicker()
    await chooseFile(wrapper, new File(['png'], 'a.png', { type: 'image/png' }))

    const removeButton = wrapper.find('.ticket-attach-picker__actions button')
    await removeButton.trigger('click')
    await flushPromises()

    expect(deleteMock).toHaveBeenCalledWith('tatt_1')
    expect(wrapper.emitted('update:modelValue')?.slice(-1)[0]).toEqual([[]])
    expect(wrapper.text()).not.toContain('a.webp')
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:local-preview')
  })

  it('limits the draft list to four files and rejects oversized originals before upload', async () => {
    uploadMock.mockResolvedValue(ATTACHMENT)
    const wrapper = mountPicker()
    const input = wrapper.find('input[type="file"]')
    const files = Array.from(
      { length: 5 },
      (_, index) => new File(['x'], `image-${index}.png`, { type: 'image/png' }),
    )
    Object.defineProperty(input.element, 'files', { value: files, configurable: true })
    await input.trigger('change')
    await flushPromises()
    expect(uploadMock).toHaveBeenCalledTimes(4)
    expect(wrapper.text()).toContain('最多保留 4 张图片')

    mounted.splice(0).forEach((item) => item.unmount())
    vi.resetAllMocks()
    const big = new File(['x'], 'huge.png', { type: 'image/png' })
    Object.defineProperty(big, 'size', { value: 20 * 1024 * 1024 + 1 })
    const second = mountPicker()
    await chooseFile(second, big)
    expect(uploadMock).not.toHaveBeenCalled()
    expect(second.text()).toContain('单张原图不能超过 20 MiB')
  })
})
