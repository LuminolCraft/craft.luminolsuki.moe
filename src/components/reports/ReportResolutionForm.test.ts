import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import HoldButton from '@/components/bits/HoldButton.vue'
import ReportResolutionForm from './ReportResolutionForm.vue'
import zh from '@/i18n/locales/zh'
import type { ModeratorReport } from '@/types/nexus'

const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })

const REPORT: ModeratorReport = {
  id: 'report_1',
  targetPlayerName: 'Player_1',
  category: 'cheat',
  description: '测试举报内容',
  linkUrl: null,
  status: 'pending',
  banId: null,
  resolutionMessage: null,
  createdAt: 1_700_000_000_000,
  resolvedAt: null,
  revision: 1,
  evidence: [],
  reporterUsername: 'reporter',
  reporterAccountDeleted: false,
  voteTally: { violation: 0, noViolation: 0 },
  targetMinecraftUuid: null,
  targetMinecraftAccountId: null,
  resolutionNote: null,
  resolvedBy: null,
  votes: [],
}

function mountForm(overrides: Partial<ModeratorReport> = {}, props: Record<string, unknown> = {}) {
  return mount(ReportResolutionForm, {
    props: { report: { ...REPORT, ...overrides }, resolving: false, done: false, ...props },
    global: { plugins: [i18n] },
  })
}

async function emitHold(wrapper: ReturnType<typeof mountForm>) {
  wrapper.findComponent(HoldButton).vm.$emit('hold')
  await wrapper.vm.$nextTick()
}

describe('ReportResolutionForm', () => {
  it('默认驳回：可选填写给举报人的说明与内部备注', async () => {
    const wrapper = mountForm()
    expect(wrapper.find('.report-resolution__title').text()).toBe('处置这一条举报')
    expect((wrapper.find('input[type="radio"][value="reject"]').element as HTMLInputElement).checked).toBe(true)
    expect(wrapper.find('.hb-root').attributes('disabled')).toBeUndefined()

    const textareas = wrapper.findAll('textarea')
    await textareas[0]!.setValue(' 已核实并驳回 ')
    await textareas[1]!.setValue(' 内部备注 ')
    await emitHold(wrapper)

    expect(wrapper.emitted('resolve')?.[0]?.[0]).toEqual({
      action: 'reject',
      message: '已核实并驳回',
      note: '内部备注',
    })
  })

  it('未关联账号的封禁：必须填写理由与合法 UUID，天数为 0 时不传 expiresAt', async () => {
    const wrapper = mountForm()
    await wrapper.find('input[type="radio"][value="ban"]').setValue(true)
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.hb-root').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('请填写封禁理由')
    expect(wrapper.text()).toContain('未关联账号时必须填写目标 UUID')

    const textareas = wrapper.findAll('textarea')
    const inputs = wrapper.findAll('.report-resolution input')
    const daysInput = wrapper.find('input[type="number"]')
    const uuidInput = wrapper.find('input.report-mono')

    await textareas[0]!.setValue('使用作弊客户端')
    await daysInput.setValue('0')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.hb-root').attributes('disabled')).toBeDefined()

    await uuidInput.setValue('not-a-uuid')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.hb-root').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('UUID 应为 32 位十六进制')

    await uuidInput.setValue('00000000000040008000000000000001')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.hb-root').attributes('disabled')).toBeUndefined()

    await emitHold(wrapper)
    expect(wrapper.emitted('resolve')?.[0]?.[0]).toEqual({
      action: 'ban',
      type: 'minecraft',
      reason: '使用作弊客户端',
      minecraftUuid: '00000000000040008000000000000001',
    })
    expect(inputs.length).toBeGreaterThan(0)

    await daysInput.setValue('1.5')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.hb-root').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('请输入 0–36500 的整数天数')

    const before = Date.now()
    await daysInput.setValue('2')
    await wrapper.vm.$nextTick()
    await emitHold(wrapper)
    const second = wrapper.emitted('resolve')?.[1]?.[0] as {
      action: string
      expiresAt?: number
      days?: number
    }
    expect(second.action).toBe('ban')
    expect(second.expiresAt).toBeGreaterThanOrEqual(before + 2 * 86_400_000)
    expect(second.expiresAt).toBeLessThanOrEqual(Date.now() + 2 * 86_400_000)
    expect(second).not.toHaveProperty('days')
  })

  it('已有账号快照的封禁：展示只读快照、不发送 minecraftUuid，并带上其他表单字段', async () => {
    const wrapper = mountForm({
      targetMinecraftAccountId: 'mc_1',
      targetMinecraftUuid: '00000000-0000-4000-8000-000000000001',
    })
    await wrapper.find('input[type="radio"][value="ban"]').setValue(true)
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.report-resolution__snapshot').exists()).toBe(true)
    expect(wrapper.find('.report-resolution__snapshot').text()).toContain('mc_1')
    expect(wrapper.find('.report-resolution__unresolved').exists()).toBe(false)
    expect(wrapper.find('input.report-mono').exists()).toBe(false)

    await wrapper.find('select').setValue('website')
    const textareas = wrapper.findAll('textarea')
    await textareas[0]!.setValue('违反网站规则')
    await textareas[1]!.setValue('结案说明')
    await textareas[2]!.setValue('管理员备注')
    await wrapper.find('input[type="number"]').setValue('7')
    await wrapper.vm.$nextTick()
    await emitHold(wrapper)

    const payload = wrapper.emitted('resolve')?.[0]?.[0] as unknown as Record<string, unknown>
    expect(payload).toMatchObject({
      action: 'ban',
      type: 'website',
      reason: '违反网站规则',
      message: '结案说明',
      note: '管理员备注',
    })
    expect(payload.expiresAt).toEqual(expect.any(Number))
    expect(payload).not.toHaveProperty('minecraftUuid')
    expect(payload).not.toHaveProperty('minecraftAccountId')
  })

  it('提交中或服务端返回错误时禁用提交并展示错误文案', async () => {
    const wrapper = mountForm({}, { resolving: true, errorText: '该举报未绑定本站账号，请填写目标 UUID 后再试' })
    expect(wrapper.find('.report-notice--danger').text()).toBe('该举报未绑定本站账号，请填写目标 UUID 后再试')
    expect(wrapper.find('.hb-root').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('正在提交处置，请稍候…')

    const doneWrapper = mountForm({}, { done: true })
    expect(doneWrapper.find('.hb-root').attributes('disabled')).toBeDefined()
  })
})
