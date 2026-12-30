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
  template: '<div data-test="report-evidence-drop" />',
  methods: { clear() {} },
}

const SplitTextStub = {
  name: 'SplitText',
  props: ['text', 'tag'],
  template: `<component :is="tag || 'p'">{{ text }}</component>`,
}

const AnimatedContentStub = {
  name: 'AnimatedContent',
  template: '<div><slot /></div>',
}

const CREATED_AT = 1_800_000_000_000

function createdReport(overrides: Record<string, unknown> = {}) {
  return {
    id: 'report_new',
    targetPlayerName: 'Player_1',
    category: 'cheat',
    description: '昨晚在公共通道放置方块封住入口，并拿走箱子里的物品。',
    linkUrl: null,
    status: 'pending',
    banId: null,
    resolutionMessage: null,
    createdAt: CREATED_AT,
    resolvedAt: null,
    evidence: [],
    ...overrides,
  }
}

function mountPage() {
  return mount(ReportCreateView, {
    global: {
      plugins: [i18n],
      stubs: {
        EvidenceDrop: EvidenceDropStub,
        SplitText: SplitTextStub,
        AnimatedContent: AnimatedContentStub,
      },
    },
  })
}

async function fillRequiredFields(wrapper: ReturnType<typeof mountPage>) {
  await wrapper.find('#report-target').setValue('Player_1')
  await wrapper.find('#report-description').setValue('这是一段用于验证的举报说明，描述清楚经过。')
  await flushPromises()
}

async function selectEvidence(wrapper: ReturnType<typeof mountPage>, items: unknown[]) {
  wrapper.findComponent(EvidenceDropStub).vm.$emit('update:items', items)
  await wrapper.vm.$nextTick()
}

afterEach(() => {
  postMock.mockReset()
  uploadMock.mockReset()
  pushMock.mockReset()
  successMock.mockReset()
  errorMock.mockReset()
})

describe('ReportCreateView', () => {
  it('默认展示流程引导与空表单，未填必填项时禁止提交', async () => {
    const wrapper = mountPage()
    expect(wrapper.find('h1').text()).toContain('举报玩家')
    expect(wrapper.find('.report-guide').attributes('aria-label')).toBe('流程进度')
    expect(wrapper.findAll('.report-guide .bm-item')).toHaveLength(3)
    expect(wrapper.find('.report-guide .bm-item[data-active]').text()).toContain('举报对象')
    expect(wrapper.find('[data-test="report-submit"]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-test="report-submit"]').text()).toBe('提交举报')
    expect(wrapper.find('#report-link').exists()).toBe(false)
    expect(wrapper.find('input[type="url"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('外部链接')
  })

  it('流程树按当前阶段与校验结果门控，并同步实时摘要', async () => {
    const wrapper = mountPage()

    // 未填玩家名时点「经过说明」被挡回第一阶段，并显示目标字段错误。
    await wrapper.findAll('.report-guide .bm-item')[1]!.trigger('click')
    await flushPromises()
    expect(wrapper.find('.report-guide .bm-item[data-active]').text()).toContain('举报对象')
    expect(wrapper.text()).toContain('请填写被举报玩家名')

    await wrapper.find('#report-target').setValue('MossyLantern')
    await flushPromises()
    expect(wrapper.find('.report-guide__summary').text()).toContain('MossyLantern')
    expect(wrapper.find('[data-test="report-submit"]').attributes('disabled')).toBeDefined()

    await wrapper.findAll('.report-guide .bm-item')[1]!.trigger('click')
    await flushPromises()
    expect(wrapper.find('.report-guide .bm-item[data-active]').text()).toContain('经过说明')

    // 经过不足 10 个字时无法进入证据分支。
    await wrapper.find('#report-description').setValue('太短了')
    await wrapper.findAll('.report-guide .bm-item')[2]!.trigger('click')
    await flushPromises()
    expect(wrapper.find('.report-guide .bm-item[data-active]').text()).toContain('经过说明')
    expect(wrapper.text()).toContain('至少写 10 个字，把时间、地点和经过说清')

    await wrapper.find('#report-description').setValue('昨晚在公共通道放置方块封住入口，并拿走箱子里的物品。')
    await flushPromises()

    await wrapper.findAll('.report-guide .bm-item')[2]!.trigger('click')
    await flushPromises()
    expect(wrapper.find('.report-guide .bm-item[data-active]').text()).toContain('证据')
    expect(wrapper.find('.report-guide .bm-item[data-active]').text()).not.toContain('经过说明')

    await selectEvidence(wrapper, [{ blob: new Blob(['ok']), name: 'shot.webp' }])
    expect(wrapper.find('.report-guide__summary').text()).toContain('已添加 1 件')
    expect(wrapper.find('[data-test="report-submit"]').attributes('disabled')).toBeUndefined()
  })

  it('提交有效举报：先建单再逐个上传附件，全部成功后展示真实回执', async () => {
    // 即使服务端返回了旧版 linkUrl，表单与回执也不提交、不展示外链。
    postMock.mockResolvedValue(createdReport({ linkUrl: 'https://legacy.example/old' }))
    uploadMock.mockResolvedValue({ id: 'rev_1' })
    const wrapper = mountPage()
    await fillRequiredFields(wrapper)
    const blob = new Blob(['image'])
    await selectEvidence(wrapper, [
      { blob, name: 'shot.webp', setId: 'set_1', setIndex: 0 },
      { blob, name: 'shot_f001.webp', setId: 'set_1', setIndex: 1 },
    ])
    uploadMock.mockResolvedValueOnce({ id: 'rev_1' }).mockResolvedValueOnce({ id: 'rev_2' })

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(postMock).toHaveBeenCalledTimes(1)
    expect(postMock).toHaveBeenCalledWith('/me/reports', {
      targetPlayerName: 'Player_1',
      category: 'cheat',
      description: '这是一段用于验证的举报说明，描述清楚经过。',
    })
    expect(postMock.mock.calls[0]?.[1]).not.toHaveProperty('linkUrl')
    expect(uploadMock).toHaveBeenCalledTimes(2)
    expect(uploadMock.mock.calls[0]?.[0]).toBe('/me/reports/report_new/evidence')
    expect(uploadMock.mock.calls[0]?.[1]).toBe(blob)
    expect(uploadMock.mock.calls[0]?.[2]).toMatchObject({
      filename: 'shot.webp',
      fields: { setId: 'set_1', setIndex: '0' },
    })
    expect(uploadMock.mock.calls[1]?.[2]).toMatchObject({
      filename: 'shot_f001.webp',
      fields: { setId: 'set_1', setIndex: '1' },
    })

    expect(wrapper.find('[data-test="receipt-view-mine"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('举报已提交，正在等待处理。')
    expect(wrapper.text()).toContain('report_new')
    expect(wrapper.text()).toContain('已上传附件')
    expect(wrapper.text()).toContain('2 件')
    expect(wrapper.text()).not.toContain('外部链接')
    expect(wrapper.text()).not.toContain('legacy.example')
    expect(wrapper.find('.report-receipt a').exists()).toBe(false)
    expect(wrapper.find('.report-receipt__success-mark svg circle').exists()).toBe(true)
    expect(wrapper.find('.report-receipt__success-mark svg path').attributes('d')).toBe('m17 28 7 7 15-16')
    expect(successMock).toHaveBeenCalledOnce()
    expect(pushMock).not.toHaveBeenCalled()

    await wrapper.find('[data-test="receipt-view-mine"]').trigger('click')
    expect(pushMock).toHaveBeenCalledWith('/me/reports')
  })

  it('附件部分失败时留在表单：只重试失败附件，不重复建单、不重传成功项', async () => {
    postMock.mockResolvedValue(createdReport({ id: 'report_2' }))
    uploadMock
      .mockRejectedValueOnce(new Error('temporary upload failure'))
      .mockResolvedValueOnce({ id: 'rev_ok' })
    const wrapper = mountPage()
    await fillRequiredFields(wrapper)

    const failed = { blob: new Blob(['failed']), name: 'failed.webp' }
    const succeeded = { blob: new Blob(['ok']), name: 'ok.webp' }
    await selectEvidence(wrapper, [failed, succeeded])

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(postMock).toHaveBeenCalledTimes(1)
    expect(uploadMock).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-test="receipt-view-mine"]').exists()).toBe(false)
    expect(errorMock).toHaveBeenCalledOnce()
    expect(wrapper.text()).toContain('举报已提交，但有 1 个附件上传失败')
    expect(wrapper.find('.report-create__fields').attributes('disabled')).toBeDefined()
    const retry = wrapper.find('[data-test="report-submit"]')
    expect(retry.text()).toBe('重传附件')
    expect(retry.attributes('disabled')).toBeUndefined()

    await retry.trigger('click')
    await flushPromises()
    expect(postMock).toHaveBeenCalledTimes(1)
    expect(uploadMock).toHaveBeenCalledTimes(3)
    expect(uploadMock.mock.calls[2]?.[1]).toBe(failed.blob)
    expect(wrapper.text()).toContain('report_2')
    expect(wrapper.text()).toContain('2 件')
    expect(successMock).toHaveBeenCalledOnce()
  })

  it('建单失败时展示对应错误，保留输入且不上传附件', async () => {
    postMock.mockRejectedValue({ code: 'REPORT_DUPLICATE_PENDING', message: 'dup' })
    const wrapper = mountPage()
    await fillRequiredFields(wrapper)
    await selectEvidence(wrapper, [{ blob: new Blob(['ok']), name: 'shot.webp' }])

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(postMock).toHaveBeenCalledTimes(1)
    expect(uploadMock).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('你对这个玩家的举报还在处理中，无需重复提交')
    expect((wrapper.find('#report-target').element as HTMLInputElement).value).toBe('Player_1')
    expect(wrapper.find('.report-create__fields').attributes('disabled')).toBeUndefined()
    expect(wrapper.find('[data-test="report-submit"]').text()).toBe('提交举报')
    expect(wrapper.find('[data-test="report-submit"]').attributes('disabled')).toBeUndefined()

    postMock.mockRejectedValueOnce({ code: 'RATE_LIMITED' })
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('提交太频繁，请稍后再试')
  })

  it('回执页可返回继续提交新举报，表单与流程状态全部重置', async () => {
    postMock.mockResolvedValue(createdReport())
    const wrapper = mountPage()
    await fillRequiredFields(wrapper)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('report_new')

    await wrapper.find('[data-test="receipt-again"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('#report-target').exists()).toBe(true)
    expect((wrapper.find('#report-target').element as HTMLInputElement).value).toBe('')
    expect(wrapper.find('.report-guide .bm-item[data-active]').text()).toContain('举报对象')
    expect(wrapper.find('[data-test="report-submit"]').attributes('disabled')).toBeDefined()

    postMock.mockResolvedValue(createdReport({ id: 'report_again', targetPlayerName: 'Player_2' }))
    await fillRequiredFields(wrapper)
    await wrapper.find('#report-target').setValue('Player_2')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(postMock).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('report_again')
  })
})
