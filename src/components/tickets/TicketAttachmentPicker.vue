<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { errorToResetAt, isAppError } from '@/lib/api'
import {
  TICKET_ATTACHMENT_LIMIT,
  TICKET_ATTACHMENT_MAX_BYTES,
  deleteMyTicketAttachment,
  formatBytes,
  ticketErrorKey,
  uploadTicketAttachment,
  type TicketAttachmentView,
} from '@/lib/tickets'

interface Draft {
  key: string
  file: File
  clientToken: string
  status: 'uploading' | 'ready' | 'error'
  attachment: TicketAttachmentView | null
  errorKey: string
  errorParams?: Record<string, string>
  previewUrl: string
  controller: AbortController | null
  removing: boolean
}

const props = withDefaults(
  defineProps<{
    modelValue: TicketAttachmentView[]
    max?: number
    disabled?: boolean
  }>(),
  {
    max: TICKET_ATTACHMENT_LIMIT,
    disabled: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: TicketAttachmentView[]]
  'update:busy': [value: boolean]
}>()

const { t, locale } = useI18n()
const inputRef = useTemplateRef<HTMLInputElement>('fileInput')
const drafts = ref<Draft[]>([])
const notice = ref('')
const previewableTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
let alive = true
let keySeed = 0

const busy = computed(() =>
  drafts.value.some((draft) => draft.status === 'uploading' || draft.removing),
)
const remaining = computed(() => Math.max(0, props.max - drafts.value.length))
const addLabel = computed(() =>
  t('ticketCenter.attachments.add', { count: drafts.value.length, max: props.max }),
)

watch(
  busy,
  (value) => {
    emit('update:busy', value)
  },
  { immediate: true },
)

watch(
  () => props.modelValue,
  (value) => {
    const ids = new Set(value.map((item) => item.id))
    const detached = drafts.value.filter(
      (draft) => draft.status === 'ready' && draft.attachment && !ids.has(draft.attachment.id),
    )
    for (const draft of detached) dropDraft(draft)
  },
)

function nextToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '')
  }
  keySeed += 1
  return `tatt_${Date.now().toString(36)}_${keySeed}_${Math.random().toString(36).slice(2, 12)}`
}

function createPreview(file: File): string {
  if (!previewableTypes.has(file.type.toLowerCase())) return ''
  return URL.createObjectURL(file)
}

function revokePreview(draft: Draft): void {
  if (!draft.previewUrl) return
  URL.revokeObjectURL(draft.previewUrl)
  draft.previewUrl = ''
}

function emitReady(): void {
  emit(
    'update:modelValue',
    drafts.value
      .filter((draft) => draft.status === 'ready' && draft.attachment)
      .map((draft) => draft.attachment as TicketAttachmentView),
  )
}

function dropDraft(draft: Draft): void {
  const index = drafts.value.findIndex((item) => item.key === draft.key)
  if (index < 0) return
  draft.controller?.abort()
  draft.controller = null
  revokePreview(draft)
  drafts.value.splice(index, 1)
}

function resetErrorParams(error: unknown): Record<string, string> | undefined {
  if (!isAppError(error) || error.code !== 'RATE_LIMITED') return undefined
  const resetAt = errorToResetAt(error)
  if (resetAt === null) return undefined
  return {
    time: new Date(resetAt).toLocaleTimeString(locale.value, {
      hour: '2-digit',
      minute: '2-digit',
    }),
  }
}

function errorText(draft: Draft): string {
  if (!draft.errorKey) return ''
  return t(draft.errorKey, draft.errorParams ?? {})
}

async function startUpload(draft: Draft): Promise<void> {
  if (props.disabled) return
  draft.status = 'uploading'
  draft.attachment = null
  draft.errorKey = ''
  draft.errorParams = undefined
  draft.removing = false
  draft.controller = new AbortController()
  const controller = draft.controller
  try {
    const attachment = await uploadTicketAttachment(
      draft.file,
      draft.clientToken,
      controller.signal,
    )
    if (!alive || controller.signal.aborted) return
    draft.attachment = attachment
    draft.status = 'ready'
    draft.controller = null
    emitReady()
  } catch (error) {
    if (!alive || controller.signal.aborted) return
    draft.controller = null
    draft.status = 'error'
    draft.errorKey = ticketErrorKey(error)
    draft.errorParams = resetErrorParams(error)
  }
}

function chooseFiles(): void {
  if (props.disabled) return
  notice.value = ''
  inputRef.value?.click()
}

function onFilesChange(event: Event): void {
  const input = event.target as HTMLInputElement
  const selected = Array.from(input.files ?? [])
  input.value = ''
  if (!selected.length) return
  notice.value = ''
  if (remaining.value <= 0) {
    notice.value = t('ticketCenter.attachments.limit', { max: props.max })
    return
  }
  const accepted = selected.slice(0, remaining.value)
  if (selected.length > accepted.length) {
    notice.value = t('ticketCenter.attachments.limit', { max: props.max })
  }
  for (const file of accepted) {
    const draft: Draft = {
      key: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
      file,
      clientToken: nextToken(),
      status: 'uploading',
      attachment: null,
      errorKey: '',
      previewUrl: createPreview(file),
      controller: null,
      removing: false,
    }
    drafts.value.push(draft)
    const current = drafts.value[drafts.value.length - 1]
    if (!current) continue
    if (file.size > TICKET_ATTACHMENT_MAX_BYTES) {
      current.status = 'error'
      current.errorKey = 'ticketCenter.errors.fileTooLarge'
      continue
    }
    void startUpload(current)
  }
}

async function retry(draft: Draft): Promise<void> {
  if (props.disabled || draft.status === 'uploading' || draft.removing) return
  notice.value = ''
  await startUpload(draft)
}

async function remove(draft: Draft): Promise<void> {
  if (draft.removing) return
  notice.value = ''
  if (draft.status === 'uploading') {
    dropDraft(draft)
    emitReady()
    return
  }
  if (props.disabled) return
  if (draft.status === 'ready' && draft.attachment) {
    draft.removing = true
    draft.errorKey = ''
    draft.errorParams = undefined
    try {
      await deleteMyTicketAttachment(draft.attachment.id)
      if (!alive) return
      dropDraft(draft)
      emitReady()
    } catch (error) {
      if (!alive) return
      draft.errorKey = ticketErrorKey(error)
      draft.errorParams = resetErrorParams(error)
    } finally {
      if (alive) draft.removing = false
    }
    return
  }
  dropDraft(draft)
  emitReady()
}

/** 关闭/放弃草稿时调用：删除尚未绑定的已上传草稿，中止在途上传。 */
function discardAll(): void {
  const current = [...drafts.value]
  drafts.value = []
  notice.value = ''
  emit('update:modelValue', [])
  for (const draft of current) {
    draft.controller?.abort()
    draft.controller = null
    revokePreview(draft)
    if (draft.status === 'ready' && draft.attachment) {
      void deleteMyTicketAttachment(draft.attachment.id).catch(() => undefined)
    }
  }
}

defineExpose({ discardAll })

onBeforeUnmount(() => {
  alive = false
  for (const draft of drafts.value) {
    draft.controller?.abort()
    draft.controller = null
    revokePreview(draft)
  }
})
</script>

<template>
  <div class="ticket-attach-picker">
    <ul v-if="drafts.length" class="ticket-attach-picker__list">
      <li
        v-for="draft in drafts"
        :key="draft.key"
        class="ticket-attach-picker__item"
        :class="[`is-${draft.status}`, { 'has-error': Boolean(draft.errorKey) }]"
      >
        <span class="ticket-attach-picker__preview" aria-hidden="true">
          <img v-if="draft.previewUrl" :src="draft.previewUrl" alt="" />
          <span v-else>IMG</span>
        </span>
        <span class="ticket-attach-picker__meta">
          <strong>{{ draft.attachment?.fileName ?? draft.file.name }}</strong>
          <small v-if="draft.status === 'uploading'">
            {{ t('ticketCenter.attachments.uploading') }}
          </small>
          <small v-else-if="draft.errorKey" class="is-error" role="alert">
            {{ errorText(draft) }}
          </small>
          <small v-else-if="draft.attachment">
            {{ draft.attachment.width }} × {{ draft.attachment.height }} ·
            {{ formatBytes(draft.attachment.byteSize, locale) }}
          </small>
          <small v-else>{{ formatBytes(draft.file.size, locale) }}</small>
        </span>
        <span class="ticket-attach-picker__actions">
          <button
            v-if="draft.status === 'error'"
            type="button"
            :disabled="disabled || draft.removing"
            @click="retry(draft)"
          >
            {{ t('ticketCenter.actions.retry') }}
          </button>
          <button
            type="button"
            :disabled="disabled || draft.removing"
            :aria-label="t('ticketCenter.attachments.removeNamed', { name: draft.file.name })"
            @click="remove(draft)"
          >
            {{ draft.removing ? t('ticketCenter.attachments.removing') : t('ticketCenter.actions.remove') }}
          </button>
        </span>
      </li>
    </ul>

    <div class="ticket-attach-picker__row">
      <button
        type="button"
        class="ticket-attach-picker__add"
        :disabled="disabled || remaining <= 0"
        @click="chooseFiles"
      >
        {{ addLabel }}
      </button>
      <span class="ticket-attach-picker__hint">{{ t('ticketCenter.attachments.hint') }}</span>
    </div>
    <p v-if="notice" class="ticket-attach-picker__notice" role="alert">{{ notice }}</p>
    <input
      ref="fileInput"
      class="sr-only"
      type="file"
      accept="image/jpeg,image/png,image/webp,image/avif"
      multiple
      tabindex="-1"
      @change="onFilesChange"
    />
  </div>
</template>

<style scoped>
.ticket-attach-picker {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.ticket-attach-picker__list {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ticket-attach-picker__item {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 7px 8px;
  border: 1px solid var(--ticket-line, var(--border-color));
  border-radius: 8px;
  background: var(--ticket-surface, var(--card-bg));
}

.ticket-attach-picker__item.has-error {
  border-color: var(--ticket-danger-border, var(--error-color));
}

.ticket-attach-picker__preview {
  display: grid;
  place-items: center;
  width: 44px;
  height: 36px;
  overflow: hidden;
  border-radius: 5px;
  background: var(--ticket-soft, var(--background-color));
  color: var(--ticket-muted, var(--text-secondary));
  font: 500 10px var(--font-mono, var(--font-primary));
}

.ticket-attach-picker__preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.ticket-attach-picker__meta {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.ticket-attach-picker__meta strong {
  overflow: hidden;
  color: var(--ticket-ink, var(--text-color));
  font-size: 13px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ticket-attach-picker__meta small {
  color: var(--ticket-muted, var(--text-secondary));
  font-size: 12px;
  overflow-wrap: anywhere;
}

.ticket-attach-picker__meta small.is-error {
  color: var(--ticket-danger, var(--error-color));
}

.ticket-attach-picker__actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ticket-attach-picker__actions button,
.ticket-attach-picker__add {
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid var(--ticket-line, var(--border-color));
  border-radius: 6px;
  background: transparent;
  color: var(--ticket-ink, var(--text-color));
  font: 500 12px var(--font-primary);
  cursor: pointer;
}

.ticket-attach-picker__actions button:hover:not(:disabled),
.ticket-attach-picker__add:hover:not(:disabled) {
  border-color: var(--ticket-accent, var(--primary-color));
  color: var(--ticket-accent, var(--primary-color));
}

.ticket-attach-picker__actions button:disabled,
.ticket-attach-picker__add:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ticket-attach-picker__row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.ticket-attach-picker__hint {
  color: var(--ticket-muted, var(--text-secondary));
  font-size: 12px;
  line-height: 1.5;
}

.ticket-attach-picker__notice {
  margin: 0;
  color: var(--ticket-danger, var(--error-color));
  font-size: 12px;
  line-height: 1.5;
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
</style>
