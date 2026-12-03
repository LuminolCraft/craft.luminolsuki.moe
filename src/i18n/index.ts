import { createI18n } from 'vue-i18n'
import type { Composer } from 'vue-i18n'
import zh from './locales/zh'

// 从localStorage获取保存的语言，如果没有则使用默认语言
const savedLocale = localStorage.getItem('locale')
const defaultLocale = savedLocale === 'en' ? 'en' : 'zh'

// 创建i18n实例
const i18n = createI18n({
  legacy: false, // 使用组合式API
  locale: defaultLocale, // 默认语言
  fallbackLocale: 'en', // 回退语言
  messages: {
    zh
  }
})

/**
 * 英文包按需加载。
 *
 * 站点中文用户占绝对多数，而 en.ts 有 54KB 源文本，没必要人人首包都背一份。
 * 只有两种情况会用到：① localStorage 里存的是 en（bootstrap 在 mount 前等它）
 * ② 用户点语言切换。加载完塞进 composer，之后所有 $t 立即可用。
 */
let enLoading: Promise<void> | null = null

// messages 只给 zh 时，composer 的 locale / message schema 会被推断成只有 'zh'；
// 这里放宽成普通 Composer，才能动态塞 en 语言包
const composer = i18n.global as unknown as Composer

/** 当前语言（只可能是 zh / en） */
export function currentLocale(): 'zh' | 'en' {
  return composer.locale.value === 'en' ? 'en' : 'zh'
}

export function ensureEnLocale(): Promise<void> {
  if (composer.availableLocales.includes('en')) return Promise.resolve()
  enLoading ??= import('./locales/en').then((mod) => {
    composer.setLocaleMessage('en', mod.default)
  })
  return enLoading
}

export default i18n
