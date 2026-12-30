<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BranchedMenu, { type BranchedMenuItem } from '@/components/bits/BranchedMenu.vue'
import { Image01Icon, TextFontIcon, User02Icon } from '@hugeicons/core-free-icons'
import { type IconArray } from '@hugeicons/vue'
import type { ReportFlowStep } from './report-types'

const props = defineProps<{
  active: ReportFlowStep
  menuKey: number
  targetName: string
  categoryLabel: string
  evidenceCount: number
}>()

const emit = defineEmits<{ select: [value: string] }>()
const { t } = useI18n()

const flowMenuItems = computed<BranchedMenuItem[]>(() => [
  {
    label: t('reports.create.flow.root'),
    children: [
      {
        value: 'target',
        label: t('reports.create.flow.targetStep'),
        icon: User02Icon as IconArray,
      },
      {
        value: 'incident',
        label: t('reports.create.flow.incidentStep'),
        icon: TextFontIcon as IconArray,
      },
      {
        value: 'evidence',
        label: t('reports.create.flow.evidenceStep'),
        icon: Image01Icon as IconArray,
      },
    ],
  },
])

function handleSelect(value: string): void {
  emit('select', value)
}
</script>

<template>
  <aside class="report-guide" :aria-label="t('reports.create.flow.title')">
    <div class="report-guide__head">
      <p class="report-guide__code">{{ t('reports.create.flow.code') }}</p>
      <span class="report-guide__scope">{{ t('reports.create.flow.scope') }}</span>
    </div>
    <h2 class="report-guide__title">{{ t('reports.create.flow.title') }}</h2>
    <p class="report-guide__copy">{{ t('reports.create.flow.description') }}</p>

    <BranchedMenu
      :key="props.menuKey"
      :items="flowMenuItems"
      :default-open="0"
      :default-active="props.active"
      :active="props.active"
      color="var(--report-ink)"
      accent-color="var(--report-accent)"
      line-color="color-mix(in srgb, var(--report-ink) 22%, var(--report-canvas))"
      :width="420"
      :row-height="46"
      :indent="50"
      :trunk="14"
      :radius="10"
      :line-width="1.4"
      :font-size="14"
      :draw-duration="480"
      :fold-duration="320"
      class="report-guide__flow"
      @select="handleSelect"
    />

    <div class="report-guide__summary">
      <p class="report-guide__code">{{ t('reports.create.flow.liveSummary') }}</p>
      <div>
        <span>{{ t('reports.create.flow.targetLabel') }}</span>
        <strong :class="{ 'is-empty': !props.targetName }">
          {{ props.targetName || t('reports.create.flow.targetPending') }}
        </strong>
      </div>
      <div>
        <span>{{ t('reports.create.flow.categoryLabel') }}</span>
        <strong>{{ props.categoryLabel }}</strong>
      </div>
      <div>
        <span>{{ t('reports.create.flow.evidenceLabel') }}</span>
        <strong :class="{ 'is-empty': props.evidenceCount === 0 }">
          {{
            props.evidenceCount > 0
              ? t('reports.create.flow.evidenceReady', { n: props.evidenceCount })
              : t('reports.create.flow.evidencePending')
          }}
        </strong>
      </div>
    </div>

    <p class="report-guide__note">
      <span aria-hidden="true">◌</span>
      {{ t('reports.create.flow.note') }}
    </p>
  </aside>
</template>

<style scoped>
.report-guide {
  position: sticky;
  top: 88px;
  display: grid;
  align-content: start;
  align-self: start;
  gap: 16px;
  min-width: 0;
  padding: 10px 0 10px clamp(22px, 2.4vw, 36px);
  border-left: 1px solid var(--report-line);
}

.report-guide__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.report-guide__code,
.report-guide__scope {
  margin: 0;
  color: var(--report-muted);
  font: 500 11px/1.5 var(--report-mono);
  letter-spacing: 0.08em;
}

.report-guide__title {
  margin: 0;
  color: var(--report-ink);
  font-size: 24px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: -0.035em;
}

.report-guide__copy {
  margin: -6px 0 0;
  color: var(--report-muted);
  font-size: 13px;
  line-height: 1.6;
}

.report-guide__flow {
  width: 100%;
}

.report-guide :deep(.bm) {
  width: 100%;
  max-width: 100%;
}

.report-guide__summary {
  display: grid;
  gap: 10px;
  padding-top: 16px;
  border-top: 1px solid var(--report-line);
}

.report-guide__summary > div {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 10px;
  align-items: baseline;
}

.report-guide__summary > div > span {
  color: var(--report-muted);
  font-size: 12px;
}

.report-guide__summary > div > strong {
  overflow: hidden;
  color: var(--report-ink);
  font-size: 14px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.report-guide__summary > div > strong.is-empty {
  color: var(--report-muted);
  font-weight: 400;
}

.report-guide__note {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin: 0;
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.5;
}

.report-guide__note > span {
  flex: 0 0 auto;
  color: var(--report-accent);
}

@media (max-width: 980px) {
  .report-guide {
    position: static;
    gap: 12px;
    padding: 16px 18px;
    border: 1px solid var(--report-line);
    border-radius: var(--report-radius);
    background: var(--report-surface);
    box-shadow: var(--report-shadow);
  }
}

@media (max-width: 768px) {
  .report-guide__title {
    font-size: 22px;
  }
}
</style>
