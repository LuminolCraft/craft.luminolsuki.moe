<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import GlareHover from '@/components/bits/GlareHover.vue'
import TicketRequestEntry from './TicketRequestEntry.vue'
import TicketRequestOverlay, { type TicketRequestPayload } from './TicketRequestOverlay.vue'
import { useToastStore } from '@/stores/toast'
import { useAuthStore } from '@/stores/auth'
import { useAuthorizationStore } from '@/stores/authorization'
import { errorToResetAt, isAppError } from '@/lib/api'
import {
  TICKET_HANDLER_ROLES,
  TICKET_MODULES,
  TICKET_STATUSES,
  createTicket,
  formatRelativeTime,
  listMyTickets,
  ticketErrorKey,
  type TicketModule,
  type TicketStatus,
  type TicketSummaryView,
} from '@/lib/tickets'

const props = defineProps<{ variant: string }>()
const emit = defineEmits<{ 'open-detail': [ticketId: string] }>()
const { t, locale } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const authz = useAuthorizationStore()
const toast = useToastStore()
const canHandleTickets = computed(() => authz.hasAnyRole(TICKET_HANDLER_ROLES))

const LIMIT = 20
const tickets = ref<TicketSummaryView[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const loadError = ref('')
const statusFilter = ref<TicketStatus | 'all'>('all')
const moduleFilter = ref<TicketModule | 'all'>('all')
const query = ref('')
const selectedId = ref('')
const formOpen = ref(false)
const requestOrigin = ref<{ x: number; y: number } | null>(null)
const requestEntryRef = useTemplateRef<{ focus: () => void }>('requestEntry')
const creating = ref(false)
const createError = ref<string | null>(null)
const createdTicketId = ref<string | null>(null)
let loadSeq = 0

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / LIMIT)))
const filteredTickets = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle) return tickets.value
  return tickets.value.filter((ticket) =>
    `${ticket.ticketNo} ${ticket.subject} ${ticket.reporterUsername}`.toLowerCase().includes(needle),
  )
})
const selectedTicket = computed(
  () => filteredTickets.value.find((ticket) => ticket.id === selectedId.value) ?? null,
)
const openCount = computed(
  () => tickets.value.filter((ticket) => ticket.status !== 'closed').length,
)
const hasActiveFilters = computed(
  () => statusFilter.value !== 'all' || moduleFilter.value !== 'all' || Boolean(query.value.trim()),
)
const emptyMessage = computed(() => {
  if (total.value === 0 && statusFilter.value === 'all' && moduleFilter.value === 'all') {
    return t('ticketCenter.portal.empty')
  }
  return t('ticketCenter.portal.noMatch')
})

function describeError(error: unknown): string {
  const key = ticketErrorKey(error)
  if (isAppError(error) && error.code === 'RATE_LIMITED') {
    const resetAt = errorToResetAt(error)
    if (resetAt !== null) {
      return t(key, {
        time: new Date(resetAt).toLocaleTimeString(locale.value, {
          hour: '2-digit',
          minute: '2-digit',
        }),
      })
    }
  }
  return t(key)
}

async function loadTickets(): Promise<void> {
  if (!auth.me) {
    tickets.value = []
    total.value = 0
    loading.value = false
    return
  }
  const seq = ++loadSeq
  loading.value = true
  loadError.value = ''
  try {
    const result = await listMyTickets({
      page: page.value,
      limit: LIMIT,
      ...(statusFilter.value === 'all' ? {} : { status: statusFilter.value }),
      ...(moduleFilter.value === 'all' ? {} : { module: moduleFilter.value }),
    })
    if (seq !== loadSeq) return
    tickets.value = Array.isArray(result.items) ? result.items : []
    total.value = Number.isFinite(result.total) ? result.total : tickets.value.length
  } catch (error) {
    if (seq !== loadSeq) return
    tickets.value = []
    total.value = 0
    loadError.value = describeError(error)
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

function reloadFromFirstPage(): void {
  if (page.value === 1) void loadTickets()
  else page.value = 1
}

function clearFilters(): void {
  query.value = ''
  if (statusFilter.value === 'all' && moduleFilter.value === 'all') return
  statusFilter.value = 'all'
  moduleFilter.value = 'all'
}

function goToPage(target: number): void {
  const next = Math.min(totalPages.value, Math.max(1, target))
  if (next !== page.value) page.value = next
}

function openForm(origin: { x: number; y: number }): void {
  createdTicketId.value = null
  createError.value = null
  requestOrigin.value = origin
  formOpen.value = true
}

function closeForm(): void {
  formOpen.value = false
  requestOrigin.value = null
  createdTicketId.value = null
  createError.value = null
  creating.value = false
  nextTick(() => requestEntryRef.value?.focus?.())
}

async function submitCreate(payload: TicketRequestPayload): Promise<void> {
  if (creating.value || createdTicketId.value) return
  creating.value = true
  createError.value = null
  try {
    const created = await createTicket({
      module: payload.module,
      subject: payload.subject,
      content: payload.content,
      ...(payload.attachmentIds?.length ? { attachmentIds: payload.attachmentIds } : {}),
    })
    createdTicketId.value = created.id
    toast.success(t('ticketCenter.toast.createdTitle'), t('ticketCenter.toast.createdDescription'))
  } catch (error) {
    createError.value = describeError(error)
    toast.error(t('ticketCenter.toast.createFailedTitle'), createError.value)
  } finally {
    creating.value = false
  }
}

function finishCreated(ticketId: string): void {
  const target = ticketId || createdTicketId.value
  // 保留 createdTicketId 直到关闭动画结束，避免成功态在淡出时闪回表单。
  formOpen.value = false
  requestOrigin.value = null
  createError.value = null
  creating.value = false
  if (target) void router.push({ name: 'TicketDetail', params: { id: target } })
}

watch(
  () => auth.me?.id,
  (id) => {
    if (id) void loadTickets()
    else {
      tickets.value = []
      total.value = 0
      loading.value = false
    }
  },
  { immediate: true },
)
watch(page, () => void loadTickets())
watch([statusFilter, moduleFilter], reloadFromFirstPage)
watch(
  () => filteredTickets.value.map((ticket) => ticket.id).join('|'),
  () => {
    if (!filteredTickets.value.some((ticket) => ticket.id === selectedId.value)) {
      selectedId.value = filteredTickets.value[0]?.id ?? ''
    }
  },
  { immediate: true },
)
</script>

<template>
  <section class="ticket-ui ticket-portal" :data-variant="props.variant" :aria-label="t('ticketCenter.portal.label')">
    <header class="ticket-portal__page-head">
      <div class="ticket-portal__page-title">
        <h1>{{ t('ticketCenter.portal.title') }}</h1>
        <p>{{ t('ticketCenter.portal.subtitle') }}</p>
      </div>
      <TicketRequestEntry
        v-if="auth.me"
        ref="requestEntry"
        class="ticket-portal__cta"
        :variant="props.variant"
        :open="formOpen"
        @start="openForm"
      />
    </header>

    <div v-if="canHandleTickets" class="ticket-portal__queue-entry">
      <span>{{ t('ticketCenter.portal.queueCallout') }}</span>
      <RouterLink to="/tickets/manage" class="ticket-ui__button">
        {{ t('ticketCenter.portal.manageQueue') }}
      </RouterLink>
    </div>

    <TicketRequestOverlay
      v-if="auth.me"
      :open="formOpen"
      :origin="requestOrigin"
      :submitting="creating"
      :submit-error="createError"
      :created-ticket-id="createdTicketId"
      @close="closeForm"
      @submit="submitCreate"
      @done="finishCreated"
    />

    <div class="ticket-portal__summary" :aria-label="t('ticketCenter.portal.summaryLabel')">
      <span>{{ t('ticketCenter.portal.total', { count: total }) }}</span>
      <span>{{ t('ticketCenter.portal.openOnPage', { count: openCount }) }}</span>
      <span class="ticket-portal__page-count">{{ t('ticketCenter.portal.pageCount', { page, total: totalPages }) }}</span>
    </div>

    <div class="ticket-portal__toolbar">
      <label class="ticket-ui__search">
        <span class="ticket-ui__search-icon" aria-hidden="true">⌕</span>
        <input
          v-model="query"
          type="search"
          :placeholder="t('ticketCenter.portal.searchPlaceholder')"
          :aria-label="t('ticketCenter.portal.searchLabel')"
        />
      </label>
      <label class="ticket-ui__select-wrap">
        <span class="sr-only">{{ t('ticketCenter.filters.status') }}</span>
        <select v-model="statusFilter" :aria-label="t('ticketCenter.filters.status')">
          <option value="all">{{ t('ticketCenter.filters.allStatuses') }}</option>
          <option v-for="status in TICKET_STATUSES" :key="status" :value="status">
            {{ t(`ticketCenter.status.${status}`) }}
          </option>
        </select>
      </label>
      <label class="ticket-ui__select-wrap">
        <span class="sr-only">{{ t('ticketCenter.filters.module') }}</span>
        <select v-model="moduleFilter" :aria-label="t('ticketCenter.filters.module')">
          <option value="all">{{ t('ticketCenter.filters.allModules') }}</option>
          <option v-for="module in TICKET_MODULES" :key="module" :value="module">
            {{ t(`ticketCenter.module.${module}`) }}
          </option>
        </select>
      </label>
      <button v-if="hasActiveFilters" type="button" class="ticket-ui__clear" @click="clearFilters">
        {{ t('ticketCenter.filters.clear') }}
      </button>
    </div>

    <div class="ticket-portal__layout">
      <div class="ticket-portal__list" :aria-label="t('ticketCenter.portal.listLabel')">
        <div class="ticket-portal__list-head">
          <span>{{ t('ticketCenter.portal.subject') }}</span>
          <span>{{ t('ticketCenter.portal.status') }}</span>
          <span>{{ t('ticketCenter.portal.updated') }}</span>
        </div>
        <p v-if="loading" class="ticket-ui__empty" role="status">{{ t('ticketCenter.portal.loading') }}</p>
        <div v-else-if="loadError" class="ticket-ui__empty" role="alert">
          <span>{{ loadError }}</span>
          <button type="button" class="ticket-ui__button" @click="loadTickets">
            {{ t('ticketCenter.actions.retry') }}
          </button>
        </div>
        <p v-else-if="filteredTickets.length === 0" class="ticket-ui__empty">
          <span aria-hidden="true">⌕</span>
          {{ emptyMessage }}
        </p>
        <template v-else>
          <GlareHover
            v-for="ticket in filteredTickets"
            :key="ticket.id"
            bare
            class="ticket-portal__row-glare"
            glare-color="#8d74e8"
            :glare-opacity="0.1"
            :transition-duration="450"
            play-once
          >
            <button
              type="button"
              class="ticket-portal__row"
              :class="{ 'is-selected': selectedId === ticket.id }"
              :aria-current="selectedId === ticket.id ? 'true' : undefined"
              @click="selectedId = ticket.id"
              @dblclick="emit('open-detail', ticket.id)"
            >
              <span class="ticket-portal__row-main">
                <span class="ticket-portal__row-subject">{{ ticket.subject }}</span>
                <span class="ticket-portal__row-meta">
                  {{ ticket.ticketNo }} <i>·</i> {{ ticket.moduleLabel }}
                </span>
              </span>
              <span class="ticket-ui__status" :class="`status-${ticket.status}`">
                <i aria-hidden="true"></i>{{ t(`ticketCenter.status.${ticket.status}`) }}
              </span>
              <time class="ticket-portal__row-time" :datetime="new Date(ticket.updatedAt).toISOString()">
                {{ formatRelativeTime(ticket.updatedAt, locale) }}
              </time>
            </button>
          </GlareHover>
        </template>
      </div>

      <aside v-if="selectedTicket" class="ticket-portal__preview" :aria-label="t('ticketCenter.portal.previewLabel')">
        <div class="ticket-portal__preview-top">
          <span class="ticket-ui__eyebrow">SELECTED TICKET</span>
          <span class="ticket-portal__preview-number">{{ selectedTicket.ticketNo }}</span>
        </div>
        <h4>{{ selectedTicket.subject }}</h4>
        <p class="ticket-portal__preview-content">{{ t('ticketCenter.portal.previewHint') }}</p>
        <div class="ticket-portal__preview-tags">
          <span>{{ selectedTicket.moduleLabel }}</span>
          <span>{{ t('ticketCenter.portal.currentGroup', { group: selectedTicket.responsibleGroupLabel }) }}</span>
        </div>
        <div class="ticket-portal__preview-divider"></div>
        <div class="ticket-portal__preview-owner">
          <span class="ticket-portal__avatar" aria-hidden="true">
            {{ selectedTicket.assignee?.username.slice(0, 1) ?? '—' }}
          </span>
          <span>
            <small>{{ t('ticketCenter.portal.assignee') }}</small>
            <strong>{{ selectedTicket.assignee?.username ?? t('ticketCenter.portal.unclaimed') }}</strong>
          </span>
          <button
            type="button"
            class="ticket-portal__open-detail"
            @click="emit('open-detail', selectedTicket.id)"
          >
            {{ t('ticketCenter.portal.openDetail') }} <span aria-hidden="true">↗</span>
          </button>
        </div>
        <p class="ticket-portal__visibility-note">
          <span aria-hidden="true">◌</span> {{ t('ticketCenter.portal.visibilityNote') }}
        </p>
      </aside>
      <aside v-else class="ticket-portal__preview ticket-portal__preview--empty">
        <span class="ticket-ui__eyebrow">NO SELECTION</span>
        <p>{{ t('ticketCenter.portal.noSelection') }}</p>
      </aside>
    </div>

    <nav
      v-if="!loading && !loadError && total > 0"
      class="ticket-portal__pager"
      :aria-label="t('ticketCenter.pagination.label')"
    >
      <button type="button" class="ticket-ui__button" :disabled="page <= 1" @click="goToPage(page - 1)">
        {{ t('ticketCenter.pagination.prev') }}
      </button>
      <span>{{ t('ticketCenter.pagination.pageOf', { page, total: totalPages }) }}</span>
      <button type="button" class="ticket-ui__button" :disabled="page >= totalPages" @click="goToPage(page + 1)">
        {{ t('ticketCenter.pagination.next') }}
      </button>
    </nav>
  </section>
</template>

<style scoped>
.ticket-ui {
  padding: 0;
  color: var(--ticket-ink);
}

.ticket-portal__page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 4px 0 22px;
  border-bottom: 1px solid var(--ticket-line);
}

.ticket-portal__page-title {
  min-width: 0;
}

.ticket-portal__page-title h1 {
  margin: 0;
  color: var(--ticket-ink);
  font-size: clamp(28px, 2.7vw, 36px);
  font-weight: 650;
  line-height: 1.2;
  letter-spacing: -0.035em;
}

.ticket-portal__page-title p {
  margin: 8px 0 0;
  color: var(--ticket-muted);
  font-size: 14px;
  line-height: 1.55;
}

.ticket-portal__cta {
  flex: 0 1 720px;
  width: clamp(320px, 46vw, 720px);
  max-width: 100%;
}

.ticket-portal__queue-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 18px;
  margin-top: 14px;
  padding: 12px 16px;
  border: 1px solid var(--ticket-accent);
  border-radius: var(--ticket-radius);
  background: var(--ticket-accent-soft);
  color: var(--ticket-ink);
  font-size: 14px;
  line-height: 1.5;
}

.ticket-portal__summary {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px 24px;
  padding: 16px 0 14px;
  color: var(--ticket-muted);
  font-size: 14px;
}

.ticket-portal__summary strong {
  color: var(--ticket-ink);
  font-weight: 600;
}

.ticket-portal__page-count {
  margin-left: auto;
  font-family: var(--font-mono, var(--font-primary));
  font-size: 12px;
}

.ticket-ui__eyebrow {
  color: var(--ticket-accent);
  font: 500 12px/1.5 var(--font-mono, var(--font-primary));
  letter-spacing: 0.12em;
}

.ticket-portal__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 0 0 16px;
}

.ticket-ui__search {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 280px;
  min-width: 220px;
  min-height: 42px;
  padding: 0 12px;
  border: 1px solid var(--ticket-line);
  border-radius: 8px;
  background: var(--ticket-surface);
}

.ticket-ui__search:focus-within {
  border-color: var(--ticket-accent);
  box-shadow: 0 0 0 3px var(--ticket-accent-soft);
}

.ticket-ui__search-icon {
  color: var(--ticket-muted);
  font-size: 16px;
}

.ticket-ui__search input {
  flex: 1;
  min-width: 0;
  height: 40px;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--ticket-ink);
  font: 400 14px var(--font-primary);
}

.ticket-ui__search input::placeholder {
  color: var(--ticket-muted);
}

.ticket-ui__select-wrap select {
  min-height: 42px;
  padding: 0 34px 0 12px;
  border: 1px solid var(--ticket-line);
  border-radius: 8px;
  background: var(--ticket-surface);
  color: var(--ticket-ink);
  font: 400 14px var(--font-primary);
  cursor: pointer;
}

.ticket-ui__clear {
  min-height: 40px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--ticket-muted);
  font: 500 13px var(--font-primary);
  cursor: pointer;
}

.ticket-ui__clear:hover {
  border-color: var(--ticket-line);
  color: var(--ticket-ink);
}

.ticket-portal__layout {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(300px, 0.65fr);
  gap: 20px;
  align-items: start;
}

.ticket-portal__list {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--ticket-line);
  border-radius: var(--ticket-radius);
  background: var(--ticket-surface);
  box-shadow: var(--ticket-shadow);
}

.ticket-portal__list-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 96px 92px;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--ticket-line);
  color: var(--ticket-muted);
  font: 500 12px var(--font-mono, var(--font-primary));
  letter-spacing: 0.04em;
}

.ticket-portal__row-glare {
  display: block;
  border-bottom: 1px solid var(--ticket-line);
}

.ticket-portal__row-glare:last-child {
  border-bottom: 0;
}

.ticket-portal__row {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 96px 92px;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 70px;
  padding: 12px 16px;
  border: 0;
  background: transparent;
  color: var(--ticket-ink);
  text-align: left;
  cursor: pointer;
  transition: background-color 150ms ease;
}

.ticket-portal__row:hover {
  background: var(--ticket-soft);
}

.ticket-portal__row.is-selected {
  background: var(--ticket-accent-soft);
  box-shadow: inset 3px 0 0 var(--ticket-accent);
}

.ticket-portal__row-main {
  display: grid;
  gap: 5px;
  min-width: 0;
}

.ticket-portal__row-subject {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ticket-portal__row-meta {
  overflow: hidden;
  color: var(--ticket-muted);
  font: 400 12px var(--font-mono, var(--font-primary));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ticket-portal__row-meta i {
  padding: 0 3px;
  font-style: normal;
  opacity: 0.6;
}

.ticket-ui__status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: max-content;
  max-width: 100%;
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--ticket-status-neutral-bg);
  color: var(--ticket-status-neutral);
  font-size: 12px;
  white-space: nowrap;
}

.ticket-ui__status i {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: currentColor;
}

.ticket-ui__status.status-in_progress {
  background: var(--ticket-status-progress-bg);
  color: var(--ticket-status-progress);
}

.ticket-ui__status.status-waiting_user {
  background: var(--ticket-status-waiting-bg);
  color: var(--ticket-status-waiting);
}

.ticket-ui__status.status-suspended {
  background: var(--ticket-status-suspended-bg);
  color: var(--ticket-status-suspended);
}

.ticket-ui__status.status-resolved {
  background: var(--ticket-status-resolved-bg);
  color: var(--ticket-status-resolved);
}

.ticket-ui__status.status-closed {
  background: var(--ticket-status-closed-bg);
  color: var(--ticket-status-closed);
}

.ticket-portal__row-time {
  color: var(--ticket-muted);
  font-size: 12px;
  text-align: right;
  white-space: nowrap;
}

.ticket-ui__empty {
  display: grid;
  justify-items: center;
  gap: 10px;
  margin: 0;
  padding: 40px 18px;
  color: var(--ticket-muted);
  font-size: 14px;
  text-align: center;
}

.ticket-ui__empty > span:first-child {
  color: var(--ticket-accent);
  font-size: 22px;
}

.ticket-ui__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 15px;
  border: 1px solid var(--ticket-line);
  border-radius: 8px;
  background: var(--ticket-surface);
  color: var(--ticket-ink);
  font: 500 14px/1 var(--font-primary);
  cursor: pointer;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
}

.ticket-ui__button:hover:not(:disabled) {
  border-color: var(--ticket-accent);
  color: var(--ticket-accent);
}

.ticket-ui__button:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.ticket-portal__preview {
  position: sticky;
  top: calc(64px + 24px);
  display: grid;
  gap: 12px;
  padding: var(--ticket-card-pad);
  border: 1px solid var(--ticket-line);
  border-radius: var(--ticket-radius);
  background: var(--ticket-surface);
  box-shadow: var(--ticket-shadow);
}

.ticket-portal__preview-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ticket-portal__preview-number {
  color: var(--ticket-muted);
  font: 400 12px var(--font-mono, var(--font-primary));
}

.ticket-portal__preview h4 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.02em;
  overflow-wrap: anywhere;
}

.ticket-portal__preview-content {
  margin: 0;
  color: var(--ticket-muted);
  font-size: 14px;
  line-height: 1.6;
}

.ticket-portal__preview-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ticket-portal__preview-tags span {
  padding: 4px 8px;
  border: 1px solid var(--ticket-line);
  border-radius: 999px;
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-portal__preview-divider {
  height: 1px;
  background: var(--ticket-line);
}

.ticket-portal__preview-owner {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ticket-portal__avatar {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border: 1px solid var(--ticket-line);
  border-radius: 50%;
  background: var(--ticket-soft);
  color: var(--ticket-accent);
  font-size: 13px;
  font-weight: 600;
}

.ticket-portal__preview-owner > span:nth-child(2) {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.ticket-portal__preview-owner small {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-portal__preview-owner strong {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ticket-portal__open-detail {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 38px;
  margin-left: auto;
  padding: 0 12px;
  flex: 0 0 auto;
  border: 1px solid var(--ticket-accent);
  border-radius: 8px;
  background: var(--ticket-accent);
  color: var(--ticket-on-accent);
  font: 500 13px var(--font-primary);
  cursor: pointer;
  transition: transform 150ms ease, filter 150ms ease;
}

.ticket-portal__open-detail:hover {
  transform: translateY(-1px);
  filter: brightness(1.04);
}

.ticket-portal__visibility-note {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0;
  color: var(--ticket-muted);
  font-size: 12px;
  line-height: 1.55;
}

.ticket-portal__visibility-note span {
  color: var(--ticket-accent);
}

.ticket-portal__preview--empty {
  align-content: center;
  min-height: 180px;
  color: var(--ticket-muted);
  font-size: 14px;
}

.ticket-portal__preview--empty p {
  margin: 0;
}

.ticket-portal__pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 20px 0 0;
  color: var(--ticket-muted);
  font-size: 13px;
}

.ticket-portal__pager .ticket-ui__button {
  min-height: 36px;
  padding: 0 14px;
  font-size: 13px;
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

@media (max-width: 960px) {
  .ticket-portal__layout {
    grid-template-columns: 1fr;
  }

  .ticket-portal__preview {
    position: static;
  }
}

@media (max-width: 720px) {
  .ticket-portal__page-head {
    align-items: stretch;
    flex-direction: column;
    gap: 16px;
  }

  .ticket-portal__cta {
    flex: 0 0 auto;
    width: 100%;
  }

  .ticket-portal__page-count {
    margin-left: 0;
  }

  .ticket-portal__list-head {
    display: none;
  }

  .ticket-portal__row {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px 10px;
    padding: 12px;
  }

  .ticket-portal__row-time {
    grid-column: 2;
    grid-row: 2;
  }

  .ticket-ui__status {
    grid-column: 1;
    grid-row: 2;
  }

  .ticket-ui__search {
    flex-basis: 100%;
  }

  .ticket-ui__select-wrap {
    flex: 1 1 140px;
  }

  .ticket-ui__select-wrap select {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ticket-portal *,
  .ticket-portal *::before,
  .ticket-portal *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
