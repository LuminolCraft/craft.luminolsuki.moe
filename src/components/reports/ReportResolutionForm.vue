<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HoldButton from '@/components/bits/HoldButton.vue'
import type { ModeratorReport, ResolveReportInput } from '@/types/nexus'

const props = withDefaults(
  defineProps<{
    report: ModeratorReport
    resolving: boolean
    done: boolean
    errorText?: string
  }>(),
  { errorText: '' },
)

const emit = defineEmits<{
  resolve: [payload: ResolveReportInput]
}>()

const { t } = useI18n()
const UUID_RE =
  /^(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/

const action = ref<'ban' | 'reject'>('reject')
const banType = ref<'website' | 'minecraft' | 'chat'>('minecraft')
const reason = ref('')
const expiresDays = ref<string | number>('7')
const targetUuid = ref('')
const note = ref('')
const message = ref('')

const hasSnapshot = computed(() =>
  Boolean(props.report.targetMinecraftAccountId || props.report.targetMinecraftUuid),
)
const isBan = computed(() => action.value === 'ban')
const expiresDaysText = computed(() => String(expiresDays.value))
const daysNumber = computed(() => Number(expiresDays.value))
const daysValid = computed(
  () =>
    !isBan.value ||
    (expiresDaysText.value.trim() !== '' &&
      Number.isInteger(daysNumber.value) &&
      daysNumber.value >= 0 &&
      daysNumber.value <= 36500),
)
const reasonValid = computed(() => !isBan.value || reason.value.trim().length > 0)
const targetValid = computed(() => {
  if (!isBan.value || hasSnapshot.value) return true
  return UUID_RE.test(targetUuid.value.trim())
})
const targetEmpty = computed(
  () => isBan.value && !hasSnapshot.value && targetUuid.value.trim() === '',
)
const canSubmit = computed(
  () =>
    !props.resolving &&
    !props.done &&
    daysValid.value &&
    reasonValid.value &&
    targetValid.value,
)
const blockedHint = computed(() => {
  if (props.resolving) return t('community.reports.resolution.sending')
  if (isBan.value && !reasonValid.value) return t('community.reports.resolution.errors.reasonRequired')
  if (!daysValid.value) return t('community.reports.resolution.errors.daysInvalid')
  if (targetEmpty.value) return t('community.reports.resolution.errors.targetRequired')
  if (!targetValid.value) return t('community.reports.resolution.errors.uuidInvalid')
  return ''
})

function resetForm(): void {
  action.value = 'reject'
  banType.value = 'minecraft'
  reason.value = ''
  expiresDays.value = '7'
  targetUuid.value = ''
  note.value = ''
  message.value = ''
}

watch(
  () => props.report.id,
  () => resetForm(),
)

function buildPayload(): ResolveReportInput {
  const trimmedNote = note.value.trim()
  const trimmedMessage = message.value.trim()
  const payload: ResolveReportInput = { action: action.value }
  if (trimmedNote) payload.note = trimmedNote
  if (trimmedMessage) payload.message = trimmedMessage
  if (!isBan.value) return payload

  payload.type = banType.value
  payload.reason = reason.value.trim()
  if (daysNumber.value > 0) {
    payload.expiresAt = Date.now() + daysNumber.value * 86_400_000
  }
  if (!hasSnapshot.value) payload.minecraftUuid = targetUuid.value.trim()
  return payload
}

function confirmHold(): void {
  if (!canSubmit.value) return
  emit('resolve', buildPayload())
}
</script>

<template>
  <section class="report-resolution" aria-labelledby="report-resolution-title">
    <div class="report-resolution__head">
      <div>
        <p class="report-eyebrow">{{ t('community.reports.resolution.eyebrow') }}</p>
        <h3 id="report-resolution-title" class="report-resolution__title">
          {{ t('community.reports.resolution.title') }}
        </h3>
      </div>
      <span class="report-badge report-badge--plain report-badge--accent">
        {{ t('community.reports.adminOnly') }}
      </span>
    </div>

    <p v-if="props.errorText" class="report-notice report-notice--danger" role="alert">
      {{ props.errorText }}
    </p>

    <div class="report-resolution__choices" role="radiogroup" :aria-label="t('community.reports.resolution.action')">
      <label class="report-resolution__choice" :class="{ 'is-active': action === 'reject' }">
        <input v-model="action" class="report-sr-only" type="radio" value="reject" :disabled="props.resolving || props.done" />
        <span class="report-resolution__choice-title">{{ t('community.reports.resolution.reject') }}</span>
        <span class="report-hint">{{ t('community.reports.resolution.rejectHint') }}</span>
      </label>
      <label class="report-resolution__choice" :class="{ 'is-active': action === 'ban' }">
        <input v-model="action" class="report-sr-only" type="radio" value="ban" :disabled="props.resolving || props.done" />
        <span class="report-resolution__choice-title">{{ t('community.reports.resolution.ban') }}</span>
        <span class="report-hint">{{ t('community.reports.resolution.banHint') }}</span>
      </label>
    </div>

    <template v-if="isBan">
      <div class="report-resolution__grid">
        <label class="report-field">
          <span class="report-label">{{ t('community.reports.resolution.banType') }}</span>
          <select v-model="banType" class="report-input" :disabled="props.resolving || props.done">
            <option value="minecraft">{{ t('community.reports.resolution.types.minecraft') }}</option>
            <option value="website">{{ t('community.reports.resolution.types.website') }}</option>
            <option value="chat">{{ t('community.reports.resolution.types.chat') }}</option>
          </select>
        </label>
        <label class="report-field">
          <span class="report-label">{{ t('community.reports.resolution.days') }}</span>
          <input
            v-model="expiresDays"
            class="report-input"
            type="number"
            min="0"
            max="36500"
            step="1"
            inputmode="numeric"
            :disabled="props.resolving || props.done"
            :aria-invalid="!daysValid"
            :aria-describedby="!daysValid ? 'report-resolution-days-error' : 'report-resolution-days-hint'"
          />
          <span v-if="!daysValid" id="report-resolution-days-error" class="report-error" role="alert">
            {{ t('community.reports.resolution.errors.daysInvalid') }}
          </span>
          <span v-else id="report-resolution-days-hint" class="report-hint">
            {{ t('community.reports.resolution.daysHint') }}
          </span>
        </label>
      </div>

      <label class="report-field">
        <span class="report-label">{{ t('community.reports.resolution.reason') }}</span>
        <textarea
          v-model="reason"
          class="report-input"
          rows="2"
          maxlength="2000"
          :disabled="props.resolving || props.done"
          :class="{ 'report-input--invalid': !reasonValid }"
          :placeholder="t('community.reports.resolution.reasonPlaceholder')"
          :aria-invalid="!reasonValid"
          aria-describedby="report-resolution-reason-hint"
        />
        <span v-if="!reasonValid" id="report-resolution-reason-hint" class="report-error" role="alert">
          {{ t('community.reports.resolution.errors.reasonRequired') }}
        </span>
        <span v-else id="report-resolution-reason-hint" class="report-hint">
          {{ t('community.reports.resolution.reasonHint') }}
        </span>
      </label>

      <div v-if="hasSnapshot" class="report-resolution__snapshot">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
          <path d="M10.2 13.8a3.6 3.6 0 0 0 5.1 0l2.3-2.3a3.6 3.6 0 0 0-5.1-5.1l-1.1 1.1M13.8 10.2a3.6 3.6 0 0 0-5.1 0l-2.3 2.3a3.6 3.6 0 0 0 5.1 5.1l1.1-1.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
        </svg>
        <div>
          <strong>{{ t('community.reports.resolution.snapshotLinked') }}</strong>
          <span class="report-mono">{{ props.report.targetMinecraftAccountId ?? props.report.targetMinecraftUuid }}</span>
          <small>{{ t('community.reports.resolution.snapshotHint') }}</small>
        </div>
      </div>

      <div v-else class="report-resolution__unresolved">
        <p class="report-notice report-notice--warn">{{ t('community.reports.resolution.unresolvedHint') }}</p>
        <label class="report-field">
          <span class="report-label">{{ t('community.reports.resolution.targetUuid') }}</span>
          <input
            v-model="targetUuid"
            class="report-input report-mono"
            type="text"
            maxlength="40"
            autocomplete="off"
            spellcheck="false"
            :disabled="props.resolving || props.done"
            :class="{ 'report-input--invalid': !targetValid }"
            :placeholder="t('community.reports.resolution.targetUuidPlaceholder')"
            :aria-invalid="!targetValid"
            aria-describedby="report-resolution-uuid-hint"
          />
          <span v-if="targetEmpty" id="report-resolution-uuid-hint" class="report-hint">
            {{ t('community.reports.resolution.errors.targetRequired') }}
          </span>
          <span v-else-if="!targetValid" id="report-resolution-uuid-hint" class="report-error" role="alert">
            {{ t('community.reports.resolution.errors.uuidInvalid') }}
          </span>
          <span v-else id="report-resolution-uuid-hint" class="report-hint">
            {{ t('community.reports.resolution.targetUuidHint') }}
          </span>
        </label>
      </div>
    </template>

    <div class="report-resolution__grid">
      <label class="report-field">
        <span class="report-label">{{ t('community.reports.resolution.message') }}</span>
        <textarea
          v-model="message"
          class="report-input"
          rows="2"
          maxlength="1000"
          :disabled="props.resolving || props.done"
          :placeholder="t('community.reports.resolution.messagePlaceholder')"
        />
        <span class="report-hint">{{ t('community.reports.resolution.messageHint') }}</span>
      </label>
      <label class="report-field">
        <span class="report-label">{{ t('community.reports.resolution.note') }}</span>
        <textarea
          v-model="note"
          class="report-input"
          rows="2"
          maxlength="1000"
          :disabled="props.resolving || props.done"
          :placeholder="t('community.reports.resolution.notePlaceholder')"
        />
        <span class="report-hint">{{ t('community.reports.resolution.noteHint') }}</span>
      </label>
    </div>

    <div class="report-resolution__confirm">
      <div class="report-resolution__confirm-copy">
        <p :class="blockedHint ? 'report-error' : 'report-hint'" aria-live="polite">
          {{ blockedHint || t('community.reports.resolution.holdHint') }}
        </p>
      </div>
      <HoldButton
        class="report-resolution__hold"
        :label="t('community.reports.resolution.hold')"
        :done-label="t('community.reports.resolution.done')"
        :done="props.done"
        :disabled="!canSubmit"
        :duration="1000"
        :hold-timeout="1800"
        size="md"
        @hold="confirmHold"
      />
    </div>
  </section>
</template>

<style scoped>
.report-resolution {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 18px;
  padding-top: 18px;
  border-top: 1px solid var(--report-line);
}

.report-resolution__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.report-resolution__title {
  margin: 4px 0 0;
  color: var(--report-ink);
  font-size: 18px;
  font-weight: 620;
  letter-spacing: -0.02em;
}

.report-resolution__choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.report-resolution__choice {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  border: 1px solid var(--report-line);
  border-radius: var(--report-radius-sm);
  background: var(--report-surface-soft);
  cursor: pointer;
  transition:
    border-color 150ms ease,
    background-color 150ms ease,
    box-shadow 150ms ease;
}

.report-resolution__choice:hover {
  border-color: var(--report-line-strong);
}

.report-resolution__choice.is-active {
  border-color: var(--report-accent);
  background: var(--report-accent-soft);
  box-shadow: inset 0 0 0 1px var(--report-accent);
}

.report-resolution__choice:has(input:focus-visible) {
  outline: 2px solid var(--focus-ring-color, var(--report-accent));
  outline-offset: 2px;
}

.report-resolution__choice-title {
  color: var(--report-ink);
  font-size: 13px;
  font-weight: 620;
}

.report-resolution__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.report-resolution__snapshot,
.report-resolution__unresolved {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--report-line);
  border-radius: var(--report-radius-sm);
  background: var(--report-surface-soft);
}

.report-resolution__snapshot {
  flex-direction: row;
  align-items: flex-start;
  color: var(--report-accent-ink);
}

.report-resolution__snapshot > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.report-resolution__snapshot strong {
  color: var(--report-ink);
  font-size: 13px;
}

.report-resolution__snapshot span {
  overflow: hidden;
  color: var(--report-ink);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.report-resolution__snapshot small {
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.5;
}

.report-resolution__unresolved .report-notice {
  margin: 0;
}

.report-resolution__confirm {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px;
  border: 1px dashed var(--report-line-strong);
  border-radius: var(--report-radius-sm);
  background: var(--report-surface-soft);
}

.report-resolution__confirm-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.report-resolution__hold {
  flex: 0 0 auto;
  min-width: 208px;
  min-height: 44px;
}

@media (max-width: 640px) {
  .report-resolution__choices,
  .report-resolution__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .report-resolution__confirm {
    align-items: stretch;
    flex-direction: column;
  }

  .report-resolution__hold {
    width: 100%;
  }
}
</style>
