<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  TICKET_MODULES,
  listTicketAssignableUsers,
  ticketErrorKey,
  type AssignTicketInput,
  type TicketDetailView,
  type TicketModule,
  type TicketParticipant,
} from '@/lib/tickets'

type AssignmentMode = 'assign' | 'transfer' | 'release'

const props = defineProps<{ ticket: TicketDetailView; busy: boolean }>()
const emit = defineEmits<{ submit: [input: AssignTicketInput] }>()
const { t } = useI18n()

const mode = ref<AssignmentMode>('assign')
const group = ref<TicketModule>(props.ticket.responsibleGroup)
const assigneeId = ref('')
const candidates = ref<TicketParticipant[]>([])
const loadingCandidates = ref(false)
const candidateError = ref('')
let loadSeq = 0

const groupChanged = computed(() => group.value !== props.ticket.responsibleGroup)
const canSubmit = computed(() => {
  if (props.busy) return false
  if (mode.value === 'release') return Boolean(props.ticket.assignee)
  if (mode.value === 'transfer') return groupChanged.value
  return Boolean(assigneeId.value) && !loadingCandidates.value
})
const submitLabel = computed(() => {
  if (props.busy) return t('ticketCenter.assignment.saving')
  if (mode.value === 'release') return t('ticketCenter.assignment.releaseSubmit')
  if (mode.value === 'transfer') return t('ticketCenter.assignment.transferSubmit')
  return t('ticketCenter.assignment.assignSubmit')
})

async function loadCandidates(): Promise<void> {
  const seq = ++loadSeq
  loadingCandidates.value = true
  candidateError.value = ''
  try {
    const list = await listTicketAssignableUsers(group.value)
    if (seq !== loadSeq) return
    candidates.value = list
    if (assigneeId.value && !list.some((user) => user.id === assigneeId.value)) {
      assigneeId.value = ''
    }
  } catch (error) {
    if (seq !== loadSeq) return
    candidates.value = []
    candidateError.value = t(ticketErrorKey(error))
  } finally {
    if (seq === loadSeq) loadingCandidates.value = false
  }
}

function submit(): void {
  if (!canSubmit.value) return
  if (mode.value === 'release') {
    emit('submit', { assigneeId: null })
    return
  }
  if (mode.value === 'transfer') {
    emit('submit', { responsibleGroup: group.value })
    return
  }
  emit('submit', {
    ...(groupChanged.value ? { responsibleGroup: group.value } : {}),
    assigneeId: assigneeId.value,
  })
}

watch(
  [mode, group],
  () => {
    if (mode.value === 'assign') void loadCandidates()
  },
  { immediate: true },
)
watch(
  () => props.ticket.id,
  () => {
    mode.value = 'assign'
    group.value = props.ticket.responsibleGroup
    assigneeId.value = ''
    void loadCandidates()
  },
)
</script>

<template>
  <section class="ticket-assign" :aria-label="t('ticketCenter.assignment.label')">
    <div class="ticket-assign__head">
      <div>
        <p class="ticket-assign__eyebrow">ADMIN / ASSIGNMENT</p>
        <h3>{{ t('ticketCenter.assignment.title') }}</h3>
      </div>
    </div>

    <div class="ticket-assign__modes" role="group" :aria-label="t('ticketCenter.assignment.modeLabel')">
      <button type="button" :class="{ 'is-active': mode === 'assign' }" :aria-pressed="mode === 'assign'" @click="mode = 'assign'">
        {{ t('ticketCenter.assignment.modeAssign') }}
      </button>
      <button type="button" :class="{ 'is-active': mode === 'transfer' }" :aria-pressed="mode === 'transfer'" @click="mode = 'transfer'">
        {{ t('ticketCenter.assignment.modeTransfer') }}
      </button>
      <button type="button" :class="{ 'is-active': mode === 'release' }" :aria-pressed="mode === 'release'" @click="mode = 'release'">
        {{ t('ticketCenter.assignment.modeRelease') }}
      </button>
    </div>

    <form class="ticket-assign__form" @submit.prevent="submit">
      <label v-if="mode !== 'release'" class="ticket-assign__field">
        <span>{{ t('ticketCenter.assignment.group') }}</span>
        <select v-model="group" :disabled="busy">
          <option v-for="module in TICKET_MODULES" :key="module" :value="module">
            {{ t(`ticketCenter.module.${module}`) }}
          </option>
        </select>
      </label>
      <p v-else class="ticket-assign__static">
        {{ t('ticketCenter.assignment.group') }}：{{ ticket.responsibleGroupLabel }}
      </p>

      <template v-if="mode === 'assign'">
        <label class="ticket-assign__field">
          <span>{{ t('ticketCenter.assignment.assignee') }}</span>
          <select v-model="assigneeId" :disabled="busy || loadingCandidates || Boolean(candidateError)">
            <option value="">{{ loadingCandidates ? t('ticketCenter.assignment.loadingCandidates') : t('ticketCenter.assignment.chooseAssignee') }}</option>
            <option v-for="user in candidates" :key="user.id" :value="user.id">
              {{ user.username }}
            </option>
          </select>
        </label>
        <p v-if="candidateError" class="ticket-assign__error" role="alert">{{ candidateError }}</p>
        <p v-else-if="!loadingCandidates && candidates.length === 0" class="ticket-assign__hint">
          {{ t('ticketCenter.assignment.noCandidates') }}
        </p>
        <p class="ticket-assign__hint">{{ t('ticketCenter.assignment.assignHint') }}</p>
      </template>
      <template v-else-if="mode === 'transfer'">
        <p class="ticket-assign__hint">{{ t('ticketCenter.assignment.transferHint') }}</p>
      </template>
      <template v-else>
        <p class="ticket-assign__hint">{{ t('ticketCenter.assignment.releaseHint') }}</p>
      </template>

      <button
        type="submit"
        class="ticket-assign__submit"
        :disabled="!canSubmit"
      >
        {{ submitLabel }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.ticket-assign {
  display: grid;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--ticket-line, var(--border-color));
  border-radius: 10px;
  background: var(--ticket-surface, var(--card-bg));
}

.ticket-assign__head h3 {
  margin: 3px 0 0;
  color: var(--ticket-ink, var(--text-color));
  font-size: 16px;
  font-weight: 600;
}

.ticket-assign__eyebrow {
  margin: 0;
  color: var(--ticket-accent, var(--primary-color));
  font: 500 11px/1.5 var(--font-mono, var(--font-primary));
  letter-spacing: 0.1em;
}

.ticket-assign__modes {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 3px;
  border: 1px solid var(--ticket-line, var(--border-color));
  border-radius: 7px;
  background: var(--ticket-soft, var(--background-color));
}

.ticket-assign__modes button {
  flex: 1;
  min-height: 32px;
  padding: 0 8px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--ticket-muted, var(--text-secondary));
  font: 500 12px var(--font-primary);
  cursor: pointer;
}

.ticket-assign__modes button.is-active {
  background: var(--ticket-surface, var(--card-bg));
  color: var(--ticket-ink, var(--text-color));
  box-shadow: 0 1px 4px rgba(20, 16, 32, 0.12);
}

.ticket-assign__form {
  display: grid;
  gap: 10px;
}

.ticket-assign__field {
  display: grid;
  gap: 5px;
  color: var(--ticket-ink, var(--text-color));
  font-size: 13px;
  font-weight: 500;
}

.ticket-assign__field select {
  width: 100%;
  min-height: 38px;
  padding: 0 30px 0 10px;
  border: 1px solid var(--ticket-line, var(--border-color));
  border-radius: 7px;
  background: var(--ticket-surface, var(--card-bg));
  color: var(--ticket-ink, var(--text-color));
  font: 400 13px var(--font-primary);
}

.ticket-assign__static,
.ticket-assign__hint,
.ticket-assign__error {
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
}

.ticket-assign__static,
.ticket-assign__hint {
  color: var(--ticket-muted, var(--text-secondary));
}

.ticket-assign__error {
  color: var(--ticket-danger, var(--error-color));
}

.ticket-assign__submit {
  min-height: 38px;
  padding: 0 14px;
  border: 1px solid var(--ticket-accent, var(--primary-color));
  border-radius: 7px;
  background: var(--ticket-accent, var(--primary-color));
  color: var(--ticket-on-accent, #fff);
  font: 500 13px var(--font-primary);
  cursor: pointer;
}

.ticket-assign__submit:disabled {
  opacity: 0.46;
  cursor: not-allowed;
}
</style>
