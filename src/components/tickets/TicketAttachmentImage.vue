<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  formatBytes,
  getTicketAttachmentContent,
  type TicketAttachmentView,
} from '@/lib/tickets'

const props = defineProps<{ attachment: TicketAttachmentView }>()
const { t, locale } = useI18n()

const objectUrl = ref('')
const loading = ref(true)
const failed = ref(false)
let controller: AbortController | null = null
let alive = true
let currentUrl = ''

function revoke(): void {
  if (currentUrl) URL.revokeObjectURL(currentUrl)
  currentUrl = ''
  objectUrl.value = ''
}

async function load(): Promise<void> {
  controller?.abort()
  controller = new AbortController()
  revoke()
  failed.value = false
  loading.value = true
  try {
    const blob = await getTicketAttachmentContent(props.attachment.id, {
      signal: controller.signal,
    })
    if (!alive || controller.signal.aborted) return
    currentUrl = URL.createObjectURL(blob)
    objectUrl.value = currentUrl
  } catch (error) {
    if (controller.signal.aborted) return
    if (error instanceof DOMException && error.name === 'AbortError') return
    failed.value = true
  } finally {
    if (alive && !controller.signal.aborted) loading.value = false
  }
}

watch(
  () => props.attachment.id,
  () => {
    void load()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  alive = false
  controller?.abort()
  revoke()
})
</script>

<template>
  <figure class="ticket-attach-image">
    <a
      v-if="objectUrl"
      class="ticket-attach-image__frame"
      :href="objectUrl"
      target="_blank"
      rel="noopener noreferrer"
      :aria-label="t('ticketCenter.attachments.openPreview', { name: attachment.fileName })"
    >
      <img :src="objectUrl" :alt="attachment.fileName" loading="lazy" />
    </a>
    <div v-else class="ticket-attach-image__frame is-placeholder" :class="{ 'is-failed': failed }">
      <span v-if="loading" role="status">{{ t('ticketCenter.attachments.loading') }}</span>
      <template v-else>
        <span role="alert">{{ t('ticketCenter.attachments.unavailable') }}</span>
        <button type="button" class="ticket-attach-image__retry" @click="load">
          {{ t('ticketCenter.actions.retry') }}
        </button>
      </template>
    </div>
    <figcaption>
      <strong>{{ attachment.fileName }}</strong>
      <small>
        {{ attachment.width }} × {{ attachment.height }} ·
        {{ formatBytes(attachment.byteSize, locale) }}
      </small>
    </figcaption>
  </figure>
</template>

<style scoped>
.ticket-attach-image {
  display: grid;
  gap: 6px;
  min-width: 0;
  margin: 0;
}

.ticket-attach-image__frame {
  display: grid;
  place-items: center;
  min-height: 112px;
  overflow: hidden;
  border: 1px solid var(--ticket-line, var(--border-color));
  border-radius: 8px;
  background: var(--ticket-soft, var(--ticket-surface-soft, var(--background-color)));
  color: var(--ticket-muted, var(--text-secondary));
  font-size: 12px;
  text-decoration: none;
}

.ticket-attach-image__frame img {
  display: block;
  width: 100%;
  max-height: 320px;
  object-fit: contain;
}

.ticket-attach-image__frame.is-placeholder {
  gap: 6px;
  padding: 14px;
  text-align: center;
}

.ticket-attach-image__frame.is-failed {
  border-color: var(--ticket-danger-border, var(--border-color));
  color: var(--ticket-danger, var(--error-color));
}

.ticket-attach-image__retry {
  min-height: 30px;
  padding: 0 10px;
  border: 1px solid currentColor;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: 500 12px var(--font-primary);
  cursor: pointer;
}

.ticket-attach-image figcaption {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.ticket-attach-image figcaption strong {
  overflow: hidden;
  color: var(--ticket-ink, var(--text-color));
  font-size: 12px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ticket-attach-image figcaption small {
  color: var(--ticket-muted, var(--text-secondary));
  font-size: 12px;
}
</style>
