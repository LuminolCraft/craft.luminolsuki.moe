import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import ReportCreateView from './ReportCreateView.vue'
import zh from '@/i18n/locales/zh'

const { postMock, uploadMock, pushMock, successMock, errorMock } = vi.hoisted(() => ({
  postMock: vi.fn(),
  uploadMock: vi.fn(),
  pushMock: vi.fn(),
  successMock: vi.fn(),
  errorMock: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: { post: postMock, upload: uploadMock },
  isAppError: (error: unknown) =>
    typeof error === 'object' && error !== null && 'code' in error,
}))

vi.mock('@/stores/toast', () => ({
  useToastStore: () => ({ success: successMock, error: errorMock }),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock }),
}))

const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })

const EvidenceDropStub = {
  name: 'EvidenceDrop',
  props: ['max', 'disabled'],
  emits: ['update:items'],
  template: '<div data-test="evidence-drop" />',
}

function mountPage() {
  return mount(ReportCreateView, {
    global: { plugins: [i18n], stubs: { EvidenceDrop: EvidenceDropStub } },
  })
}

async function fillRequiredFields(wrapper: ReturnType<typeof mountPage>) {
  await wrapper.find('input[type="text"]').setValue('Player_1')
  await wrapper.find('textarea').setValue('这是一段用于验证的举报说明。')
}

afterEach(() => {
  postMock.mockReset()
  uploadMock.mockReset()
  pushMock.mockReset()
  successMock.mockReset()
  errorMock.mockReset()
})

describe('ReportCreateView', () => {
  it('提交有效举报后创建记录并导航到我的举报', async () => {
    postMock.mockResolvedValue({ id: 'report_1' })
    const wrapper = mountPage()
    await fillRequiredFields(wrapper)

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(postMock).toHaveBeenCalledWith('/me/reports', {
      targetPlayerName: 'Player_1',
      category: 'cheat',
      description: '这是一段用于验证的举报说明。',
    })
    expect(uploadMock).not.toHaveBeenCalled()
    expect(successMock).toHaveBeenCalledOnce()
    expect(pushMock).toHaveBeenCalledWith('/me/reports')
  })

  it('附件部分失败时留在表单，重试只上传失败附件且不重复建单', async () => {
    postMock.mockResolvedValue({ id: 'report_2' })
    uploadMock
      .mockRejectedValueOnce(new Error('temporary upload failure'))
      .mockResolvedValueOnce({ id: 'evidence_1' })
      .mockResolvedValueOnce({ id: 'evidence_2' })
    const wrapper = mountPage()
    await fillRequiredFields(wrapper)

    const failed = { blob: new Blob(['failed']), name: 'failed.webp' }
    const succeeded = { blob: new Blob(['ok']), name: 'ok.webp' }
    wrapper.findComponent(EvidenceDropStub).vm.$emit('update:items', [failed, succeeded])
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(postMock).toHaveBeenCalledTimes(1)
    expect(uploadMock).toHaveBeenCalledTimes(2)
    expect(pushMock).not.toHaveBeenCalled()
    expect(errorMock).toHaveBeenCalledOnce()
    expect(wrapper.find('button[type="submit"]').element.hasAttribute('disabled')).toBe(true)

    const retry = wrapper.findAll('button').find((button) => button.text() === '重传附件')
    expect(retry).toBeDefined()
    await retry!.trigger('click')
    await flushPromises()

    expect(uploadMock).toHaveBeenCalledTimes(3)
    expect(uploadMock.mock.calls[2]?.[1]).toBe(failed.blob)
    expect(postMock).toHaveBeenCalledTimes(1)
    expect(pushMock).toHaveBeenCalledWith('/me/reports')
  })
})
