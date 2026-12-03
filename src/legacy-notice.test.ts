import { afterEach, describe, expect, it } from 'vitest'
import { isLegacyHost, mountLegacyNotice } from './legacy-notice'

/**
 * 旧域名换站通知：分流判据必须精确，渲染结果必须能独立成页。
 *
 * 判据用严格相等而非 `endsWith('luminolsuki.moe')`——后者会把
 * `craft.luminolsuki.moe.evil.com` 也当成旧域，等于给钓鱼域放行通知页。
 */
describe('legacy-notice', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-theme')
    delete document.body.dataset.legacyNotice
    delete document.body.dataset.theme
    document.body.innerHTML = ''
  })

  it('精确命中旧域', () => {
    expect(isLegacyHost('craft.luminolsuki.moe')).toBe(true)
  })

  it('新域、相似域、本地开发都不命中', () => {
    expect(isLegacyHost('luminolcraft.com')).toBe(false)
    expect(isLegacyHost('craft.luminolsuki.moe.evil.com')).toBe(false)
    expect(isLegacyHost('localhost')).toBe(false)
    expect(isLegacyHost('127.0.0.1')).toBe(false)
  })

  it('渲染通知页：标题、新域名、跳转按钮', () => {
    document.body.innerHTML = '<div id="app"></div>'

    mountLegacyNotice()

    const html = document.body.innerHTML
    expect(html).toContain('站点已迁移至新域名')
    expect(html).toContain('luminolcraft.com')
    expect(html).toContain('href="https://luminolcraft.com"')
    expect(html).not.toContain('id="app"') // 原 SPA 挂载点被整页替换
    expect(document.body.dataset.legacyNotice).toBe('')
    expect(document.title).toBe('站点已迁移 · LuminolCraft')
  })

  it('沿用 index.html 已判定的主题，不强行覆盖用户选择', () => {
    document.documentElement.setAttribute('data-theme', 'light')

    mountLegacyNotice()

    expect(document.body.dataset.theme).toBe('light')
  })
})
