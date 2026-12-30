<script setup lang="ts">
/**
 * 我的举报 · 单条记录（玩家本人视角）。
 *
 * 只渲染 `GET /me/reports/:id` 返回的 MyReport：状态、经过、外链、附件、
 * 对举报人可见的结案说明。内部备注、逐票明细、目标 UUID 后端不会下发给举报人。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ReportEvidenceGallery from './ReportEvidenceGallery.vue'
import type { MyReport, ReportStatus } from '@/types/nexus'

const props = defineProps<{
  report: MyReport
  previews: Record<string, string>
  previewFailures: Record<string, boolean>
  refreshing?: boolean
}>()

const emit = defineEmits<{ refresh: [] }>()

const { t, locale } = useI18n()

const isPending = computed(() => props.report.status === 'pending')
const isBanned = computed(() => props.report.status === 'banned')
const outcomeFallback = computed(() =>
  isBanned.value ? t('reports.mine.banFallback') : t('reports.mine.rejectFallback'),
)
const outcomeMessage = computed(() => props.report.resolutionMessage?.trim() || outcomeFallback.value)

function formatTime(ms: number | null | undefined): string {
  if (!ms) return '—'
  return new Intl.DateTimeFormat(locale.value === 'en' ? 'en-US' : 'zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms))
}

function statusLabel(status: ReportStatus): string {
  return t(`reports.status.${status}`)
}
</script>

<template>
  <article class="report-mine-detail" data-test="my-report-detail" :data-status="report.status">
    <header class="report-mine-detail__head">
      <div class="report-mine-detail__identity">
        <div class="report-mine-detail__tags">
          <span class="report-badge" :data-status="report.status">{{ statusLabel(report.status) }}</span>
          <span class="report-chip">{{ t(`reports.category.${report.category}`) }}</span>
        </div>
        <h2 class="report-mine-detail__target">{{ report.targetPlayerName }}</h2>
        <p class="report-mine-detail__id">
          <span>{{ t('reports.mine.recordId') }}</span>
          <code class="report-mono">{{ report.id }}</code>
        </p>
      </div>
      <button
        type="button"
        class="report-btn report-btn--ghost report-btn--small report-mine-detail__refresh"
        data-test="my-report-refresh"
        :disabled="refreshing"
        @click="emit('refresh')"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
          <path
            d="M19.2 12a7.2 7.2 0 1 1-2.2-5.2M19.2 4.6v4h-4"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        {{ refreshing ? t('reports.mine.refreshing') : t('reports.mine.refresh') }}
      </button>
    </header>

    <ol class="report-mine-timeline">
      <li class="report-mine-timeline__step is-done">
        <span class="report-mine-timeline__dot" aria-hidden="true"></span>
        <div class="report-mine-timeline__copy">
          <strong>{{ t('reports.mine.stepSubmitted') }}</strong>
          <p class="report-mono">{{ formatTime(report.createdAt) }}</p>
        </div>
      </li>
      <li
        class="report-mine-timeline__step"
        :class="isPending ? 'is-current' : 'is-done'"
        :data-status="report.status"
      >
        <span class="report-mine-timeline__dot" aria-hidden="true"></span>
        <div class="report-mine-timeline__copy">
          <strong>{{ isPending ? t('reports.mine.stepPending') : statusLabel(report.status) }}</strong>
          <p :class="{ 'report-mono': !isPending }">
            {{ isPending ? t('reports.mine.stepPendingTime') : formatTime(report.resolvedAt) }}
          </p>
        </div>
      </li>
    </ol>

    <section class="report-mine-detail__block" aria-labelledby="report-mine-incident-title">
      <h3 id="report-mine-incident-title" class="report-mine-detail__heading">
        {{ t('reports.mine.incidentTitle') }}
      </h3>
      <p class="report-mine-detail__desc">{{ report.description }}</p>
      <p
        v-if="report.linkUrl"
        class="report-mine-detail__legacy-link"
        data-test="my-report-legacy-link"
        role="note"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
          <path
            d="M10.2 13.8a4.2 4.2 0 0 0 5.9 0l2.4-2.4a4.2 4.2 0 0 0-5.9-5.9l-1 1M13.8 10.2a4.2 4.2 0 0 0-5.9 0l-2.4 2.4a4.2 4.2 0 0 0 5.9 5.9l1-1M4.5 4.5l15 15"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <span>{{ t('reports.mine.legacyLinkDisabled') }}</span>
      </p>
    </section>

    <section class="report-mine-detail__block" aria-labelledby="report-mine-evidence-title">
      <div class="report-mine-detail__heading-row">
        <h3 id="report-mine-evidence-title" class="report-mine-detail__heading">
          {{ t('reports.mine.evidenceTitle') }}
          <span v-if="report.evidence.length > 0" class="report-mono">
            （{{ report.evidence.length }}）
          </span>
        </h3>
        <span class="report-hint">{{ t('reports.mine.evidenceHint') }}</span>
      </div>
      <div v-if="report.evidence.length > 0" class="report-mine-detail__gallery">
        <ReportEvidenceGallery
          :evidence="report.evidence"
          :previews="previews"
          :preview-failures="previewFailures"
        />
      </div>
      <div v-else class="report-mine-detail__no-evidence">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
          <rect x="3.8" y="5.2" width="16.4" height="13.6" rx="2.2" stroke="currentColor" stroke-width="1.6" />
          <path
            d="m5 16 4.2-4.1 3.1 2.9 2.7-2.5 4 3.7"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle cx="15.8" cy="9.3" r="1.2" fill="currentColor" />
        </svg>
        <span>{{ t('reports.mine.noEvidence') }}</span>
      </div>
      <p class="report-hint report-mine-detail__purge">{{ t('reports.mine.evidencePurgeNote') }}</p>
    </section>

    <section
      v-if="isPending"
      class="report-mine-outcome report-mine-outcome--pending"
      aria-labelledby="report-mine-outcome-title"
    >
      <span class="report-mine-outcome__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none">
          <circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.7" />
          <path d="M12 7.6V12l3 1.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </span>
      <div class="report-mine-outcome__main">
        <h3 id="report-mine-outcome-title" class="report-mine-outcome__title">
          {{ t('reports.mine.pendingTitle') }}
        </h3>
        <p class="report-mine-outcome__body">{{ t('reports.mine.pendingHint') }}</p>
      </div>
    </section>

    <section
      v-else
      class="report-mine-outcome"
      :data-status="report.status"
      aria-labelledby="report-mine-outcome-title"
    >
      <span class="report-mine-outcome__stamp">{{ statusLabel(report.status) }}</span>
      <div class="report-mine-outcome__main">
        <h3 id="report-mine-outcome-title" class="report-mine-outcome__title">
          {{ t('reports.mine.outcomeTitle') }} · {{ statusLabel(report.status) }}
        </h3>
        <p class="report-mine-outcome__label">{{ t('reports.mine.messageLabel') }}</p>
        <p class="report-mine-outcome__message" data-test="my-report-outcome">{{ outcomeMessage }}</p>
        <p class="report-mine-outcome__time">
          <span>{{ t('reports.mine.resolvedLabel') }}</span>
          <span class="report-mono">{{ formatTime(report.resolvedAt) }}</span>
        </p>
      </div>
    </section>

    <footer class="report-mine-detail__foot">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
        <rect x="5.2" y="10.4" width="13.6" height="9.2" rx="2.2" stroke="currentColor" stroke-width="1.6" />
        <path d="M8.2 10.4V8.2a3.8 3.8 0 0 1 7.6 0v2.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
      </svg>
      <p>{{ t('reports.mine.privacy') }}</p>
    </footer>
  </article>
</template>

<style scoped>
.report-mine-detail {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}

.report-mine-detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.report-mine-detail__identity {
  min-width: 0;
}

.report-mine-detail__tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.report-mine-detail__target {
  margin: 10px 0 0;
  color: var(--report-ink);
  font-size: 26px;
  font-weight: 650;
  letter-spacing: -0.035em;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.report-mine-detail__id {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin: 7px 0 0;
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.5;
}

.report-mine-detail__id code {
  color: var(--report-muted);
  font-size: 11.5px;
  letter-spacing: 0.01em;
  overflow-wrap: anywhere;
}

.report-mine-detail__refresh {
  flex: 0 0 auto;
  margin-top: -3px;
}

.report-mine-timeline {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 14px 16px;
  list-style: none;
  border: 1px solid var(--report-line);
  border-radius: 10px;
  background: var(--report-surface-soft);
}

.report-mine-timeline__step {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding-bottom: 15px;
}

.report-mine-timeline__step:last-child {
  padding-bottom: 0;
}

.report-mine-timeline__step::before {
  position: absolute;
  top: 15px;
  bottom: 0;
  left: 4px;
  width: 1px;
  background: var(--report-line-strong);
  content: '';
}

.report-mine-timeline__step:last-child::before {
  display: none;
}

.report-mine-timeline__dot {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  width: 10px;
  height: 10px;
  margin-top: 4px;
  border: 2px solid var(--report-line-strong);
  border-radius: 50%;
  background: var(--report-surface-solid);
}

.report-mine-timeline__step.is-done .report-mine-timeline__dot {
  border-color: var(--report-accent);
  background: var(--report-accent);
}

.report-mine-timeline__step.is-done::before {
  background: var(--report-accent-strong);
}

.report-mine-timeline__step[data-status='banned'].is-done .report-mine-timeline__dot {
  border-color: var(--report-positive);
  background: var(--report-positive);
}

.report-mine-timeline__step[data-status='rejected'].is-done .report-mine-timeline__dot {
  border-color: var(--report-neutral);
  background: var(--report-neutral);
}

.report-mine-timeline__step.is-current .report-mine-timeline__dot {
  border-color: var(--report-warn);
  background: var(--report-warn-soft);
  animation: report-mine-pulse 2.4s ease-in-out infinite;
}

@keyframes report-mine-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 3px var(--report-warn-soft);
  }

  50% {
    box-shadow: 0 0 0 6px transparent;
  }
}

.report-mine-timeline__copy {
  min-width: 0;
}

.report-mine-timeline__copy strong {
  display: block;
  color: var(--report-ink);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.report-mine-timeline__copy p {
  margin: 2px 0 0;
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.5;
}

.report-mine-detail__block {
  padding-top: 18px;
  border-top: 1px solid var(--report-line);
}

.report-mine-detail__heading {
  margin: 0;
  color: var(--report-ink);
  font-size: 15px;
  font-weight: 640;
  letter-spacing: -0.01em;
  line-height: 1.45;
}

.report-mine-detail__heading-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 12px;
}

.report-mine-detail__desc {
  margin: 10px 0 0;
  color: var(--report-ink);
  font-size: 14px;
  line-height: 1.8;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.report-mine-detail__legacy-link {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 11px;
  margin-bottom: 0;
  padding: 9px 11px;
  border: 1px dashed var(--report-line-strong);
  border-radius: 8px;
  background: var(--report-surface-soft);
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.65;
}

.report-mine-detail__legacy-link svg {
  flex: 0 0 auto;
  margin-top: 2px;
}

.report-mine-detail__legacy-link span {
  min-width: 0;
}

.report-mine-detail__gallery {
  margin-top: 10px;
}

.report-mine-detail__no-evidence {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 84px;
  margin-top: 10px;
  padding: 16px;
  border: 1px dashed var(--report-line-strong);
  border-radius: 10px;
  background: var(--report-surface-soft);
  color: var(--report-muted);
  font-size: 13px;
}

.report-mine-detail__purge {
  margin-top: 9px;
}

.report-mine-outcome {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px;
  border: 1px solid var(--report-line);
  border-radius: 12px;
  background: var(--report-surface-soft);
}

.report-mine-outcome--pending {
  border-color: var(--report-warn-line);
  background: var(--report-warn-soft);
}

.report-mine-outcome[data-status='banned'] {
  border-color: color-mix(in srgb, var(--report-positive) 24%, transparent);
  background: var(--report-positive-soft);
}

.report-mine-outcome__icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  border: 1px solid var(--report-warn-line);
  border-radius: 10px;
  background: var(--report-surface-solid);
  color: var(--report-warn);
}

.report-mine-outcome__stamp {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  min-width: 62px;
  min-height: 44px;
  padding: 8px 8px;
  border: 1px solid var(--report-line-strong);
  border-radius: 10px;
  background: var(--report-surface-solid);
  color: var(--report-neutral);
  font-size: 13px;
  font-weight: 650;
  letter-spacing: 0.02em;
  line-height: 1.3;
  text-align: center;
}

.report-mine-outcome[data-status='banned'] .report-mine-outcome__stamp {
  border-color: color-mix(in srgb, var(--report-positive) 32%, transparent);
  color: var(--report-positive);
}

.report-mine-outcome__main {
  min-width: 0;
  flex: 1 1 auto;
}

.report-mine-outcome__title {
  margin: 0;
  color: var(--report-ink);
  font-size: 15px;
  font-weight: 640;
  line-height: 1.45;
}

.report-mine-outcome__body {
  margin: 5px 0 0;
  color: var(--report-muted);
  font-size: 13px;
  line-height: 1.7;
}

.report-mine-outcome__label {
  margin: 10px 0 0;
  color: var(--report-muted);
  font-size: 11.5px;
  letter-spacing: 0.02em;
  line-height: 1.5;
}

.report-mine-outcome__message {
  margin: 4px 0 0;
  color: var(--report-ink);
  font-size: 14px;
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.report-mine-outcome__time {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin: 12px 0 0;
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.5;
}

.report-mine-outcome__time .report-mono {
  color: var(--report-ink);
  opacity: 0.82;
}

.report-mine-detail__foot {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding-top: 14px;
  border-top: 1px solid var(--report-line);
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.6;
}

.report-mine-detail__foot svg {
  flex: 0 0 auto;
  margin-top: 2px;
}

.report-mine-detail__foot p {
  margin: 0;
}

@media (max-width: 480px) {
  .report-mine-detail__target {
    font-size: 23px;
  }

  .report-mine-outcome {
    gap: 11px;
    padding: 13px;
  }

  .report-mine-outcome__stamp {
    min-width: 54px;
    font-size: 12px;
  }
}
</style>
