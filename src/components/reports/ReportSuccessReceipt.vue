<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ReportReceipt } from './report-types'

const props = defineProps<{ receipt: ReportReceipt }>()
const emit = defineEmits<{ viewMine: []; again: [] }>()
const { t, locale } = useI18n()

const submittedAt = computed(() => {
  const lang = locale.value.toLowerCase().startsWith('en') ? 'en-US' : 'zh-CN'
  return new Intl.DateTimeFormat(lang, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(props.receipt.createdAt))
})
</script>

<template>
  <section class="report-receipt report-panel" aria-labelledby="report-receipt-title">
    <!-- 与工单请求浮层同款的成功标记：圆形弹出 + 圆环描边 + 对勾延迟描绘。 -->
    <div class="report-receipt__success-mark" aria-hidden="true">
      <svg viewBox="0 0 56 56"><circle cx="28" cy="28" r="24" /><path d="m17 28 7 7 15-16" /></svg>
    </div>
    <p class="report-eyebrow">{{ t('reports.create.success.eyebrow') }}</p>
    <h2 id="report-receipt-title" class="report-section-title" tabindex="-1">
      {{ t('reports.create.success.title') }}
    </h2>
    <p class="report-receipt__desc">{{ t('reports.create.success.description') }}</p>

    <div class="report-receipt__code">
      <span>{{ t('reports.create.success.codeLabel') }}</span>
      <strong class="report-mono">{{ props.receipt.id }}</strong>
    </div>

    <dl class="report-receipt__summary">
      <div>
        <dt>{{ t('reports.create.success.target') }}</dt>
        <dd class="report-mono">{{ props.receipt.targetPlayerName }}</dd>
      </div>
      <div>
        <dt>{{ t('reports.create.success.category') }}</dt>
        <dd>{{ t(`reports.category.${props.receipt.category}`) }}</dd>
      </div>
      <div>
        <dt>{{ t('reports.create.success.submittedAt') }}</dt>
        <dd>{{ submittedAt }}</dd>
      </div>
      <div>
        <dt>{{ t('reports.create.success.evidence') }}</dt>
        <dd>{{ t('reports.create.success.evidenceCount', { n: props.receipt.evidenceCount }) }}</dd>
      </div>
    </dl>

    <p class="report-notice report-notice--warn">{{ t('reports.create.success.notice') }}</p>

    <div class="report-receipt__actions">
      <button type="button" class="report-btn" data-test="receipt-again" @click="emit('again')">
        {{ t('reports.create.success.again') }}
      </button>
      <button
        type="button"
        class="report-btn report-btn--primary"
        data-test="receipt-view-mine"
        @click="emit('viewMine')"
      >
        {{ t('reports.create.success.viewMine') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.report-receipt {
  padding: 26px 28px;
  animation: report-result-in 180ms ease both;
}

.report-receipt__success-mark {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-bottom: 3px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--success-color, #00a98f) 12%, transparent);
  color: var(--success-color, #00a98f);
  animation: report-success-pop 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.report-receipt__success-mark svg {
  width: 32px;
  height: 32px;
  overflow: visible;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.report-receipt__success-mark circle {
  stroke-dasharray: 151;
  stroke-dashoffset: 151;
  animation: report-success-draw 0.7s 0.08s ease forwards;
}

.report-receipt__success-mark path {
  stroke-dasharray: 34;
  stroke-dashoffset: 34;
  animation: report-success-draw 0.35s 0.42s ease forwards;
}

.report-receipt__desc {
  max-width: 62ch;
  margin: 12px 0 18px;
  color: var(--report-muted);
  font-size: 14px;
  line-height: 1.65;
}

.report-receipt__code {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 11px 13px;
  border: 1px dashed var(--report-line-strong);
  border-radius: var(--report-radius-sm);
  background: var(--report-surface-soft);
  color: var(--report-muted);
  font-size: 12px;
}

.report-receipt__code strong {
  color: var(--report-ink);
  font-size: 14px;
  letter-spacing: 0.02em;
  overflow-wrap: anywhere;
  text-align: right;
}

.report-receipt__summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  margin: 16px 0;
  overflow: hidden;
  border: 1px solid var(--report-line);
  border-radius: var(--report-radius-sm);
  background: var(--report-line);
}

.report-receipt__summary > div {
  padding: 10px 12px;
  background: var(--report-surface-solid);
}

.report-receipt__summary dt {
  color: var(--report-muted);
  font-size: 12px;
}

.report-receipt__summary dd {
  margin: 3px 0 0;
  color: var(--report-ink);
  font-size: 14px;
  font-weight: 560;
  overflow-wrap: anywhere;
}

.report-receipt__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 18px;
}

@keyframes report-result-in {
  from {
    opacity: 0;
    transform: translateX(12px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes report-success-pop {
  from {
    opacity: 0;
    transform: scale(0.72);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes report-success-draw {
  to {
    stroke-dashoffset: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .report-receipt,
  .report-receipt__success-mark {
    animation: none;
  }

  .report-receipt__success-mark circle,
  .report-receipt__success-mark path {
    animation: none;
    stroke-dashoffset: 0;
  }
}

@media (max-width: 560px) {
  .report-receipt {
    padding: 20px 16px;
  }

  .report-receipt__summary {
    grid-template-columns: minmax(0, 1fr);
  }

  .report-receipt__actions .report-btn {
    flex: 1 1 130px;
  }
}
</style>
