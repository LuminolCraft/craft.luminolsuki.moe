<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ReportEvidence } from '@/types/nexus'

const props = defineProps<{
  evidence: ReportEvidence[]
  previews: Record<string, string>
  previewFailures: Record<string, boolean>
}>()

const { t } = useI18n()
const activeIndex = ref(0)

watch(
  () => props.evidence.map((item) => item.id).join('|'),
  () => {
    activeIndex.value = 0
  },
)

const active = computed<ReportEvidence | null>(() => props.evidence[activeIndex.value] ?? null)

function isFrameSet(item: ReportEvidence): boolean {
  return props.evidence.filter((entry) => entry.setId === item.setId).length > 1
}
</script>

<template>
  <div v-if="props.evidence.length === 0" class="report-evidence__empty">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <rect x="3.8" y="5.2" width="16.4" height="13.6" rx="2.2" stroke="currentColor" stroke-width="1.6" />
      <path d="m5 16 4.2-4.1 3.1 2.9 2.7-2.5 4 3.7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="15.8" cy="9.3" r="1.2" fill="currentColor" />
    </svg>
    <span>{{ t('community.reports.noEvidence') }}</span>
  </div>

  <div v-else class="report-evidence">
    <figure v-if="active" class="report-evidence__main">
      <Transition name="report-fade" mode="out-in">
        <img
          v-if="props.previews[active.id]"
          :key="`${active.id}-image`"
          :src="props.previews[active.id]"
          :alt="t('community.reports.evidence.alt', { filename: active.filename })"
          class="report-evidence__image"
        />
        <div
          v-else
          :key="`${active.id}-placeholder`"
          class="report-evidence__placeholder"
          :class="{ 'is-failed': props.previewFailures[active.id] }"
          role="status"
          aria-live="polite"
        >
          <template v-if="props.previewFailures[active.id]">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <rect x="3.8" y="5.2" width="16.4" height="13.6" rx="2.2" stroke="currentColor" stroke-width="1.6" />
              <path d="m5.5 6 13 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
            <span>{{ t('community.reports.evidence.unavailable') }}</span>
          </template>
          <template v-else>
            <span class="report-skeleton report-evidence__placeholder-skeleton" aria-hidden="true"></span>
            <span class="report-sr-only">{{ t('community.reports.evidence.loading') }}</span>
          </template>
        </div>
      </Transition>
      <figcaption class="report-evidence__caption">
        <span class="report-mono">{{ activeIndex + 1 }} / {{ props.evidence.length }}</span>
        <span class="report-evidence__filename">{{ active.filename }}</span>
      </figcaption>
    </figure>

    <div class="report-evidence__thumbs" role="group" :aria-label="t('community.reports.evidence.thumbsLabel')">
      <button
        v-for="(item, index) in props.evidence"
        :key="item.id"
        type="button"
        class="report-evidence__thumb"
        :class="{ 'is-active': index === activeIndex }"
        :aria-pressed="index === activeIndex"
        :aria-label="t('community.reports.evidence.thumbLabel', { index: index + 1, filename: item.filename })"
        @click="activeIndex = index"
      >
        <img v-if="props.previews[item.id]" :src="props.previews[item.id]" alt="" />
        <span v-else class="report-evidence__thumb-placeholder" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none">
            <rect x="3.8" y="5.2" width="16.4" height="13.6" rx="2.2" stroke="currentColor" stroke-width="1.6" />
          </svg>
        </span>
        <span class="report-evidence__thumb-index report-mono">{{ String(index + 1).padStart(2, '0') }}</span>
        <span v-if="isFrameSet(item)" class="report-evidence__frame report-mono">
          {{ t('community.reports.evidence.frame', { n: item.setIndex + 1 }) }}
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.report-evidence {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.report-evidence__main {
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--report-line);
  border-radius: 10px;
  background: var(--report-surface-soft);
}

.report-evidence__image {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: contain;
  background: color-mix(in srgb, #000 82%, var(--report-canvas));
}

.report-evidence__placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  aspect-ratio: 16 / 9;
  padding: 16px;
  background: var(--report-surface-soft);
  color: var(--report-muted);
  font-size: 12px;
  text-align: center;
}

.report-evidence__placeholder.is-failed {
  color: var(--report-muted);
}

.report-evidence__placeholder-skeleton {
  width: min(100%, 320px);
  aspect-ratio: 16 / 9;
}

.report-evidence__caption {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 9px;
  padding: 8px 11px;
  border-top: 1px solid var(--report-line);
  color: var(--report-muted);
  font-size: 12px;
}

.report-evidence__filename {
  min-width: 0;
  flex: 1 1 180px;
  overflow: hidden;
  color: var(--report-ink);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.report-evidence__thumbs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.report-evidence__thumb {
  position: relative;
  width: 84px;
  height: 54px;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--report-line);
  border-radius: 7px;
  background: var(--report-surface-soft);
  color: #fff;
  cursor: pointer;
  transition:
    border-color 150ms ease,
    transform 150ms ease;
}

.report-evidence__thumb:hover {
  border-color: var(--report-accent-strong);
  transform: translateY(-1px);
}

.report-evidence__thumb:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--report-accent));
  outline-offset: 2px;
}

.report-evidence__thumb.is-active {
  border-color: var(--report-accent);
  box-shadow: inset 0 0 0 2px var(--report-accent);
}

.report-evidence__thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.82;
}

.report-evidence__thumb.is-active img {
  opacity: 1;
}

.report-evidence__thumb-placeholder {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  color: var(--report-muted);
}

.report-evidence__thumb-index {
  position: absolute;
  left: 4px;
  bottom: 3px;
  padding: 1px 4px;
  border-radius: 4px;
  background: rgb(10 9 14 / 72%);
  font-size: 10px;
}

.report-evidence__frame {
  position: absolute;
  top: 3px;
  right: 3px;
  padding: 1px 4px;
  border-radius: 4px;
  background: rgb(10 9 14 / 72%);
  font-size: 9px;
}

.report-evidence__empty {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 92px;
  padding: 16px;
  border: 1px dashed var(--report-line-strong);
  border-radius: 10px;
  background: var(--report-surface-soft);
  color: var(--report-muted);
  font-size: 13px;
}

@media (max-width: 480px) {
  .report-evidence__thumb {
    width: 74px;
    height: 48px;
  }
}
</style>
