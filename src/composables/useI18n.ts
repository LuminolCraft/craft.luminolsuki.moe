import { computed } from 'vue'
import { useI18n as useVueI18n } from 'vue-i18n'
import type { Ref, ComputedRef } from 'vue'
import { ensureEnLocale } from '@/i18n'

export type Lang = 'zh' | 'en'

export interface I18nContextValue {
  lang: ComputedRef<Lang>
  toggleLang: () => void
  t: (key: string) => string
}

export function useI18n(): I18nContextValue {
  const { locale, t } = useVueI18n()

  const lang = computed<Lang>(() => {
    const val = locale.value
    return val === 'en' ? 'en' : 'zh'
  })

  const toggleLang = () => {
    // 切到英文：先取回语言包再切，否则中间会闪一帧 key
    if (locale.value !== 'en') {
      void ensureEnLocale().then(() => {
        locale.value = 'en'
        localStorage.setItem('locale', 'en')
      })
      return
    }
    locale.value = 'zh'
    localStorage.setItem('locale', 'zh')
  }

  return { lang, toggleLang, t }
}
