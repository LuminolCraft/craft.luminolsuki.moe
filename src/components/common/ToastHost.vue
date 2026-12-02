<template>
  <!-- 全局 toast 落点：导航栏下方右上角，新条目在最上面；每条从右滑入、向右滑出 -->
  <div class="toast-host" aria-live="polite">
    <SwipeToast
      v-for="item in toast.items"
      :key="item.id"
      :title="item.title"
      :description="item.description ?? ''"
      :duration="item.duration"
      :background="THEME.card"
      :color="THEME.ink"
      :fuse-color="fuseOf(item.variant)"
      :width="356"
      :radius="12"
      :action-label="item.actionLabel ?? ''"
      close-button
      inline
      @close="toast.remove(item.id)"
      @action="onAction(item)"
    />
  </div>
</template>

<script setup lang="ts">
import SwipeToast from '@/components/bits/SwipeToast.vue'
import { useToastStore, type ToastVariant } from '@/stores/toast'

/**
 * 全站消息提示宿主：挂在 App 根部一次即可，业务侧只调 useToastStore()。
 * 颜色全部指向主题变量，深浅主题自动跟随（不写死 hex）。
 */
const toast = useToastStore()

const THEME = {
  card: 'var(--card-bg)',
  ink: 'var(--text-color)',
  /** 进度条颜色 = 提示语义色：信息紫 / 成功绿 / 失败红，一眼能分出轻重 */
  info: 'var(--primary-color)',
  success: 'var(--success-color, #30a46c)',
  error: 'var(--error-color, #e5484d)',
} as const

function onAction(item: { id: number; onAction?: () => void }) {
  item.onAction?.()
  toast.remove(item.id)
}

function fuseOf(variant: ToastVariant) {
  return variant === 'success' ? THEME.success : variant === 'error' ? THEME.error : THEME.info
}
</script>

<style scoped>
.toast-host {
  position: fixed;
  right: 32px;
  /* 导航栏 64px + 16px：既不压导航，也不和右下角的 AI 助手/弹窗抢位置 */
  top: calc(64px + 16px);
  z-index: 999999999;
  display: flex;
  /* 新的在最上面，旧的往下让 */
  flex-direction: column-reverse;
  align-items: flex-end;
  gap: 10px;
  width: min(356px, calc(100vw - 64px));
  pointer-events: none;
}
.toast-host > * {
  pointer-events: auto;
}

@media (max-width: 600px) {
  .toast-host {
    right: 16px;
    top: calc(56px + 12px);
    width: min(356px, calc(100vw - 32px));
  }
}
</style>
