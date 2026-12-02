import { onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useNotificationsStore } from '@/stores/notifications'
import { useToastStore } from '@/stores/toast'
import { markVisit, readLastVisit, useActivityTrail } from '@/composables/useActivityTrail'
import { readComposeDraft } from '@/composables/useComposeDraft'

/** 离开多久才算「回来」：太短没必要打扰，隔天旧记录也没什么意义 */
const AWAY_MS = 30 * 60_000

/**
 * 回到网站时的「继续上次」。
 *
 * 早先是一个只会提示「上次看过哪条新闻」的小弹窗，news 改服务端数据源时被当成孤儿删了。
 * 现在改挂到全站 toast（Vue Bits 的 SwipeToast）上，内容换成用户自己做过的事：
 * 未发布的公告草稿 > 最近一次操作（发布 / 封禁 / 删除 / 阅读）> 未读通知。
 * 只推一条，带「继续」按钮，不自动消失（duration 0）—— 走开就没了的东西不叫继续。
 */
export function useResumeOnReturn() {
  const { t } = useI18n()
  const router = useRouter()
  const auth = useAuthStore()
  const notifications = useNotificationsStore()
  const toast = useToastStore()
  const { activities } = useActivityTrail()

  const lastSeen = readLastVisit()
  let fired = false

  function pick(): { title: string; to: string; more: number } | null {
    // 1) 没发出去的草稿：唯一「不接着做就会丢」的东西
    const draft = readComposeDraft()
    const entries = activities.value.filter((a) => !!a.to)
    if (draft) {
      return {
        title: draft.title.trim() || t('resume.untitledDraft'),
        to: '/admin/notifications?draft=1',
        more: entries.length,
      }
    }
    // 2) 最近一动作
    const recent = entries[0]
    if (recent?.to) return { title: recent.title, to: recent.to, more: entries.length - 1 }
    // 3) 未读通知
    if (notifications.unreadCount > 0) {
      return {
        title: t('resume.unread', { n: notifications.unreadCount }),
        to: '/notifications',
        more: 0,
      }
    }
    return null
  }

  function fire() {
    if (fired || !auth.isAuthenticated) return
    const item = pick()
    if (!item) return
    fired = true

    const extra = item.more > 0 ? ` · ${t('resume.more', { n: item.more })}` : ''
    toast.push({
      variant: 'info',
      title: t('resume.title'),
      description: `${item.title}${extra}`,
      actionLabel: t('resume.action'),
      duration: 0,
      onAction: () => void router.push(item.to),
    })
  }

  onMounted(() => {
    const away = lastSeen !== null && Date.now() - lastSeen > AWAY_MS
    // 先把本次到访时间写掉，下次回来才有「离开多久」
    markVisit()
    if (!away) return

    // 首屏 auth 初始化是异步的：等「初始化完成 + 已登录」同时成立再弹，
    // 只盯 initialized 会漏掉 me 晚一步落地的情形（跨标签页恢复、OAuth 回调）
    const stop = watch(
      [() => auth.initialized, () => auth.isAuthenticated],
      ([ready, authed]) => {
        if (!ready || !authed) return
        stop()
        window.setTimeout(fire, 700)
      },
      { immediate: true },
    )
  })
}
