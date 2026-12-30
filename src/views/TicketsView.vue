<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TicketPortal from '@/components/tickets/TicketPortal.vue'
import TicketDetail from '@/components/tickets/TicketDetail.vue'
import TicketQueue from '@/components/tickets/TicketQueue.vue'

const router = useRouter()
const route = useRoute()
const detailId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
const mode = computed<'portal' | 'detail' | 'manage' | 'manage-detail'>(() => {
  if (route.name === 'TicketManage') return 'manage'
  if (route.name === 'TicketManageDetail') return 'manage-detail'
  if (route.name === 'TicketDetail') return 'detail'
  return 'portal'
})

function openPersonalDetail(ticketId: string): void {
  void router.push({ name: 'TicketDetail', params: { id: ticketId } })
}

function openManageDetail(ticketId: string): void {
  void router.push({ name: 'TicketManageDetail', params: { id: ticketId } })
}
</script>

<template>
  <main class="tickets-page">
    <div class="tickets-page__inner">
      <TicketQueue
        v-if="mode === 'manage'"
        variant="modules"
        @open-detail="openManageDetail"
      />
      <TicketDetail
        v-else-if="mode === 'manage-detail' && detailId"
        :key="`manage-${detailId}`"
        variant="modules"
        perspective="staff"
        :ticket-id="detailId"
      />
      <TicketDetail
        v-else-if="mode === 'detail' && detailId"
        :key="`personal-${detailId}`"
        variant="modules"
        perspective="reporter"
        :ticket-id="detailId"
      />
      <TicketPortal v-else variant="modules" @open-detail="openPersonalDetail" />
    </div>
  </main>
</template>

<style scoped>
.tickets-page {
  --ticket-canvas: var(--background-color, #fafafa);
  --ticket-surface: var(--card-bg, #fff);
  --ticket-surface-soft: #f5f4f8;
  --ticket-soft: var(--ticket-surface-soft);
  --ticket-ink: var(--text-color, #191423);
  --ticket-muted: var(--text-secondary, #777181);
  --ticket-line: var(--border-color, rgba(25, 20, 35, 0.11));
  --ticket-accent: var(--primary-color, #6d4fd0);
  --ticket-accent-soft: rgba(109, 79, 208, 0.08);
  --ticket-on-accent: #fff;
  --ticket-danger: #b53640;
  --ticket-danger-bg: rgba(196, 59, 69, 0.06);
  --ticket-danger-border: rgba(196, 59, 69, 0.26);
  --ticket-warning: #96620d;
  --ticket-warning-mark: #c08119;
  --ticket-warning-bg: rgba(192, 129, 25, 0.07);
  --ticket-warning-border: rgba(192, 129, 25, 0.23);
  --ticket-status-neutral: #6f7480;
  --ticket-status-neutral-bg: rgba(113, 118, 130, 0.09);
  --ticket-status-progress: #694dc0;
  --ticket-status-progress-bg: rgba(109, 79, 208, 0.1);
  --ticket-status-waiting: #a26809;
  --ticket-status-waiting-bg: rgba(199, 132, 22, 0.1);
  --ticket-status-suspended: #656a78;
  --ticket-status-suspended-bg: rgba(98, 102, 117, 0.1);
  --ticket-status-resolved: #00876c;
  --ticket-status-resolved-bg: rgba(0, 155, 124, 0.1);
  --ticket-status-closed: #737681;
  --ticket-status-closed-bg: rgba(100, 103, 113, 0.09);
  --ticket-success: var(--ticket-status-resolved);
  --ticket-radius: 12px;
  --ticket-gap: 22px;
  --ticket-card-pad: 20px;
  --ticket-shadow: 0 1px 2px rgba(20, 16, 32, 0.04), 0 8px 24px -16px rgba(20, 16, 32, 0.16);
  min-height: 100dvh;
  padding: calc(64px + 24px) clamp(16px, 1.8vw, 28px) 56px;
  background: var(--background-color, #fafafa);
  color: var(--text-color, #191423);
}

:global(html[data-theme='dark'] .tickets-page) {
  --ticket-surface: #101013;
  --ticket-surface-soft: #17171c;
  --ticket-soft: var(--ticket-surface-soft);
  --ticket-ink: #f4f1fa;
  --ticket-muted: #a19bab;
  --ticket-line: rgba(235, 231, 245, 0.13);
  --ticket-accent: #b7a0ff;
  --ticket-accent-soft: rgba(183, 160, 255, 0.1);
  --ticket-on-accent: #191423;
  --ticket-danger: #ff9aa2;
  --ticket-danger-bg: rgba(255, 116, 128, 0.12);
  --ticket-danger-border: rgba(255, 154, 162, 0.3);
  --ticket-warning: #f4c978;
  --ticket-warning-mark: #d7ad52;
  --ticket-warning-bg: rgba(215, 173, 82, 0.12);
  --ticket-warning-border: rgba(215, 173, 82, 0.3);
  --ticket-status-neutral: #b9bdc6;
  --ticket-status-neutral-bg: rgba(224, 227, 234, 0.12);
  --ticket-status-progress: #d0c0ff;
  --ticket-status-progress-bg: rgba(183, 160, 255, 0.16);
  --ticket-status-waiting: #f3ce85;
  --ticket-status-waiting-bg: rgba(215, 173, 82, 0.16);
  --ticket-status-suspended: #c3c6ce;
  --ticket-status-suspended-bg: rgba(195, 198, 206, 0.13);
  --ticket-status-resolved: #7ad8bf;
  --ticket-status-resolved-bg: rgba(44, 192, 151, 0.16);
  --ticket-status-closed: #b7bbc5;
  --ticket-status-closed-bg: rgba(183, 187, 197, 0.12);
  --ticket-success: var(--ticket-status-resolved);
  --ticket-shadow: 0 1px 0 rgba(255, 255, 255, 0.035), 0 12px 32px -20px rgba(0, 0, 0, 0.55);
}

.tickets-page__inner {
  width: min(100%, 1680px);
  margin: 0 auto;
}

@media (max-width: 720px) {
  .tickets-page {
    padding: calc(56px + 18px) 12px 40px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tickets-page *,
  .tickets-page *::before,
  .tickets-page *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
