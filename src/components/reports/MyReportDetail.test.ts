import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import MyReportDetail from './MyReportDetail.vue'
import zh from '@/i18n/locales/zh'
import type { MyReport } from '@/types/nexus'

const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })

const CREATED_AT = Date.UTC(2026, 11, 30, 12, 0, 0)
const RESOLVED_AT = CREATED_AT + 3_600_000

const PENDING: MyReport = {
  id: 'report_pending',
  targetPlayerName: 'MossyLantern',
  category: 'cheat',
  description: '昨晚在公共通道放置方块封住入口，并拿走箱子里的物品。',
  linkUrl: null,
  status: 'pending',
  banId: null,
  resolutionMessage: null,
  createdAt: CREATED_AT,
  resolvedAt: null,
  revision: 1,
  evidence: [],
}

const RESOLVED: MyReport = {
  ...PENDING,
  id: 'report_resolved',
  targetPlayerName: 'Player_1',
  category: 'grief',
  linkUrl: 'https://legacy.example/clip',
  status: 'rejected',
  resolutionMessage: '经核实，本次举报已驳回。',
  resolvedAt: RESOLVED_AT,
  revision: 2,
  evidence: [
    {
      id: 'rev_1',
      filename: 'shot.webp',
      contentType: 'image/webp',
      size: 1234,
      setId: 'set_1',
      setIndex: 0,
      createdAt: CREATED_AT,
    },
  ],
}

function mountDetail(report: MyReport, props: Record<string, unknown> = {}) {
  return mount(MyReportDetail, {
    props: {
      report,
      previews: {},
      previewFailures: {},
      ...props,
    },
    global: { plugins: [i18n] },
  })
}

describe('MyReportDetail', () => {
  it('处理中的记录：展示等待面板与时间线，不渲染结案结果', () => {
    const wrapper = mountDetail(PENDING)

    expect(wrapper.attributes('data-status')).toBe('pending')
    expect(wrapper.find('.report-mine-detail__target').text()).toBe('MossyLantern')
    expect(wrapper.find('.report-mine-detail__id code').text()).toBe('report_pending')
    expect(wrapper.find('.report-badge').text()).toBe('处理中')
    expect(wrapper.find('.report-chip').text()).toBe('外挂 / 作弊')
    expect(wrapper.find('.report-mine-detail__desc').text()).toBe(PENDING.description)
    expect(wrapper.find('[data-test="my-report-legacy-link"]').exists()).toBe(false)
    expect(wrapper.find('.report-mine-detail__no-evidence').text()).toBe('这条举报没有附件')
    expect(wrapper.find('.report-mine-outcome--pending').text()).toContain('正在处理中')
    expect(wrapper.find('[data-test="my-report-outcome"]').exists()).toBe(false)

    const steps = wrapper.findAll('.report-mine-timeline__step')
    expect(steps).toHaveLength(2)
    expect(steps[0]!.classes()).toContain('is-done')
    expect(steps[1]!.classes()).toContain('is-current')
    expect(steps[1]!.text()).toContain('等待处理')
    expect(steps[1]!.text()).toContain('尚未结案')
  })

  it('已结案的记录：展示真实结案说明、停用的旧版外链提示与附件画廊', () => {
    const wrapper = mountDetail(RESOLVED, { previews: { rev_1: 'blob:mock-1' } })

    expect(wrapper.attributes('data-status')).toBe('rejected')
    expect(wrapper.find('[data-test="my-report-outcome"]').text()).toBe('经核实，本次举报已驳回。')
    const legacy = wrapper.find('[data-test="my-report-legacy-link"]')
    expect(legacy.exists()).toBe(true)
    expect(legacy.attributes('role')).toBe('note')
    expect(legacy.text()).toBe('这条举报来自旧版表单，曾附带外部链接；该链接现已停用，不再提供打开。')
    expect(wrapper.findAll('a')).toHaveLength(0)
    expect(wrapper.text()).not.toContain('legacy.example')
    expect(wrapper.text()).not.toContain('https://')
    expect(wrapper.find('.report-evidence__image').attributes('src')).toBe('blob:mock-1')
    expect(wrapper.find('.report-evidence__filename').text()).toBe('shot.webp')
    expect(wrapper.find('.report-mine-outcome--pending').exists()).toBe(false)
    expect(wrapper.findAll('.report-mine-timeline__step')[1]!.classes()).toContain('is-done')
    expect(wrapper.text()).toContain('90 天')
    expect(wrapper.text()).toContain('只对你和社区管理人员可见')
  })

  it('没有结案说明时按状态展示真实口径的兜底文案', () => {
    const rejected = mountDetail({ ...RESOLVED, resolutionMessage: null, linkUrl: null })
    expect(rejected.find('[data-test="my-report-outcome"]').text()).toBe(
      '经核查，本次举报未达到处罚标准，不予处罚。',
    )
    expect(rejected.find('[data-test="my-report-legacy-link"]').exists()).toBe(false)

    const banned = mountDetail({
      ...RESOLVED,
      status: 'banned',
      banId: 'ban_1',
      resolutionMessage: '   ',
    })
    expect(banned.attributes('data-status')).toBe('banned')
    expect(banned.find('[data-test="my-report-outcome"]').text()).toBe(
      '经核查，被举报账号已被封禁。',
    )
    expect(banned.find('.report-badge').text()).toBe('已封禁')
  })

  it('刷新进度：点击触发 refresh，提交中禁用并显示刷新中', async () => {
    const wrapper = mountDetail(PENDING)
    const button = wrapper.find('[data-test="my-report-refresh"]')
    expect(button.text()).toBe('刷新进度')
    expect(button.attributes('disabled')).toBeUndefined()
    await button.trigger('click')
    expect(wrapper.emitted('refresh')).toHaveLength(1)

    await wrapper.setProps({ refreshing: true })
    expect(wrapper.find('[data-test="my-report-refresh"]').text()).toBe('刷新中…')
    expect(wrapper.find('[data-test="my-report-refresh"]').attributes('disabled')).toBeDefined()
  })
})
