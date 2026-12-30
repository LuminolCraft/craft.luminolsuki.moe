<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import CountUp from '@/components/bits/CountUp.vue'
import Crosshair from '@/components/bits/Crosshair.vue'
import CursorGrid from '@/components/bits/CursorGrid.vue'
import TechText from '@/components/bits/TechText.vue'
import { useBitsTokens } from '@/bits/bits-tokens'
import { useAuthorizationStore } from '@/stores/authorization'
import { errorToResetAt, isAppError } from '@/lib/api'
import {
  TICKET_ADMIN_ROLES,
  TICKET_MODULES,
  TICKET_MODULE_ROLE_MAP,
  TICKET_STATUSES,
  formatRelativeTime,
  listQueueTickets,
  ticketErrorKey,
  type TicketModule,
  type TicketStatus,
  type TicketSummaryView,
} from '@/lib/tickets'

const props = defineProps<{ variant: string }>()
const emit = defineEmits<{ 'open-detail': [ticketId: string] }>()
const { t, locale } = useI18n()
const authz = useAuthorizationStore()
const stageRef = useTemplateRef<HTMLDivElement>('stage')
const bitsTokens = useBitsTokens()
const cursorGridColor = computed(() => (bitsTokens.isDark ? '#d8d1e8' : '#24202d'))

const LIMIT = 20
const tickets = ref<TicketSummaryView[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const loadError = ref('')
const statusFilter = ref<TicketStatus | 'all'>('all')
const moduleFilter = ref<TicketModule | 'all'>('all')
const groupFilter = ref<TicketModule | 'all'>('all')
const selectedId = ref('')
let loadSeq = 0
let refreshTimer: number | undefined

const managerMode = computed(() => authz.hasAnyRole(TICKET_ADMIN_ROLES))
const availableGroups = computed<TicketModule[]>(() => {
  if (managerMode.value) return [...TICKET_MODULES]
  return TICKET_MODULES.filter((module) => authz.hasRole(TICKET_MODULE_ROLE_MAP[module]))
})
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / LIMIT)))
const selectedTicket = computed(
  () => tickets.value.find((ticket) => ticket.id === selectedId.value) ?? null,
)
const unassignedOnPage = computed(
  () => tickets.value.filter((ticket) => ticket.status === 'unassigned').length,
)
const selectedGroupRole = computed(() =>
  selectedTicket.value ? TICKET_MODULE_ROLE_MAP[selectedTicket.value.responsibleGroup] : '',
)
const canClaimSelected = computed(
  () =>
    Boolean(selectedTicket.value) &&
    selectedTicket.value?.status === 'unassigned' &&
    selectedTicket.value?.assignee === null &&
    Boolean(selectedGroupRole.value) &&
    authz.hasRole(selectedGroupRole.value),
)
const hasActiveFilters = computed(
  () => statusFilter.value !== 'all' || moduleFilter.value !== 'all' || groupFilter.value !== 'all',
)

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

async function loadQueue(): Promise<void> {
  if (!managerMode.value && availableGroups.value.length === 0) {
    tickets.value = []
    total.value = 0
    loading.value = false
    loadError.value = t('ticketCenter.errors.forbidden')
    return
  }
  const seq = ++loadSeq
  loading.value = true
  loadError.value = ''
  try {
    const result = await listQueueTickets({
      page: page.value,
      limit: LIMIT,
      ...(statusFilter.value === 'all' ? {} : { status: statusFilter.value }),
      ...(moduleFilter.value === 'all' ? {} : { module: moduleFilter.value }),
      ...(groupFilter.value === 'all' ? {} : { group: groupFilter.value }),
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
  if (page.value === 1) void loadQueue()
  else page.value = 1
}

function resetFilters(): void {
  statusFilter.value = 'all'
  moduleFilter.value = 'all'
  groupFilter.value = 'all'
}

function goToPage(target: number): void {
  const next = Math.min(totalPages.value, Math.max(1, target))
  if (next !== page.value) page.value = next
}

watch(page, () => void loadQueue())
watch([statusFilter, moduleFilter, groupFilter], reloadFromFirstPage)
watch(
  availableGroups,
  (groups) => {
    if (groupFilter.value !== 'all' && !groups.includes(groupFilter.value)) groupFilter.value = 'all'
  },
  { immediate: true },
)
watch(
  () => tickets.value.map((ticket) => ticket.id).join('|'),
  () => {
    if (!tickets.value.some((ticket) => ticket.id === selectedId.value)) {
      selectedId.value = tickets.value[0]?.id ?? ''
    }
  },
  { immediate: true },
)
watch(
  () => authz.roles.join('|'),
  () => void loadQueue(),
)
void loadQueue()

// 处理队列常驻时自动轮询，新工单无需管理员手动刷新即可出现。
onMounted(() => {
  refreshTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible' && !loading.value) void loadQueue()
  }, 20_000)
})
onUnmounted(() => {
  if (refreshTimer !== undefined) window.clearInterval(refreshTimer)
})
</script>

<template>
  <section class="ticket-ui ticket-queue" :data-variant="props.variant" :aria-label="t('ticketCenter.queue.label')">
    <header class="ticket-queue__intro">
      <div>
        <p class="ticket-ui__eyebrow">NEXUS / OPERATIONS DESK</p>
        <h1>{{ t('ticketCenter.queue.title') }}</h1>
        <p>{{ t('ticketCenter.queue.subtitle') }}</p>
      </div>
      <div class="ticket-queue__intro-actions">
        <RouterLink
          to="/tickets?mine=1"
          class="ticket-ui__button ticket-ui__button--ghost"
        >
          {{ t('ticketCenter.queue.myTicketsEntry') }}
        </RouterLink>
        <RouterLink
          v-if="managerMode"
          to="/admin/tickets/stats"
          class="ticket-ui__button ticket-ui__button--ghost"
        >
          {{ t('ticketCenter.queue.statsEntry') }}
        </RouterLink>
        <button type="button" class="ticket-ui__button" @click="loadQueue">
          {{ t('ticketCenter.actions.refresh') }}
        </button>
      </div>
    </header>

    <div ref="stage" class="ticket-queue__stage">
      <div class="ticket-queue__grid-layer" aria-hidden="true">
        <CursorGrid
          class="ticket-queue__grid-fx"
          :cell-size="44"
          :radius="100"
          :fade-duration="500"
          :hold-time="120"
          :max-opacity="0.36"
          :grid-opacity="0.08"
          :fill-opacity="0.04"
          :spotlight="0.36"
          :click-pulse="false"
          :intro="false"
          :light-mode="!bitsTokens.isDark"
          :color="bitsTokens.primary"
          :grid-color="cursorGridColor"
        />
      </div>
      <div class="ticket-queue__stage-content">
        <div class="ticket-queue__topbar">
          <div class="ticket-queue__queue-label">
            <div class="ticket-queue__tech-mark" aria-hidden="true">N.</div>
            <div>
              <span class="ticket-ui__eyebrow">ACTIVE QUEUE</span>
              <span class="ticket-queue__queue-count">
                <strong>{{ String(unassignedOnPage).padStart(2, '0') }}</strong>
                {{ t('ticketCenter.queue.unassignedOnPage') }}
              </span>
            </div>
          </div>
          <div class="ticket-queue__tech-text" aria-hidden="true">
            <TechText
              text="TICKET / DISPATCH"
              :font-size="22"
              color="currentColor"
              :accent-color="bitsTokens.primary"
              :font-weight="600"
              :letter-spacing="-0.03"
              :reach="105"
              :softness="0.84"
              :specks="4"
              :labels="false"
              :guides="false"
              :selection="false"
              :draggable="false"
              :click-kick="false"
              :sweep="false"
              intro="none"
            />
          </div>
          <div class="ticket-queue__quick-stat">
            <span>{{ managerMode ? t('ticketCenter.queue.scopeGlobal') : t('ticketCenter.queue.scopeGroups') }}</span>
            <strong>
              <CountUp v-if="!managerMode" :to="availableGroups.length" :duration="0.7" />
              <template v-else>ALL</template>
            </strong>
          </div>
        </div>

        <div class="ticket-queue__filters">
          <label>
            <span>{{ t('ticketCenter.filters.status') }}</span>
            <select v-model="statusFilter">
              <option value="all">{{ t('ticketCenter.filters.allStatuses') }}</option>
              <option v-for="state in TICKET_STATUSES" :key="state" :value="state">
                {{ t(`ticketCenter.status.${state}`) }}
              </option>
            </select>
          </label>
          <label>
            <span>{{ t('ticketCenter.filters.module') }}</span>
            <select v-model="moduleFilter">
              <option value="all">{{ t('ticketCenter.filters.allModules') }}</option>
              <option v-for="module in TICKET_MODULES" :key="module" :value="module">
                {{ t(`ticketCenter.module.${module}`) }}
              </option>
            </select>
          </label>
          <label>
            <span>{{ t('ticketCenter.filters.group') }}</span>
            <select v-model="groupFilter">
              <option value="all">{{ t('ticketCenter.filters.allGroups') }}</option>
              <option v-for="module in availableGroups" :key="module" :value="module">
                {{ t(`ticketCenter.module.${module}`) }}
              </option>
            </select>
          </label>
          <button v-if="hasActiveFilters" type="button" class="ticket-queue__reset" @click="resetFilters">
            {{ t('ticketCenter.filters.clear') }}
          </button>
          <span class="ticket-queue__total">{{ t('ticketCenter.queue.total', { count: total }) }}</span>
        </div>

        <div class="ticket-queue__columns">
          <div class="ticket-queue__list" :aria-label="t('ticketCenter.queue.listLabel')">
            <div class="ticket-queue__list-head">
              <span>{{ t('ticketCenter.queue.ticketAndReporter') }}</span>
              <span>{{ t('ticketCenter.portal.status') }}</span>
            </div>
            <p v-if="loading" class="ticket-queue__empty" role="status">{{ t('ticketCenter.queue.loading') }}</p>
            <div v-else-if="loadError" class="ticket-queue__empty" role="alert">
              <span>{{ loadError }}</span>
              <button type="button" class="ticket-ui__button" @click="loadQueue">
                {{ t('ticketCenter.actions.retry') }}
              </button>
            </div>
            <p v-else-if="tickets.length === 0" class="ticket-queue__empty">
              {{ t('ticketCenter.queue.empty') }}
            </p>
            <template v-else>
              <button
                v-for="ticket in tickets"
                :key="ticket.id"
                type="button"
                class="ticket-queue__row ticket-queue__target"
                :class="{ 'is-selected': selectedId === ticket.id }"
                :aria-current="selectedId === ticket.id ? 'true' : undefined"
                @click="selectedId = ticket.id"
                @dblclick="emit('open-detail', ticket.id)"
              >
                <span class="ticket-queue__row-main">
                  <strong>{{ ticket.subject }}</strong>
                  <small>{{ ticket.ticketNo }} <i>·</i> {{ ticket.reporterUsername }}</small>
                  <span class="ticket-queue__row-groups">
                    {{ ticket.moduleLabel }} <b>→</b> {{ ticket.responsibleGroupLabel }}
                  </span>
                </span>
                <span class="ticket-ui__status" :class="`status-${ticket.status}`">
                  <i aria-hidden="true"></i>{{ t(`ticketCenter.status.${ticket.status}`) }}
                </span>
              </button>
            </template>
          </div>

          <article v-if="selectedTicket" class="ticket-queue__detail">
            <div class="ticket-queue__detail-heading">
              <div>
                <p class="ticket-ui__eyebrow">{{ selectedTicket.ticketNo }}</p>
                <h2>{{ selectedTicket.subject }}</h2>
              </div>
              <span class="ticket-ui__status" :class="`status-${selectedTicket.status}`">
                <i aria-hidden="true"></i>{{ t(`ticketCenter.status.${selectedTicket.status}`) }}
              </span>
            </div>

            <div class="ticket-queue__details-grid">
              <div><span>{{ t('ticketCenter.detail.originalModule') }}</span><strong>{{ selectedTicket.moduleLabel }}</strong></div>
              <div><span>{{ t('ticketCenter.detail.currentGroup') }}</span><strong>{{ selectedTicket.responsibleGroupLabel }}</strong></div>
              <div><span>{{ t('ticketCenter.detail.reporter') }}</span><strong>{{ selectedTicket.reporterUsername }}</strong></div>
              <div><span>{{ t('ticketCenter.detail.assignee') }}</span><strong>{{ selectedTicket.assignee?.username ?? t('ticketCenter.portal.unclaimed') }}</strong></div>
              <div><span>{{ t('ticketCenter.queue.createdAt') }}</span><strong>{{ formatRelativeTime(selectedTicket.createdAt, locale) }}</strong></div>
              <div><span>{{ t('ticketCenter.queue.updatedAt') }}</span><strong>{{ formatRelativeTime(selectedTicket.updatedAt, locale) }}</strong></div>
            </div>

            <p v-if="selectedTicket.status === 'unassigned' && !managerMode" class="ticket-queue__claim-note">
              {{ canClaimSelected ? t('ticketCenter.queue.claimHint') : t('ticketCenter.queue.noClaim') }}
            </p>
            <p v-if="selectedTicket.assignee" class="ticket-queue__timeline-note">
              <span class="ticket-queue__timeline-dot"></span>
              <span>{{ selectedTicket.assignee.username }} · {{ t(`ticketCenter.status.${selectedTicket.status}`) }}</span>
            </p>

            <div class="ticket-queue__actions">
              <button
                type="button"
                class="ticket-ui__button ticket-ui__button--primary"
                @click="emit('open-detail', selectedTicket.id)"
              >
                {{ t('ticketCenter.queue.openDetail') }} <span aria-hidden="true">→</span>
              </button>
            </div>
          </article>
          <article v-else class="ticket-queue__detail ticket-queue__detail--empty">
            <span class="ticket-ui__eyebrow">NO RESULT</span>
            <p>{{ t('ticketCenter.queue.noSelection') }}</p>
          </article>
        </div>

        <nav
          v-if="!loading && !loadError && total > 0"
          class="ticket-queue__pager"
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
      </div>
      <Crosshair
        v-if="stageRef"
        :container-ref="stageRef"
        :color="bitsTokens.primary"
        :opacity="0.32"
        :thickness="1"
        :gap="9"
        :fade="0.22"
        :smoothing="0.24"
        :show-coordinates="false"
        target-effect="lock"
        target-selector=".ticket-queue__target, .ticket-queue__reset"
        :click-pulse="false"
      />
    </div>
  </section>
</template>

<style scoped>
.ticket-ui {
  color: var(--ticket-ink);
}

.ticket-queue__intro,
.ticket-queue__topbar,
.ticket-queue__queue-label,
.ticket-queue__detail-heading,
.ticket-queue__timeline-note {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.ticket-queue__intro {
  align-items: flex-end;
  padding: 2px 0 18px;
}

.ticket-queue__intro-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ticket-ui__eyebrow {
  color: var(--ticket-accent);
  font: 500 12px/1.5 var(--font-mono, var(--font-primary));
  letter-spacing: 0.11em;
}

.ticket-queue__intro h1 {
  margin: 5px 0 0;
  font-size: clamp(24px, 2.7vw, 32px);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.04em;
}

.ticket-queue__intro p:not(.ticket-ui__eyebrow) {
  margin: 7px 0 0;
  color: var(--ticket-muted);
  font-size: 14px;
  line-height: 1.55;
}

.ticket-queue__stage {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  min-height: 480px;
  border: 1px solid var(--ticket-line);
  border-radius: var(--ticket-radius);
  background: color-mix(in srgb, var(--ticket-surface) 94%, var(--ticket-accent));
  box-shadow: var(--ticket-shadow);
}

.ticket-queue__grid-layer {
  position: absolute;
  z-index: 0;
  inset: 0;
  overflow: hidden;
  opacity: 0.42;
  pointer-events: none;
}

.ticket-queue__grid-fx {
  width: 100%;
  height: 100%;
}

.ticket-queue__stage-content {
  position: relative;
  z-index: 1;
  padding: 18px;
}

.ticket-queue__topbar {
  justify-content: flex-start;
  min-height: 48px;
  padding: 0 2px 14px;
  border-bottom: 1px solid var(--ticket-line);
}

.ticket-queue__queue-label {
  justify-content: flex-start;
  min-width: 174px;
}

.ticket-queue__tech-mark {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--ticket-line);
  border-radius: 8px;
  background: var(--ticket-surface);
  color: var(--ticket-accent);
  font-size: 14px;
  font-weight: 600;
}

.ticket-queue__queue-label > div:last-child {
  display: grid;
  gap: 3px;
}

.ticket-queue__queue-count {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-queue__queue-count strong {
  margin-right: 5px;
  color: var(--ticket-ink);
  font-size: 17px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.ticket-queue__tech-text {
  width: 220px;
  height: 36px;
  margin-left: auto;
}

.ticket-queue__quick-stat {
  display: grid;
  gap: 1px;
  min-width: 68px;
  padding-left: 14px;
  border-left: 1px solid var(--ticket-line);
  text-align: right;
}

.ticket-queue__quick-stat span {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-queue__quick-stat strong {
  font: 600 16px var(--font-mono, var(--font-primary));
}

.ticket-queue__filters {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  padding: 14px 0;
  border-bottom: 1px solid var(--ticket-line);
}

.ticket-queue__filters label {
  display: grid;
  gap: 5px;
  min-width: 0;
}

.ticket-queue__filters label > span {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-queue__filters select {
  min-height: 38px;
  max-width: 180px;
  padding: 0 30px 0 10px;
  border: 1px solid var(--ticket-line);
  border-radius: 7px;
  background: var(--ticket-surface);
  color: var(--ticket-ink);
  font: 400 13px var(--font-primary);
  cursor: pointer;
}

.ticket-queue__reset {
  min-height: 38px;
  padding: 0 11px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--ticket-muted);
  font: 500 13px var(--font-primary);
  cursor: pointer;
}

.ticket-queue__reset:hover {
  border-color: var(--ticket-line);
  background: var(--ticket-surface);
  color: var(--ticket-ink);
}

.ticket-queue__total {
  margin-left: auto;
  color: var(--ticket-muted);
  font-size: 13px;
}

.ticket-queue__columns {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(300px, 1.1fr);
  gap: 14px;
  padding-top: 14px;
}

.ticket-queue__list {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--ticket-line);
  border-radius: 9px;
  background: var(--ticket-surface);
}

.ticket-queue__list-head {
  display: flex;
  justify-content: space-between;
  padding: 11px 13px;
  border-bottom: 1px solid var(--ticket-line);
  color: var(--ticket-muted);
  font: 500 12px var(--font-mono, var(--font-primary));
  letter-spacing: 0.04em;
}

.ticket-queue__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 8px;
  width: 100%;
  min-height: 76px;
  padding: 12px 13px;
  border: 0;
  border-bottom: 1px solid var(--ticket-line);
  background: transparent;
  color: var(--ticket-ink);
  text-align: left;
  cursor: pointer;
  transition: background-color 140ms ease;
}

.ticket-queue__row:last-of-type {
  border-bottom: 0;
}

.ticket-queue__row:hover {
  background: var(--ticket-soft);
}

.ticket-queue__row.is-selected {
  background: var(--ticket-accent-soft);
  box-shadow: inset 3px 0 0 var(--ticket-accent);
}

.ticket-queue__row-main {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.ticket-queue__row-main strong {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ticket-queue__row-main small {
  color: var(--ticket-muted);
  font: 400 12px var(--font-mono, var(--font-primary));
}

.ticket-queue__row-main small i {
  padding: 0 3px;
  font-style: normal;
  opacity: 0.6;
}

.ticket-queue__row-groups {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-queue__row-groups b {
  padding: 0 4px;
  color: var(--ticket-accent);
  font-weight: 500;
}

.ticket-ui__status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: max-content;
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

.ticket-queue__empty {
  display: grid;
  justify-items: center;
  gap: 10px;
  margin: 0;
  padding: 32px 14px;
  color: var(--ticket-muted);
  font-size: 14px;
  text-align: center;
}

.ticket-queue__detail {
  display: grid;
  align-content: start;
  gap: 14px;
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--ticket-line);
  border-radius: 9px;
  background: var(--ticket-surface);
}

.ticket-queue__detail-heading {
  align-items: flex-start;
}

.ticket-queue__detail-heading h2 {
  max-width: 460px;
  margin: 4px 0 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.025em;
  overflow-wrap: anywhere;
}

.ticket-queue__details-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border: 1px solid var(--ticket-line);
  border-radius: 8px;
}

.ticket-queue__details-grid > div {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 10px 11px;
}

.ticket-queue__details-grid > div:nth-child(even) {
  border-left: 1px solid var(--ticket-line);
}

.ticket-queue__details-grid > div:nth-child(n + 3) {
  border-top: 1px solid var(--ticket-line);
}

.ticket-queue__details-grid span {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-queue__details-grid strong {
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ticket-queue__actions {
  display: flex;
  justify-content: flex-end;
}

.ticket-queue__claim-note {
  margin: 0;
  color: var(--ticket-warning);
  font-size: 13px;
  line-height: 1.5;
}

.ticket-queue__timeline-note {
  justify-content: flex-start;
  margin: 0;
  padding-top: 10px;
  border-top: 1px solid var(--ticket-line);
  color: var(--ticket-muted);
  font-size: 13px;
}

.ticket-queue__timeline-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--ticket-accent);
}

.ticket-queue__detail--empty {
  place-content: center;
  min-height: 220px;
  color: var(--ticket-muted);
  text-align: center;
  font-size: 14px;
}

.ticket-queue__pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding-top: 18px;
  color: var(--ticket-muted);
  font-size: 13px;
}

.ticket-ui__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid var(--ticket-line);
  border-radius: 8px;
  background: var(--ticket-surface);
  color: var(--ticket-ink);
  font: 500 14px var(--font-primary);
  cursor: pointer;
  text-decoration: none;
  transition: border-color 150ms ease, color 150ms ease, background-color 150ms ease;
}

.ticket-ui__button:hover:not(:disabled) {
  border-color: var(--ticket-accent);
  color: var(--ticket-accent);
}

.ticket-ui__button:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.ticket-ui__button--primary {
  border-color: var(--ticket-accent);
  background: var(--ticket-accent);
  color: var(--ticket-on-accent);
}

.ticket-ui__button--primary:hover:not(:disabled) {
  color: var(--ticket-on-accent);
  filter: brightness(1.04);
}

.ticket-ui__button--ghost {
  background: transparent;
}

@media (max-width: 900px) {
  .ticket-queue__columns {
    grid-template-columns: 1fr;
  }

  .ticket-queue__intro {
    align-items: flex-start;
    flex-direction: column;
  }
}

@media (max-width: 640px) {
  .ticket-queue__stage-content {
    padding: 12px;
  }

  .ticket-queue__topbar {
    flex-wrap: wrap;
    gap: 10px;
  }

  .ticket-queue__tech-text {
    width: 160px;
    height: 30px;
  }

  .ticket-queue__filters {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ticket-queue__filters select {
    width: 100%;
    max-width: none;
  }

  .ticket-queue__reset,
  .ticket-queue__total {
    margin-left: 0;
  }

  .ticket-queue__total {
    align-self: center;
  }

  .ticket-queue__detail-heading {
    flex-direction: column;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ticket-queue *,
  .ticket-queue *::before,
  .ticket-queue *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
