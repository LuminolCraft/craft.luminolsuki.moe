<script setup lang="ts">
import { computed, useTemplateRef, type CSSProperties } from 'vue'
import { usePreferredReducedMotion } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import Crosshair from '@/components/bits/Crosshair.vue'
import TechText from '@/components/bits/TechText.vue'
import { useBitsTokens } from '@/bits/bits-tokens'

defineProps<{ variant: string; open?: boolean }>()
const emit = defineEmits<{ start: [origin: { x: number; y: number }] }>()
const { t } = useI18n()
const bitsTokens = useBitsTokens()
const reducedMotion = usePreferredReducedMotion()
const actionRef = useTemplateRef<HTMLButtonElement>('action')
const signalRef = useTemplateRef<HTMLDivElement>('signal')
const showCrosshair = computed(() => reducedMotion.value !== 'reduce')
const signalTextStyle: CSSProperties = { width: '100%', height: '100%', display: 'block' }

function start(event: MouseEvent): void {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const hasPointer = event.clientX !== 0 || event.clientY !== 0
  emit('start', {
    x: hasPointer ? event.clientX : rect.left + rect.width / 2,
    y: hasPointer ? event.clientY : rect.top + rect.height / 2,
  })
}

defineExpose({ focus: () => actionRef.value?.focus() })
</script>

<template>
  <section class="ticket-request-entry" data-treatment="signal" aria-labelledby="ticket-request-entry-title">
    <h4 id="ticket-request-entry-title" class="sr-only">{{ t('ticketCenter.portal.newTicket') }}</h4>
    <div class="ticket-request-entry__interaction">
      <div ref="signal" class="ticket-request-entry__signal-wrap">
        <div class="ticket-request-entry__signal-stage">
          <div class="ticket-request-entry__signal-label" aria-hidden="true">
            <TechText
              text="REQUEST / OPEN"
              :style="signalTextStyle"
              :font-size="19"
              :font-weight="500"
              :color="bitsTokens.primary"
              :accent-color="bitsTokens.primary"
              :letter-spacing="0.01"
              :reach="96"
              :softness="0.76"
              :specks="3"
              :labels="false"
              :guides="false"
              :selection="false"
              :draggable="false"
              :click-kick="false"
              :sweep="false"
              intro="none"
            />
          </div>

          <button ref="action" type="button" class="ticket-request-entry__action ticket-request-entry__action--signal" @click="start">
            <span class="ticket-request-entry__signal-dot" aria-hidden="true"></span>
            <span class="ticket-request-entry__action-copy">
              <strong>{{ t('ticketCenter.portal.newTicket') }}</strong>
              <small>{{ t('ticketCenter.portal.newTicketHint') }}</small>
            </span>
            <span class="ticket-request-entry__arrow" aria-hidden="true">↗</span>
          </button>

          <Crosshair
            v-if="showCrosshair && signalRef"
            :container-ref="signalRef"
            :color="bitsTokens.primary"
            :opacity="0.46"
            :thickness="1"
            :gap="8"
            :fade="0.2"
            :smoothing="0.24"
            :show-coordinates="false"
            target-effect="lock"
            target-selector=".ticket-request-entry__action"
            :click-pulse="false"
          />
        </div>
      </div>
    </div>

  </section>
</template>

<style scoped>
.ticket-request-entry {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  color: var(--ticket-ink, #191423);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.ticket-request-entry__head { display: flex; align-items: center; gap: 9px; }
.ticket-request-entry__index {
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  border: 1px solid color-mix(in srgb, var(--ticket-accent, #6d4fd0) 28%, var(--ticket-line, transparent));
  border-radius: 6px;
  color: var(--ticket-accent, #6d4fd0);
  font: 500 11px var(--font-mono, var(--font-primary));
}
.ticket-ui__eyebrow {
  color: var(--ticket-accent, #6d4fd0);
  font: 500 12px/1.5 var(--font-mono, var(--font-primary));
  letter-spacing: 0.1em;
}
.ticket-request-entry h4 {
  margin: 2px 0 0;
  color: var(--ticket-ink, #191423);
  font-size: clamp(18px, 1.5vw, 21px);
  font-weight: 600;
  letter-spacing: -0.04em;
}
.ticket-request-entry__copy {
  margin: 0 0 4px;
  color: var(--ticket-muted, #777181);
  font-size: 14px;
  line-height: 1.55;
}

.ticket-request-entry__interaction,
.ticket-request-entry__signal-wrap { display: grid; min-width: 0; }
.ticket-request-entry__signal-stage {
  position: relative;
  display: grid;
  gap: 6px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--ticket-accent, #6d4fd0) 38%, var(--ticket-line, transparent));
  border-radius: 8px;
  background: color-mix(in srgb, var(--ticket-surface, #fff) 94%, var(--ticket-accent, #6d4fd0));
}
.ticket-request-entry__signal-label { width: 100%; height: 22px; color: var(--ticket-accent, #6d4fd0); }
.ticket-request-entry__signal-label :deep(canvas) { display: block; width: 100%; height: 100%; }

.ticket-request-entry__action {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  min-height: 50px;
  padding: 6px 13px;
  border: 1px solid var(--ticket-line, rgba(25, 20, 35, 0.11));
  border-radius: 8px;
  background: color-mix(in srgb, var(--ticket-surface, #fff) 88%, var(--ticket-accent, #6d4fd0));
  color: var(--ticket-ink, #191423);
  text-align: left;
  cursor: pointer;
  transition: background-color 180ms ease, border-color 180ms ease, transform 180ms ease;
}
.ticket-request-entry__action:hover,
.ticket-request-entry__action:focus-visible {
  border-color: color-mix(in srgb, var(--ticket-accent, #6d4fd0) 48%, var(--ticket-line, transparent));
  background: color-mix(in srgb, var(--ticket-surface, #fff) 88%, var(--ticket-accent, #6d4fd0));
}
.ticket-request-entry__action:focus-visible { outline: 2px solid var(--ticket-accent, #6d4fd0); outline-offset: 3px; }
.ticket-request-entry__signal-dot {
  width: 7px;
  height: 7px;
  margin-inline: 5px;
  border-radius: 50%;
  background: var(--ticket-accent, #6d4fd0);
  box-shadow: 0 0 0 3px var(--ticket-accent-soft, rgba(109, 79, 208, 0.08));
}
.ticket-request-entry__action-copy { display: grid; gap: 3px; min-width: 0; }
.ticket-request-entry__action-copy strong {
  overflow: hidden;
  color: var(--ticket-ink, #191423);
  font-size: 17px;
  font-weight: 650;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ticket-request-entry__action-copy small {
  overflow: hidden;
  color: var(--ticket-muted, #777181);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ticket-request-entry__arrow {
  color: var(--ticket-accent, #6d4fd0);
  font-size: 18px;
  transition: transform 170ms ease;
}
.ticket-request-entry__action:hover .ticket-request-entry__arrow { transform: translate(2px, -2px); }
.ticket-request-entry__signal-wrap :deep(.crosshair) { position: absolute; z-index: 2; pointer-events: none; }

.ticket-request-entry__foot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--ticket-line, rgba(25, 20, 35, 0.11));
  color: var(--ticket-muted, #777181);
  font: 500 12px/1.4 var(--font-mono, var(--font-primary));
  letter-spacing: 0.05em;
}
.ticket-request-entry__foot-index { color: var(--ticket-accent, #6d4fd0); }

@media (prefers-reduced-motion: reduce) {
  .ticket-request-entry, .ticket-request-entry * { transition: none !important; animation: none !important; }
}
</style>
