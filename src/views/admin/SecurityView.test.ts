import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'
import SecurityView from './SecurityView.vue'
import zh from '@/i18n/locales/zh'
import { useAuthorizationStore } from '@/stores/authorization'
import type {
  SecurityControlView,
  SecurityIncidentDetail,
  SecurityIncidentListItem,
} from '@/lib/security'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  detail: vi.fn(),
  controls: vi.fn(),
  source: vi.fn(),
  freeze: vi.fn(),
  unfreeze: vi.fn(),
  revoke: vi.fn(),
  triage: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  realtimeRefresh: vi.fn(),
  realtimeFlush: vi.fn(),
}))

vi.mock('@/lib/security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/security')>()
  return {
    ...actual,
    getSecurityIncidents: mocks.list,
    getSecurityIncident: mocks.detail,
    getSecurityControls: mocks.controls,
    manageSourceControl: mocks.source,
    freezeSecurityAccount: mocks.freeze,
    unfreezeSecurityAccount: mocks.unfreeze,
    revokeSecurityAccountSessions: mocks.revoke,
    triageSecurityIncident: mocks.triage,
  }
})

vi.mock('@/stores/toast', () => ({
  useToastStore: () => ({ success: mocks.toastSuccess, error: mocks.toastError, info: vi.fn() }),
}))

vi.mock('@/composables/useSecurityRealtime', async () => {
  const { onMounted, ref } = await import('vue')
  return {
    useSecurityRealtime: (options: { onRefresh: (reason: string) => Promise<void> | void }) => {
      const status = ref('connected')
      onMounted(() => {
        void options.onRefresh('initial')
      })
      return {
        status,
        flushDeferred: mocks.realtimeFlush,
        markRefreshed: vi.fn(),
        refreshForExpiry: mocks.realtimeRefresh,
      }
    },
  }
})

const AnimatedContentStub = {
  name: 'AnimatedContent',
  template: '<div><slot /></div>',
}

const mountedWrappers: Array<ReturnType<typeof mount>> = []

const now = 1_800_000_000_000
const sourceControl: SecurityControlView = {
  controlType: 'source',
  subjectHash: 'a'.repeat(64),
  label: '203.0.113.x',
  reason: '同一来源在一小时内再次触发登录失败锁定',
  incidentId: 'inc_1',
  active: true,
  createdAt: now - 60_000,
  expiresAt: now + 1_800_000,
  revokedAt: null,
  revokedReason: null,
  autoReapplyAfter: null,
}
const frozenControl: SecurityControlView = {
  controlType: 'account',
  subjectHash: 'c'.repeat(64),
  label: 'acct_frozen01',
  reason: '账号存在异常登录',
  incidentId: 'inc_2',
  active: true,
  createdAt: now - 30_000,
  expiresAt: now + 3_600_000,
  revokedAt: null,
  revokedReason: null,
  autoReapplyAfter: null,
}

const detail: SecurityIncidentDetail = {
  id: 'inc_1',
  rule: 'AUTH_LOGIN_LOCKED',
  severity: 'medium',
  triggerCount: 2,
  firstSeenAt: now - 60_000,
  lastSeenAt: now,
  autoAction: 'source_isolated',
  autoExpiresAt: now + 1_800_000,
  autoActive: true,
  revokedSessions: 1,
  status: 'open',
  triageNote: null,
  triagedAt: null,
  triagedBy: null,
  notifiedAt: now,
  createdAt: now,
  subjects: [
    {
      type: 'source',
      hash: 'a'.repeat(64),
      label: '203.0.113.x',
      targetUserId: null,
      occurrences: 3,
      firstSeenAt: now - 60_000,
      lastSeenAt: now,
      control: sourceControl,
    },
    {
      type: 'account',
      hash: 'b'.repeat(64),
      label: 'acct_12345678',
      targetUserId: 'user_target',
      occurrences: 1,
      firstSeenAt: now - 30_000,
      lastSeenAt: now,
      control: null,
    },
    {
      type: 'account',
      hash: 'c'.repeat(64),
      label: 'acct_frozen01',
      targetUserId: 'user_frozen',
      occurrences: 2,
      firstSeenAt: now - 20_000,
      lastSeenAt: now,
      control: frozenControl,
    },
  ],
  deliveries: [
    {
      id: 'mail_1',
      kind: 'security_alert',
      recipientMasked: 'a***@example.com',
      state: 'accepted',
      attempts: 1,
      nextAttemptAt: 0,
      messageId: 'msg_1',
      lastError: null,
      createdAt: now,
      acceptedAt: now,
    },
    {
      id: 'mail_2',
      kind: 'security_alert',
      recipientMasked: 'b***@example.com',
      state: 'retry',
      attempts: 2,
      nextAttemptAt: now + 300_000,
      messageId: null,
      lastError: 'mail_timeout',
      createdAt: now,
      acceptedAt: null,
    },
  ],
}

const listItem: SecurityIncidentListItem = {
  id: detail.id,
  rule: detail.rule,
  severity: detail.severity,
  triggerCount: detail.triggerCount,
  firstSeenAt: detail.firstSeenAt,
  lastSeenAt: detail.lastSeenAt,
  autoAction: detail.autoAction,
  autoExpiresAt: detail.autoExpiresAt,
  autoActive: detail.autoActive,
  revokedSessions: detail.revokedSessions,
  status: detail.status,
  triageNote: detail.triageNote,
  triagedAt: detail.triagedAt,
  triagedBy: detail.triagedBy,
  notifiedAt: detail.notifiedAt,
  createdAt: detail.createdAt,
}

const counts = { open: 2, false_positive: 1, resolved: 3, closed: 0 } as const

function buttonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((button) => button.text().trim() === text)
}

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) await flushPromises()
}

async function mountPage(role: 'owner' | 'admin' = 'owner', path = '/admin/security') {
  const pinia = createPinia()
  setActivePinia(pinia)
  const authz = useAuthorizationStore()
  authz.roles = [role]
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/security', name: 'AdminSecurity', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  await router.isReady()
  const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })
  const wrapper = mount(SecurityView, {
    global: {
      plugins: [pinia, i18n, router],
      stubs: { AnimatedContent: AnimatedContentStub },
    },
  })
  mountedWrappers.push(wrapper)
  await settle()
  return { wrapper, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.list.mockImplementation(async (params: { limit?: number; status?: string } = {}) => {
    if (params.limit === 1 && params.status) {
      return { items: [], total: counts[params.status as keyof typeof counts] ?? 0 }
    }
    if (params.status) {
      return {
        items: params.status === 'open' ? [listItem] : [],
        total: counts[params.status as keyof typeof counts] ?? 0,
      }
    }
    return { items: [listItem], total: 6 }
  })
  mocks.controls.mockResolvedValue({ items: [sourceControl, frozenControl] })
  mocks.detail.mockResolvedValue(detail)
  mocks.source.mockResolvedValue({ control: { ...sourceControl, active: false, revokedAt: now } })
  mocks.freeze.mockResolvedValue({ control: frozenControl, revokedSessions: 2 })
  mocks.unfreeze.mockResolvedValue({ control: { ...frozenControl, active: false, revokedAt: now } })
  mocks.revoke.mockResolvedValue({ revokedSessions: 3 })
  mocks.triage.mockResolvedValue({ ...detail, status: 'resolved' })
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }),
  })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }),
  })
})

afterEach(() => {
  while (mountedWrappers.length) mountedWrappers.pop()?.unmount()
})

describe('Admin SecurityView', () => {
  it('从真实接口加载真实统计、事件队列、详情与控制记录', async () => {
    const { wrapper } = await mountPage('owner')

    expect(mocks.list).toHaveBeenCalledWith({ limit: 50 })
    expect(mocks.list).toHaveBeenCalledWith({ status: 'open', limit: 1 })
    expect(mocks.list).toHaveBeenCalledWith({ status: 'resolved', limit: 1 })
    expect(mocks.controls).toHaveBeenCalledTimes(1)

    expect(wrapper.find('h1').text()).toBe('安全事件')
    expect(wrapper.find('.admin-eyebrow').text()).toBe('SECURITY OPERATIONS / 安全值守')
    expect(wrapper.find('[data-test="security-role"]').text()).toContain('OWNER')
    expect(wrapper.find('[data-test="security-total"]').text()).toBe('6')
    expect(wrapper.find('.security-metric[data-metric="open"] strong').text()).toBe('2')
    expect(wrapper.find('.security-metric[data-metric="false_positive"] strong').text()).toBe('1')
    expect(wrapper.find('.security-metric[data-metric="resolved"] strong').text()).toBe('3')
    expect(wrapper.find('.security-metric[data-metric="closed"] strong').text()).toBe('0')
    expect(wrapper.find('[data-filter="all"]').text()).toContain('6')

    const incident = wrapper.find('.security-incident')
    expect(incident.exists()).toBe(true)
    expect(incident.attributes('data-incident-id')).toBe('inc_1')
    expect(incident.text()).toContain('登录失败锁定')
    expect(incident.text()).toContain('inc_1')
    expect(incident.text()).toContain('2 次触发')
    expect(incident.text()).toContain('自动隔离中')
    expect(incident.text()).toContain('来源隔离至')
    expect(incident.classes()).not.toContain('is-active')

    // 未选事件时不请求详情，右侧显示引导。
    expect(mocks.detail).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="security-detail-empty"]').text()).toContain('选择一条事件')

    // 控制面：真实 API 返回两条控制，各自状态与关联事件入口。
    const controls = wrapper.findAll('.security-control')
    expect(controls).toHaveLength(2)
    expect(controls[0]!.text()).toContain('203.0.113.x')
    expect(controls[0]!.text()).toContain('生效中')
    expect(controls[0]!.text()).toContain('到期')
    expect(controls[1]!.text()).toContain('acct_frozen01')
    expect(wrapper.find('[data-test="security-controls-count"]').text()).toBe('2')
  })

  it('点击事件加载详情与真实 URL 深链，收起后清空详情', async () => {
    const { wrapper, router } = await mountPage('owner')

    await wrapper.find('.security-incident').trigger('click')
    await settle()

    expect(router.currentRoute.value.query.incident).toBe('inc_1')
    expect(mocks.detail).toHaveBeenCalledWith('inc_1')
    const detailEl = wrapper.find('[data-test="security-detail"]')
    expect(detailEl.exists()).toBe(true)
    expect(detailEl.attributes('data-status')).toBe('open')
    expect(detailEl.find('.security-case__title').text()).toBe('登录失败锁定')
    expect(detailEl.find('.security-case__id code').text()).toBe('inc_1')
    expect(detailEl.text()).toContain('来源隔离至')
    expect(detailEl.text()).toContain('撤销 1 个会话')
    expect(detailEl.text()).toContain('尚未复核') // triageNote 为空时
    expect(detailEl.find('.security-incident.is-active').exists()).toBe(false)
    expect(wrapper.find('.security-incident').classes()).toContain('is-active')

    // 主体与通知投递
    const subjects = wrapper.findAll('.security-subject')
    expect(subjects).toHaveLength(3)
    expect(subjects[0]!.text()).toContain('203.0.113.x')
    expect(subjects[0]!.text()).toContain('3 次触发')
    expect(subjects[0]!.text()).toContain('控制生效至')
    expect(subjects[1]!.text()).toContain('user_target')
    expect(subjects[1]!.text()).toContain('控制已失效')
    expect(subjects[2]!.text()).toContain('user_frozen')
    expect(subjects[2]!.text()).toContain('控制生效至')
    const deliveries = wrapper.findAll('.security-delivery')
    expect(deliveries).toHaveLength(2)
    expect(deliveries[0]!.text()).toContain('Cloudflare 已接受')
    expect(deliveries[0]!.text()).toContain('a***@example.com')
    expect(deliveries[0]!.text()).toContain('消息 ID msg_1')
    expect(deliveries[1]!.text()).toContain('重试中')
    expect(deliveries[1]!.text()).toContain('错误码 mail_timeout')
    expect(deliveries[1]!.text()).toContain('下次重试')

    // 控制卡片的关联事件入口能打开另一条事件并更新 URL。
    mocks.detail.mockClear()
    const linked = wrapper.findAll('.security-control')[1]!.find('button')
    expect(linked.text()).toContain('查看关联事件')
    await linked.trigger('click')
    await settle()
    expect(mocks.detail).toHaveBeenCalledWith('inc_2')
    expect(router.currentRoute.value.query.incident).toBe('inc_2')

    // 收起详情：清空选中与 URL。
    await wrapper.find('[data-test="security-close-detail"]').trigger('click')
    await settle()
    expect(router.currentRoute.value.query.incident).toBeUndefined()
    expect(wrapper.find('[data-test="security-detail"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="security-detail-empty"]').exists()).toBe(true)
    expect(wrapper.find('.security-incident').classes()).not.toContain('is-active')
  })

  it('带 ?incident= 深链时直接加载该事件详情', async () => {
    const { wrapper } = await mountPage('owner', '/admin/security?incident=inc_1')
    expect(mocks.detail).toHaveBeenCalledWith('inc_1')
    expect(wrapper.find('[data-test="security-detail"]').attributes('data-status')).toBe('open')
    expect(wrapper.find('.security-incident').classes()).toContain('is-active')
  })

  it('admin 角色也可重新验密处置：显示处置按钮与来源/账号动作', async () => {
    const { wrapper } = await mountPage('admin')
    expect(wrapper.find('[data-test="security-role"]').text()).toContain('ADMIN')
    expect(wrapper.find('.security-readonly').exists()).toBe(false)
    await wrapper.find('.security-incident').trigger('click')
    await settle()

    expect(wrapper.find('[data-test="security-detail"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="security-triage-actions"]').exists()).toBe(true)
    expect(wrapper.find('.security-actions').exists()).toBe(true)
    expect(buttonByText(wrapper, '冻结登录')).toBeDefined()
    expect(buttonByText(wrapper, '延长隔离')).toBeDefined()
    expect(buttonByText(wrapper, '撤销全部会话')).toBeDefined()
  })

  it('owner 可见真实动作：来源延长/解除与账号冻结/解冻/撤销会话按控制状态切换', async () => {
    const { wrapper } = await mountPage('owner')
    await wrapper.find('.security-incident').trigger('click')
    await settle()

    // 处理中的事件提供 确认已处置 / 标记误报 / 标记已结束
    expect(buttonByText(wrapper, '确认已处置')).toBeDefined()
    expect(buttonByText(wrapper, '标记误报')).toBeDefined()
    expect(buttonByText(wrapper, '标记已结束')).toBeDefined()
    expect(buttonByText(wrapper, '重新打开')).toBeUndefined()

    // 已生效的来源控制：延长隔离 + 解除隔离（不再显示重复的隔离来源）
    expect(buttonByText(wrapper, '延长隔离')).toBeDefined()
    expect(buttonByText(wrapper, '解除隔离')).toBeDefined()
    expect(buttonByText(wrapper, '隔离来源')).toBeUndefined()
    // 未冻结账号：冻结登录 + 撤销全部会话；已冻结账号：解冻登录 + 撤销全部会话
    expect(wrapper.findAll('button').filter((b) => b.text().trim() === '冻结登录')).toHaveLength(1)
    expect(wrapper.findAll('button').filter((b) => b.text().trim() === '解冻登录')).toHaveLength(1)
    expect(
      wrapper.findAll('button').filter((b) => b.text().trim() === '撤销全部会话'),
    ).toHaveLength(2)
  })

  it('冻结账号：重新验证弹层校验必填、密码不保留，成功后按真实契约提交并刷新', async () => {
    const { wrapper } = await mountPage('owner')
    await wrapper.find('.security-incident').trigger('click')
    await settle()

    await buttonByText(wrapper, '冻结登录')!.trigger('click')
    expect(wrapper.find('.security-dialog__form').exists()).toBe(true)
    expect(wrapper.find('.security-dialog__title').text()).toBe('冻结账号登录')
    expect(wrapper.find('.security-dialog__target').text()).toContain('账号 · acct_12345678')

    // 未填原因
    await wrapper.find('.security-dialog__form').trigger('submit')
    expect(wrapper.find('[data-test="security-action-error"]').text()).toBe('请填写处置原因。')
    expect(mocks.freeze).not.toHaveBeenCalled()

    // 填原因但未填密码
    await wrapper
      .find('[data-test="security-action-reason"]')
      .setValue('账号存在异常登录，先冻结核验')
    await wrapper.find('.security-dialog__form').trigger('submit')
    expect(wrapper.find('[data-test="security-action-error"]').text()).toBe(
      '请输入当前管理员密码。',
    )
    expect(mocks.freeze).not.toHaveBeenCalled()

    // 服务端验密失败：错误映射、密码清空、弹层保留输入
    mocks.freeze.mockRejectedValueOnce({ code: 'SECURITY_REAUTH_FAILED' })
    const passwordInput = wrapper.find('[data-test="security-action-password"]')
    await passwordInput.setValue('wrong-password')
    await wrapper.find('.security-dialog__form').trigger('submit')
    await settle()
    expect(mocks.freeze).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-test="security-action-error"]').text()).toBe('当前密码验证失败。')
    expect(
      (wrapper.find('[data-test="security-action-password"]').element as HTMLInputElement).value,
    ).toBe('')
    expect(
      (wrapper.find('[data-test="security-action-reason"]').element as HTMLTextAreaElement).value,
    ).toBe('账号存在异常登录，先冻结核验')
    expect(wrapper.emitted()).not.toHaveProperty('close')

    // 选择 30 分钟并成功：载荷严格为 reason/currentPassword/durationMinutes/incidentId
    mocks.freeze.mockResolvedValueOnce({ control: frozenControl, revokedSessions: 2 })
    await wrapper.find('[data-duration="30"]').trigger('click')
    expect(wrapper.find('[data-duration="30"]').attributes('aria-pressed')).toBe('true')
    await wrapper
      .find('[data-test="security-action-password"]')
      .setValue('correct horse battery staple')
    mocks.list.mockClear()
    mocks.detail.mockClear()
    await wrapper.find('.security-dialog__form').trigger('submit')
    await settle()

    expect(mocks.freeze).toHaveBeenLastCalledWith('user_target', {
      reason: '账号存在异常登录，先冻结核验',
      currentPassword: 'correct horse battery staple',
      durationMinutes: 30,
      incidentId: 'inc_1',
    })
    expect(mocks.toastSuccess).toHaveBeenCalledWith('操作已写入，审计日志已更新。')
    expect(wrapper.find('.security-dialog__form').exists()).toBe(false)
    // 成功后刷新列表、统计、控制记录，并软刷新当前详情
    expect(mocks.list).toHaveBeenCalledWith({ limit: 50 })
    expect(mocks.controls).toHaveBeenCalledTimes(2)
    expect(mocks.detail).toHaveBeenCalledWith('inc_1')
    expect(wrapper.find('[data-test="security-detail"]').exists()).toBe(true)

    // 再次打开时密码与原因均已清空
    await buttonByText(wrapper, '冻结登录')!.trigger('click')
    expect(
      (wrapper.find('[data-test="security-action-password"]').element as HTMLInputElement).value,
    ).toBe('')
    expect(
      (wrapper.find('[data-test="security-action-reason"]').element as HTMLTextAreaElement).value,
    ).toBe('')
  })

  it('来源控制与事件复核：unblock 不带时长，triage 空备注不发送 note，提交中禁用', async () => {
    const { wrapper } = await mountPage('owner')
    await wrapper.find('.security-incident').trigger('click')
    await settle()

    // 解除隔离：无时长选项，不发送 durationMinutes
    await buttonByText(wrapper, '解除隔离')!.trigger('click')
    expect(wrapper.find('.security-duration').exists()).toBe(false)
    await wrapper.find('[data-test="security-action-reason"]').setValue('确认误伤，恢复来源')
    await wrapper.find('[data-test="security-action-password"]').setValue('pw')
    mocks.source.mockResolvedValueOnce({
      control: { ...sourceControl, active: false, revokedAt: now },
    })
    await wrapper.find('.security-dialog__form').trigger('submit')
    await settle()
    expect(mocks.source).toHaveBeenCalledWith({
      action: 'unblock',
      subjectHash: 'a'.repeat(64),
      reason: '确认误伤，恢复来源',
      currentPassword: 'pw',
      incidentId: 'inc_1',
    })

    // 延长隔离：默认 60 分钟
    await buttonByText(wrapper, '延长隔离')!.trigger('click')
    expect(wrapper.find('[data-duration="60"]').attributes('aria-pressed')).toBe('true')
    await wrapper.find('[data-test="security-action-reason"]').setValue('继续观察')
    await wrapper.find('[data-test="security-action-password"]').setValue('pw')
    mocks.source.mockResolvedValueOnce({ control: sourceControl })
    await wrapper.find('.security-dialog__form').trigger('submit')
    await settle()
    expect(mocks.source).toHaveBeenLastCalledWith({
      action: 'extend',
      subjectHash: 'a'.repeat(64),
      reason: '继续观察',
      currentPassword: 'pw',
      durationMinutes: 60,
      incidentId: 'inc_1',
    })

    // 复核：备注可选；不填时不带 note；提交中禁用表单按钮
    let resolveTriage: (value: SecurityIncidentDetail) => void = () => {}
    mocks.triage.mockImplementationOnce(
      () =>
        new Promise<SecurityIncidentDetail>((resolve) => {
          resolveTriage = resolve
        }),
    )
    await buttonByText(wrapper, '确认已处置')!.trigger('click')
    expect(wrapper.find('.security-duration').exists()).toBe(false)
    expect(wrapper.find('.security-dialog__title').text()).toBe('确认已处置')
    await wrapper.find('[data-test="security-action-password"]').setValue('pw')
    await wrapper.find('.security-dialog__form').trigger('submit')
    await wrapper.vm.$nextTick()
    expect(mocks.triage).toHaveBeenCalledWith('inc_1', {
      status: 'resolved',
      currentPassword: 'pw',
    })
    expect(mocks.triage.mock.calls[0]?.[1]).not.toHaveProperty('note')
    expect(
      wrapper.find('[data-test="security-action-confirm"]').attributes('disabled'),
    ).toBeDefined()
    expect(wrapper.find('[data-test="security-action-confirm"]').text()).toBe('保存中…')
    resolveTriage({ ...detail, status: 'resolved' })
    await settle()
    expect(mocks.toastSuccess).toHaveBeenLastCalledWith('操作已写入，审计日志已更新。')
    expect(wrapper.find('.security-dialog__form').exists()).toBe(false)
  })

  it('状态筛选走后端真实 total：切到已结束为空态，可一键回到全部', async () => {
    const { wrapper } = await mountPage('owner')

    await wrapper.find('[data-filter="closed"]').trigger('click')
    await settle()
    expect(mocks.list).toHaveBeenCalledWith({ limit: 50, status: 'closed' })
    expect(wrapper.find('[data-filter="closed"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('[data-test="security-total"]').text()).toBe('0')
    const empty = wrapper.find('[data-test="security-empty"]')
    expect(empty.text()).toContain('当前筛选下没有事件。')
    const showAll = buttonByText(wrapper, '查看全部事件')
    expect(showAll).toBeDefined()
    await showAll!.trigger('click')
    await settle()
    expect(wrapper.find('[data-filter="all"]').attributes('aria-pressed')).toBe('true')
    expect(mocks.list).toHaveBeenLastCalledWith({ limit: 50 })
    expect(wrapper.findAll('.security-incident')).toHaveLength(1)
  })

  it('切筛选与手动同步走软刷新：请求在途时不切回骨架屏、不清空下方管控面', async () => {
    const { wrapper } = await mountPage('owner')
    expect(wrapper.find('.security-list-loading').exists()).toBe(false)
    expect(wrapper.findAll('.security-incident')).toHaveLength(1)
    expect(wrapper.findAll('.security-control')).toHaveLength(2)

    let resolveClosed: (value: {
      items: SecurityIncidentListItem[]
      total: number
    }) => void = () => {}
    mocks.list.mockImplementationOnce(
      () =>
        new Promise<{ items: SecurityIncidentListItem[]; total: number }>((resolve) => {
          resolveClosed = resolve
        }),
    )
    await wrapper.find('[data-filter="closed"]').trigger('click')
    await wrapper.vm.$nextTick()

    const queue = wrapper.find('.security-queue')
    // 请求在途：旧列表留在原地并变淡；队列与管控面都不出现骨架，也不闪出空态。
    expect(queue.classes()).toContain('is-refreshing')
    expect(queue.attributes('aria-busy')).toBe('true')
    expect(wrapper.find('.security-list-loading').exists()).toBe(false)
    expect(wrapper.findAll('.security-incident')).toHaveLength(1)
    expect(wrapper.find('[data-test="security-empty"]').exists()).toBe(false)
    expect(wrapper.findAll('.security-control')).toHaveLength(2)
    expect(wrapper.find('.security-controls').classes()).not.toContain('is-refreshing')

    resolveClosed({ items: [], total: 0 })
    await settle()
    expect(wrapper.find('.security-queue').classes()).not.toContain('is-refreshing')
    expect(wrapper.find('.security-queue').attributes('aria-busy')).toBe('false')
    expect(wrapper.find('[data-test="security-empty"]').exists()).toBe(true)
    expect(wrapper.findAll('.security-control')).toHaveLength(2)

    // 手动同步：两块都软刷新，旧内容保留到新结果返回，不切骨架。
    let resolveControls: (value: { items: SecurityControlView[] }) => void = () => {}
    mocks.controls.mockImplementationOnce(
      () =>
        new Promise<{ items: SecurityControlView[] }>((resolve) => {
          resolveControls = resolve
        }),
    )
    await wrapper.find('[data-test="security-refresh"]').trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.security-controls').classes()).toContain('is-refreshing')
    expect(wrapper.find('.security-controls .security-list-loading').exists()).toBe(false)
    expect(wrapper.findAll('.security-control')).toHaveLength(2)
    resolveControls({ items: [sourceControl] })
    await settle()
    expect(wrapper.find('.security-controls').classes()).not.toContain('is-refreshing')
    expect(wrapper.findAll('.security-control')).toHaveLength(1)
  })

  it('错误按 code 映射且可重试：列表失败、详情失败、控制记录失败互不混淆', async () => {
    let failList = true
    let failDetail = true
    let failControls = true
    mocks.list.mockImplementation(async (params: { limit?: number; status?: string } = {}) => {
      if (params.limit === 1 && params.status)
        return { items: [], total: counts[params.status as keyof typeof counts] }
      if (failList) throw { code: 'NETWORK_ERROR' }
      return { items: [listItem], total: 6 }
    })
    mocks.detail.mockImplementation(async () => {
      if (failDetail) throw { code: 'SECURITY_NOT_FOUND' }
      return detail
    })
    mocks.controls.mockImplementation(async () => {
      if (failControls) throw { code: 'FORBIDDEN' }
      return { items: [sourceControl] }
    })

    const { wrapper } = await mountPage('owner')
    expect(wrapper.find('.security-banner').text()).toContain('网络异常，请检查连接后重试。')
    expect(wrapper.find('.security-controls__error').text()).toContain('没有执行此操作的权限。')
    // 列表加载失败时不显示「暂无安全事件」的假空态
    expect(wrapper.find('[data-test="security-empty"]').exists()).toBe(false)

    failList = false
    failControls = false
    await wrapper.find('.security-banner button').trigger('click')
    await settle()
    expect(wrapper.find('.security-banner').exists()).toBe(false)
    expect(wrapper.find('.security-controls__error').exists()).toBe(false)
    expect(wrapper.findAll('.security-incident')).toHaveLength(1)
    expect(wrapper.findAll('.security-control')).toHaveLength(1)

    // 详情失败：显示映射后的错误并可重试；列表仍保留
    await wrapper.find('.security-incident').trigger('click')
    await settle()
    const detailError = wrapper.find('[data-test="security-detail-error"]')
    expect(detailError.text()).toContain('安全事件或目标不存在，可能已被清理。')
    expect(wrapper.find('[data-test="security-detail"]').exists()).toBe(false)
    expect(wrapper.findAll('.security-incident')).toHaveLength(1)

    failDetail = false
    await detailError.find('button').trigger('click')
    await settle()
    expect(wrapper.find('[data-test="security-detail-error"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="security-detail"]').exists()).toBe(true)
  })

  it(
    '到期倒计时到点后把状态显示为已失效并触发权威刷新，卸载后停止计时',
    { timeout: 15_000 },
    async () => {
      vi.useFakeTimers()
      try {
        vi.setSystemTime(now)
        const { wrapper } = await mountPage('owner', '/admin/security?incident=inc_1')
        expect(wrapper.find('[data-test="security-realtime"]').text()).toBe('实时同步中')
        expect(wrapper.find('.security-dot[data-active="true"]').exists()).toBe(true)
        mocks.list.mockClear()
        mocks.controls.mockClear()
        mocks.detail.mockClear()

        await vi.advanceTimersByTimeAsync(1_800_000)
        await settle()
        expect(mocks.realtimeRefresh).toHaveBeenCalledTimes(1)
        // 来源隔离在 30 分钟时到期变灰，仍有效的 1 小时账号冻结保留生效态。
        expect(wrapper.findAll('.security-control[data-active="true"]')).toHaveLength(1)
        expect(wrapper.find('.security-dot[data-active="true"]').exists()).toBe(true)

        mocks.realtimeRefresh.mockClear()
        await vi.advanceTimersByTimeAsync(5_000)
        await settle()
        wrapper.unmount()
        await vi.advanceTimersByTimeAsync(10_000)
        expect(mocks.realtimeRefresh).not.toHaveBeenCalled()
      } finally {
        vi.useRealTimers()
        vi.setSystemTime(Date.now())
      }
    },
  )
})
