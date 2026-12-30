import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import TicketRequestEntry from './TicketRequestEntry.vue'
import zh from '@/i18n/locales/zh'

function mountEntry() {
  const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })
  return mount(TicketRequestEntry, {
    props: { variant: 'modules' },
    global: {
      plugins: [i18n],
      stubs: {
        TechText: { props: ['text'], template: '<span class="tech-text-stub">{{ text }}</span>' },
        Crosshair: true,
      },
    },
  })
}

describe('TicketRequestEntry final signal interaction', () => {
  it('restores the REQUEST / OPEN TechText and Crosshair request entry', () => {
    const wrapper = mountEntry()

    expect(wrapper.attributes('data-treatment')).toBe('signal')
    expect(wrapper.find('.tech-text-stub').text()).toBe('REQUEST / OPEN')
    expect(wrapper.find('.ticket-request-entry__action-copy strong').text()).toBe('提交新工单')
    expect(wrapper.find('.ticket-request-entry__action-copy small').text()).toBe('描述问题，由对应服务组跟进')
    expect(wrapper.text()).not.toContain('PERSONAL SUPPORT DESK')
    expect(wrapper.text()).not.toContain('ONE REQUEST · ANY SERVICE')
    expect(wrapper.text()).not.toContain('从问题描述开始。')
    expect(wrapper.text()).not.toContain('TECH TEXT · CROSSHAIR')
  })

  it('emits the click origin for the existing request overlay', async () => {
    const wrapper = mountEntry()
    await wrapper.find('.ticket-request-entry__action').trigger('click')

    expect(wrapper.emitted('start')).toHaveLength(1)
    expect(wrapper.emitted('start')?.[0]?.[0]).toEqual({ x: expect.any(Number), y: expect.any(Number) })
  })
})
