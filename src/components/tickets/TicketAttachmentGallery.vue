<script setup lang="ts">
import type { TicketAttachmentView } from '@/lib/tickets'
import TicketAttachmentImage from './TicketAttachmentImage.vue'

withDefaults(defineProps<{ attachments: TicketAttachmentView[]; compact?: boolean }>(), {
  compact: false,
})
</script>

<template>
  <div
    v-if="attachments.length"
    class="ticket-attach-gallery"
    :class="{ 'is-compact': compact }"
  >
    <TicketAttachmentImage
      v-for="attachment in attachments"
      :key="attachment.id"
      :attachment="attachment"
    />
  </div>
</template>

<style scoped>
.ticket-attach-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.ticket-attach-gallery.is-compact {
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 8px;
  margin-top: 8px;
}
</style>
