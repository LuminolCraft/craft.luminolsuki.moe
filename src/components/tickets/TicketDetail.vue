<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BorderGlow from '@/components/bits/BorderGlow.vue'
import CountUp from '@/components/bits/CountUp.vue'
import HoldButton from '@/components/bits/HoldButton.vue'
import PixelTransition from '@/components/bits/PixelTransition.vue'
import SplitFlapText from '@/components/bits/SplitFlapText.vue'
import StarBorder from '@/components/bits/StarBorder.vue'
import TicketAssignmentPanel from './TicketAssignmentPanel.vue'
import TicketAttachmentGallery from './TicketAttachmentGallery.vue'
import TicketAttachmentPicker from './TicketAttachmentPicker.vue'
import { useToastStore } from '@/stores/toast'
import { useAuthStore } from '@/stores/auth'
import { useAuthorizationStore } from '@/stores/authorization'
import { errorToResetAt, isAppError } from '@/lib/api'
import {
  TICKET_ADMIN_ROLES,
  TICKET_HANDLING_STATUSES,
  TICKET_MODULE_ROLE_MAP,
  TICKET_STATUS_UPDATE_TARGETS,
  assignTicket,
  claimTicket,
  confirmMyTicket,
  formatDateTime,
  formatRelativeTime,
  getMyTicket,
  getQueueTicket,
  releaseTicketClaim,
  reopenMyTicket,
  sendMyTicketMessage,
  sendStaffTicketMessage,
  ticketStreamUrl,
  ticketErrorKey,
  updateTicketStatus,
  type AssignTicketInput,
  type TicketAttachmentView,
  type TicketDetailView,
  type TicketMessageView,
  type TicketPerspective,
  type TicketStatusUpdateTarget,
} from '@/lib/tickets'

const props = defineProps<{
  variant: string
  ticketId: string
  perspective: TicketPerspective
}>()

const { t, locale } = useI18n()
const auth = useAuthStore()
const authz = useAuthorizationStore()
const toast = useToastStore()
const conversationRef = useTemplateRef<HTMLElement>('conversationRef')
const asideRef = useTemplateRef<HTMLElement>('asideRef')

const ticket = ref<TicketDetailView | null>(null)
const loading = ref(true)
const loadError = ref('')
const unavailable = ref(false)
const canRetry = ref(true)
const actionError = ref('')
const busyKey = ref('')
const now = ref(Date.now())
const asideOffset = ref(0)

const body = ref('')
const visibility = ref<'public' | 'internal'>('public')
const replyAttachments = ref<TicketAttachmentView[]>([])
const replyPickerBusy = ref(false)
const reopenOpen = ref(false)
const reopenMessage = ref('')
const assignmentOpen = ref(false)

let loadSeq = 0
let clockTimer: number | undefined
let asideObserver: ResizeObserver | null = null
let eventSource: EventSource | null = null
let streamGeneration = 0
let reconnectAttempt = 0
let connected = false
let componentActive = false
let reconnectTimer: number | undefined
let fallbackTimer: number | undefined
let reconcileTimer: number | undefined
let eventCoalesceTimer: number | undefined

const TICKET_RECONNECT_MIN_MS = 1_000
const TICKET_RECONNECT_MAX_MS = 30_000
const TICKET_FALLBACK_POLL_MS = 30_000
const TICKET_RECONCILE_MS = 60_000
const TICKET_EVENT_COALESCE_MS = 80

const isAdmin = computed(() => authz.hasAnyRole(TICKET_ADMIN_ROLES))
const isAssignee = computed(
  () => Boolean(auth.me && ticket.value?.assignee && ticket.value.assignee.id === auth.me.id),
)
const holdsCurrentGroupRole = computed(() =>
  ticket.value ? authz.hasRole(TICKET_MODULE_ROLE_MAP[ticket.value.responsibleGroup]) : false,
)
const isPrivilegedStaff = computed(() => isAdmin.value || isAssignee.value)
const status = computed(() => ticket.value?.status ?? 'unassigned')
const isActiveHandling = computed(() =>
  (TICKET_HANDLING_STATUSES as readonly string[]).includes(status.value),
)
const deadlineExpired = computed(() => {
  if (!ticket.value || ticket.value.status !== 'resolved') return false
  return ticket.value.confirmDeadline === null || now.value >= ticket.value.confirmDeadline
})

const visibleMessages = computed<TicketMessageView[]>(() => {
  if (!ticket.value) return []
  return props.perspective === 'reporter'
    ? ticket.value.messages.filter((message) => message.kind === 'public')
    : ticket.value.messages
})
const publicMessageCount = computed(
  () => ticket.value?.messages.filter((message) => message.kind === 'public').length ?? 0,
)

const canReply = computed(() => {
  if (!ticket.value) return false
  if (props.perspective === 'reporter') {
    return ['unassigned', 'in_progress', 'waiting_user', 'suspended'].includes(ticket.value.status)
  }
  return isActiveHandling.value && Boolean(ticket.value.assignee) && isPrivilegedStaff.value
})
const canClaim = computed(
  () =>
    props.perspective === 'staff' &&
    status.value === 'unassigned' &&
    ticket.value?.assignee === null &&
    holdsCurrentGroupRole.value,
)
const canUpdateStatus = computed(
  () =>
    props.perspective === 'staff' &&
    isActiveHandling.value &&
    Boolean(ticket.value?.assignee) &&
    isPrivilegedStaff.value,
)
const canRelease = computed(
  () =>
    props.perspective === 'staff' &&
    Boolean(ticket.value?.assignee) &&
    ['in_progress', 'waiting_user', 'suspended', 'resolved'].includes(status.value) &&
    isPrivilegedStaff.value,
)
const canAssign = computed(
  () => props.perspective === 'staff' && isAdmin.value && status.value !== 'closed',
)
const canConfirm = computed(
  () => props.perspective === 'reporter' && status.value === 'resolved' && !deadlineExpired.value,
)
const canReopen = computed(() => canConfirm.value)
const statusTargets = computed<TicketStatusUpdateTarget[]>(() =>
  TICKET_STATUS_UPDATE_TARGETS.filter((target) => target !== status.value),
)

const currentStatusCode = computed(
  () =>
    ({
      unassigned: 'UNASSIGNED',
      in_progress: 'IN PROGRESS',
      waiting_user: 'WAITING USER',
      suspended: 'SUSPENDED',
      resolved: 'RESOLVED',
      closed: 'CLOSED',
    })[status.value],
)
const progressStep = computed(() => {
  if (status.value === 'closed') return 4
  if (status.value === 'resolved') return 3
  if (status.value === 'unassigned') return 1
  return 2
})
const nextStepText = computed(() => {
  if (status.value === 'closed') return t('ticketCenter.detail.nextArchived')
  if (status.value === 'resolved') {
    if (deadlineExpired.value) return t('ticketCenter.detail.nextAwaitArchive')
    return props.perspective === 'reporter'
      ? t('ticketCenter.detail.nextConfirm')
      : t('ticketCenter.detail.nextWaitUser')
  }
  if (status.value === 'unassigned') return t('ticketCenter.detail.nextWaitClaim')
  return props.perspective === 'reporter'
    ? t('ticketCenter.detail.nextWaitUpdate')
    : t('ticketCenter.detail.nextHandle')
})
const deadlineLabel = computed(() => {
  const current = ticket.value
  if (!current || current.status !== 'resolved') return ''
  if (deadlineExpired.value || current.confirmDeadline === null) {
    return t('ticketCenter.detail.deadlineExpired')
  }
  const remaining = current.confirmDeadline - now.value
  return t('ticketCenter.detail.deadlineActive', {
    time: formatDateTime(current.confirmDeadline, locale.value),
    remaining: formatRemaining(remaining),
  })
})
const statusCaption = computed(() => {
  const current = ticket.value
  if (!current) return ''
  if (current.status === 'resolved') {
    return deadlineExpired.value
      ? t('ticketCenter.detail.expiredCaption')
      : t('ticketCenter.detail.resolvedCaption')
  }
  if (current.status === 'closed') {
    if (current.closedAt === null) return t('ticketCenter.detail.closedCaption')
    return current.closeReason === 'user_confirmed'
      ? t('ticketCenter.detail.closedUserCaption', {
          time: formatDateTime(current.closedAt, locale.value),
        })
      : t('ticketCenter.detail.closedAutoCaption', {
          time: formatDateTime(current.closedAt, locale.value),
        })
  }
  return t('ticketCenter.detail.updatedCaption', {
    time: formatRelativeTime(current.updatedAt, locale.value),
  })
})
const retentionHint = computed(() => {
  const current = ticket.value
  if (!current || current.status !== 'closed' || current.closedAt === null) return ''
  const purgeAt = current.closedAt + 90 * 24 * 60 * 60 * 1000
  return t('ticketCenter.detail.retentionHint', {
    time: formatDateTime(purgeAt, locale.value),
  })
})
const readonlyText = computed(() => {
  if (!ticket.value) return ''
  if (status.value === 'closed') return t('ticketCenter.detail.readonlyClosed')
  if (status.value === 'resolved') {
    if (deadlineExpired.value) return t('ticketCenter.detail.readonlyExpired')
    return props.perspective === 'reporter'
      ? t('ticketCenter.detail.readonlyResolvedReporter')
      : t('ticketCenter.detail.readonlyResolvedStaff')
  }
  if (status.value === 'unassigned' && props.perspective === 'staff') {
    return t('ticketCenter.detail.readonlyUnassignedStaff')
  }
  if (props.perspective === 'staff' && ticket.value.assignee) {
    return t('ticketCenter.detail.readonlyNotAssignee')
  }
  return t('ticketCenter.detail.readonlyUnavailable')
})
const backTarget = computed(() => (props.perspective === 'staff' ? '/tickets/manage' : '/tickets'))
const backLabel = computed(() =>
  props.perspective === 'staff'
    ? t('ticketCenter.detail.backToQueue')
    : t('ticketCenter.detail.backToMyTickets'),
)
const accessLabel = computed(() =>
  props.perspective === 'staff'
    ? t('ticketCenter.detail.staffView')
    : t('ticketCenter.detail.reporterView'),
)

function formatRemaining(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000))
  if (minutes >= 24 * 60) {
    return t('ticketCenter.detail.remainingDaysHours', {
      days: Math.floor(minutes / 1440),
      hours: Math.floor((minutes % 1440) / 60),
    })
  }
  if (minutes >= 60) {
    return t('ticketCenter.detail.remainingHoursMinutes', {
      hours: Math.floor(minutes / 60),
      minutes: minutes % 60,
    })
  }
  return t('ticketCenter.detail.remainingMinutes', { minutes })
}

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

function messageKindLabel(message: TicketMessageView): string {
  if (message.kind === 'internal') return t('ticketCenter.detail.kindInternal')
  if (message.kind === 'system') return t('ticketCenter.detail.kindSystem')
  return message.authorKind === 'reporter'
    ? t('ticketCenter.detail.kindReporter')
    : t('ticketCenter.detail.kindStaff')
}

function applyTicket(dto: TicketDetailView): void {
  ticket.value = {
    ...dto,
    messages: Array.isArray(dto.messages) ? dto.messages : [],
    attachments: Array.isArray(dto.attachments) ? dto.attachments : [],
  }
}

async function loadTicket(options: { keepActionError?: boolean; silent?: boolean } = {}): Promise<void> {
  const seq = ++loadSeq
  if (!options.silent) {
    loading.value = true
    loadError.value = ''
    unavailable.value = false
    canRetry.value = true
    if (!options.keepActionError) actionError.value = ''
  }
  try {
    const dto =
      props.perspective === 'reporter'
        ? await getMyTicket(props.ticketId)
        : await getQueueTicket(props.ticketId)
    if (seq !== loadSeq) return
    applyTicket(dto)
  } catch (error) {
    if (seq !== loadSeq) return
    if (options.silent) return
    ticket.value = null
    loadError.value = describeError(error)
    const code = isAppError(error) ? error.code : ''
    if (
      code === 'TICKET_NOT_FOUND' ||
      code === 'TICKET_ACCESS_DENIED' ||
      code === 'FORBIDDEN'
    ) {
      unavailable.value = true
      canRetry.value = false
    }
  } finally {
    if (!options.silent && seq === loadSeq) loading.value = false
  }
}

async function runAction(
  key: string,
  action: () => Promise<TicketDetailView>,
): Promise<boolean> {
  if (busyKey.value) return false
  busyKey.value = key
  actionError.value = ''
  try {
    const dto = await action()
    // 写操作响应是更新的权威快照：使仍在途的轮询/手动 GET 失效，避免旧响应覆盖新消息。
    loadSeq += 1
    loading.value = false
    applyTicket(dto)
    return true
  } catch (error) {
    actionError.value = describeError(error)
    const code = isAppError(error) ? error.code : ''
    if (
      code === 'TICKET_STATE_CONFLICT' ||
      code === 'TICKET_NOT_FOUND' ||
      code === 'TICKET_ACCESS_DENIED' ||
      code === 'FORBIDDEN'
    ) {
      await loadTicket({ keepActionError: true })
    }
    return false
  } finally {
    if (busyKey.value === key) busyKey.value = ''
  }
}

async function submitReply(): Promise<void> {
  const current = ticket.value
  const cleanBody = body.value.trim()
  if (!current || !cleanBody || !canReply.value || replyPickerBusy.value || busyKey.value) return
  const attachmentIds = replyAttachments.value.map((attachment) => attachment.id)
  const input = {
    body: cleanBody,
    ...(attachmentIds.length ? { attachmentIds } : {}),
  }
  const ok = await runAction(
    'reply',
    () =>
      props.perspective === 'reporter'
        ? sendMyTicketMessage(current.id, input)
        : sendStaffTicketMessage(current.id, { ...input, visibility: visibility.value }),
  )
  if (!ok) return
  body.value = ''
  replyAttachments.value = []
  visibility.value = 'public'
  toast.success(t('ticketCenter.toast.replyTitle'), t('ticketCenter.toast.replyDescription'))
}

async function confirmSolved(): Promise<void> {
  const current = ticket.value
  if (!current || !canConfirm.value || busyKey.value) return
  const ok = await runAction('confirm', () => confirmMyTicket(current.id))
  if (!ok) return
  reopenOpen.value = false
  toast.success(t('ticketCenter.toast.solvedTitle'), t('ticketCenter.toast.solvedDescription'))
}

function openReopen(): void {
  if (!canReopen.value) return
  actionError.value = ''
  reopenOpen.value = true
}

async function submitReopen(): Promise<void> {
  const current = ticket.value
  if (!current || !canReopen.value || busyKey.value) return
  const message = reopenMessage.value.trim()
  if (message.length > 2000) {
    actionError.value = t('ticketCenter.errors.validation')
    return
  }
  const ok = await runAction('reopen', () =>
    reopenMyTicket(current.id, message ? { message } : {}),
  )
  if (!ok) return
  reopenOpen.value = false
  reopenMessage.value = ''
  toast.success(t('ticketCenter.toast.reopenedTitle'), t('ticketCenter.toast.reopenedDescription'))
}

async function claim(): Promise<void> {
  const current = ticket.value
  if (!current || !canClaim.value || busyKey.value) return
  const ok = await runAction('claim', () => claimTicket(current.id))
  if (!ok) return
  toast.success(t('ticketCenter.toast.claimedTitle'), t('ticketCenter.toast.claimedDescription'))
}

async function releaseClaim(): Promise<void> {
  const current = ticket.value
  if (!current || !canRelease.value || busyKey.value) return
  const message =
    current.status === 'resolved'
      ? t('ticketCenter.detail.releaseResolvedConfirm')
      : t('ticketCenter.detail.releaseConfirm')
  if (!window.confirm(message)) return
  const ok = await runAction('release', () => releaseTicketClaim(current.id))
  if (!ok) return
  toast.success(t('ticketCenter.toast.releasedTitle'), t('ticketCenter.toast.releasedDescription'))
}

async function changeStatus(target: TicketStatusUpdateTarget): Promise<void> {
  const current = ticket.value
  if (!current || !canUpdateStatus.value || busyKey.value || target === current.status) return
  if (target === 'resolved' && !window.confirm(t('ticketCenter.detail.resolveConfirm'))) return
  const ok = await runAction(`status-${target}`, () => updateTicketStatus(current.id, target))
  if (!ok) return
  toast.success(t('ticketCenter.toast.statusUpdatedTitle'), t('ticketCenter.toast.statusUpdatedDescription', {
    status: t(`ticketCenter.status.${target}`),
  }))
}

async function applyAssignment(input: AssignTicketInput): Promise<void> {
  const current = ticket.value
  if (!current || !canAssign.value || busyKey.value) return
  const ok = await runAction('assignment', () => assignTicket(current.id, input))
  if (!ok) return
  assignmentOpen.value = false
  toast.success(t('ticketCenter.toast.assignedTitle'), t('ticketCenter.toast.assignedDescription'))
}

function updateAsideOffset(): void {
  if (window.matchMedia('(max-width: 860px)').matches) {
    asideOffset.value = 0
    return
  }
  const conversation = conversationRef.value
  const aside = asideRef.value
  if (!conversation || !aside) return
  asideOffset.value = Math.max(0, Math.min(48, (conversation.offsetHeight - aside.offsetHeight) / 2))
}

function syncTicketInBackground(): void {
  if (document.visibilityState !== 'visible' || busyKey.value) return
  void loadTicket({ silent: true, keepActionError: true })
}

function stopFallbackPoll(): void {
  if (fallbackTimer !== undefined) {
    window.clearInterval(fallbackTimer)
    fallbackTimer = undefined
  }
}

function startFallbackPoll(): void {
  if (connected || fallbackTimer !== undefined) return
  fallbackTimer = window.setInterval(() => syncTicketInBackground(), TICKET_FALLBACK_POLL_MS)
}

function stopReconcile(): void {
  if (reconcileTimer !== undefined) {
    window.clearInterval(reconcileTimer)
    reconcileTimer = undefined
  }
}

function startReconcile(): void {
  if (reconcileTimer !== undefined) return
  reconcileTimer = window.setInterval(() => syncTicketInBackground(), TICKET_RECONCILE_MS)
}

function closeTicketStream(): void {
  streamGeneration += 1
  connected = false
  if (eventSource) {
    eventSource.onopen = null
    eventSource.onmessage = null
    eventSource.onerror = null
    eventSource.close()
    eventSource = null
  }
  if (reconnectTimer !== undefined) {
    window.clearTimeout(reconnectTimer)
    reconnectTimer = undefined
  }
  if (eventCoalesceTimer !== undefined) {
    window.clearTimeout(eventCoalesceTimer)
    eventCoalesceTimer = undefined
  }
  stopFallbackPoll()
  stopReconcile()
}

function scheduleEventReload(): void {
  if (eventCoalesceTimer !== undefined) return
  eventCoalesceTimer = window.setTimeout(() => {
    eventCoalesceTimer = undefined
    if (componentActive) void loadTicket({ silent: true, keepActionError: true })
  }, TICKET_EVENT_COALESCE_MS)
}

function scheduleReconnect(): void {
  if (reconnectTimer !== undefined || !componentActive) return
  const base = Math.min(
    TICKET_RECONNECT_MAX_MS,
    TICKET_RECONNECT_MIN_MS * 2 ** Math.min(reconnectAttempt, 5),
  )
  reconnectAttempt += 1
  const delay = Math.round(base * (0.8 + Math.random() * 0.4))
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = undefined
    if (componentActive) connectTicketStream()
  }, delay)
}

function connectTicketStream(): void {
  if (!componentActive) return
  if (typeof EventSource === 'undefined') {
    startFallbackPoll()
    return
  }
  const gen = ++streamGeneration
  let source: EventSource
  try {
    source = new EventSource(ticketStreamUrl(props.ticketId, props.perspective), {
      withCredentials: true,
    })
  } catch {
    startFallbackPoll()
    scheduleReconnect()
    return
  }
  eventSource = source
  source.addEventListener('ready', () => {
    if (gen !== streamGeneration || !componentActive) return
    connected = true
    reconnectAttempt = 0
    if (reconnectTimer !== undefined) {
      window.clearTimeout(reconnectTimer)
      reconnectTimer = undefined
    }
    stopFallbackPoll()
    startReconcile()
    void loadTicket({ silent: true, keepActionError: true })
  })
  source.addEventListener('ticket', (event: Event) => {
    if (gen !== streamGeneration || !componentActive) return
    let payload: { type?: unknown; ticketId?: unknown; revision?: unknown }
    try {
      payload = JSON.parse((event as MessageEvent<string>).data) as typeof payload
    } catch {
      return
    }
    if (
      payload.type !== 'ticket.changed' ||
      payload.ticketId !== props.ticketId ||
      typeof payload.revision !== 'number' ||
      !Number.isInteger(payload.revision)
    ) {
      return
    }
    if (payload.revision <= (ticket.value?.revision ?? 0)) return
    scheduleEventReload()
  })
  source.onerror = () => {
    if (gen !== streamGeneration || !componentActive) return
    connected = false
    stopReconcile()
    source.close()
    if (eventSource === source) eventSource = null
    startFallbackPoll()
    scheduleReconnect()
  }
}

function handleVisibilityChange(): void {
  if (document.visibilityState !== 'visible') return
  syncTicketInBackground()
  if (componentActive && !eventSource && reconnectTimer === undefined) connectTicketStream()
}

onMounted(async () => {
  componentActive = true
  clockTimer = window.setInterval(() => {
    now.value = Date.now()
  }, 30_000)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  await loadTicket()
  if (componentActive) connectTicketStream()
  await nextTick()
  updateAsideOffset()
  window.addEventListener('resize', updateAsideOffset)
  if (typeof ResizeObserver !== 'undefined' && conversationRef.value && asideRef.value) {
    asideObserver = new ResizeObserver(updateAsideOffset)
    asideObserver.observe(conversationRef.value)
    asideObserver.observe(asideRef.value)
  }
})

onBeforeUnmount(() => {
  componentActive = false
  loadSeq += 1
  window.clearInterval(clockTimer)
  closeTicketStream()
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  asideObserver?.disconnect()
  window.removeEventListener('resize', updateAsideOffset)
})

watch(
  () => [props.ticketId, props.perspective] as const,
  () => {
    reopenOpen.value = false
    reopenMessage.value = ''
    assignmentOpen.value = false
    body.value = ''
    replyAttachments.value = []
    visibility.value = 'public'
    reconnectAttempt = 0
    closeTicketStream()
    void loadTicket()
    if (componentActive) connectTicketStream()
  },
)
watch(canReply, (allowed) => {
  if (!allowed && busyKey.value !== 'reply') {
    body.value = ''
    replyAttachments.value = []
  }
})
</script>

<template>
  <section class="ticket-ui ticket-detail" :data-variant="props.variant" :aria-label="t('ticketCenter.detail.label')">
    <div v-if="loading && !ticket" class="ticket-detail__denied" role="status">
      {{ t('ticketCenter.detail.loading') }}
    </div>
    <div v-else-if="!ticket" class="ticket-detail__denied" role="alert">
      <p class="ticket-ui__eyebrow">{{ unavailable ? 'ACCESS DENIED' : 'LOAD FAILED' }}</p>
      <h1>{{ loadError }}</h1>
      <p>{{ unavailable ? t('ticketCenter.detail.unavailableDescription') : t('ticketCenter.detail.loadErrorDescription') }}</p>
      <div class="ticket-detail__denied-actions">
        <RouterLink :to="backTarget" class="ticket-ui__button">{{ backLabel }}</RouterLink>
        <button v-if="canRetry" type="button" class="ticket-ui__button ticket-ui__button--primary" @click="loadTicket()">
          {{ t('ticketCenter.actions.retry') }}
        </button>
      </div>
    </div>

    <template v-else>
      <div class="ticket-detail__navline">
        <RouterLink :to="backTarget" class="ticket-detail__back">← {{ backLabel }}</RouterLink>
        <button type="button" class="ticket-detail__refresh" :disabled="loading" @click="loadTicket()">
          {{ loading ? t('ticketCenter.detail.refreshing') : t('ticketCenter.actions.refresh') }}
        </button>
      </div>

      <header class="ticket-detail__topline">
        <div>
          <p class="ticket-ui__eyebrow">
            {{ ticket.ticketNo }} <span>/</span> {{ formatRelativeTime(ticket.createdAt, locale) }}
          </p>
          <h1>{{ ticket.subject }}</h1>
        </div>
        <span class="ticket-detail__access-role">{{ accessLabel }}</span>
      </header>

      <div v-if="actionError" class="ticket-detail__action-error" role="alert">
        <span>{{ actionError }}</span>
        <button type="button" @click="actionError = ''">{{ t('ticketCenter.actions.dismiss') }}</button>
      </div>

      <div class="ticket-detail__status-band">
        <div class="ticket-detail__status-copy">
          <span class="ticket-ui__eyebrow">CURRENT STATUS</span>
          <strong class="ticket-detail__status-label">{{ t(`ticketCenter.status.${status}`) }}</strong>
          <span class="ticket-detail__status-caption">{{ statusCaption }}</span>
        </div>
        <div class="ticket-detail__status-art" aria-hidden="true">
          <SplitFlapText
            class="ticket-detail__flap"
            :text="currentStatusCode"
            charset="alphanumeric"
            :font-size="16"
            :flip-duration="0.13"
            :stagger="0.025"
            :loop="false"
            :intro="false"
            tile-style="minimal"
            :tile-color="'var(--ticket-surface-soft, #f5f4f8)'"
            :text-color="'var(--ticket-accent, #6d4fd0)'"
            :tile-radius="4"
            :gap="2"
            :pad-to="14"
          />
        </div>
      </div>
      <p v-if="deadlineLabel" class="ticket-detail__deadline" :class="{ 'is-expired': deadlineExpired }">
        {{ deadlineLabel }}
      </p>
      <p v-else-if="retentionHint" class="ticket-detail__deadline">{{ retentionHint }}</p>

      <div class="ticket-detail__meta-grid">
        <div><span>{{ t('ticketCenter.detail.originalModule') }}</span><strong>{{ ticket.moduleLabel }}</strong></div>
        <div><span>{{ t('ticketCenter.detail.currentGroup') }}</span><strong>{{ ticket.responsibleGroupLabel }}</strong></div>
        <div><span>{{ t('ticketCenter.detail.reporter') }}</span><strong>{{ ticket.reporterUsername }}</strong></div>
        <div><span>{{ t('ticketCenter.detail.assignee') }}</span><strong>{{ ticket.assignee?.username ?? t('ticketCenter.portal.unclaimed') }}</strong></div>
      </div>

      <div class="ticket-detail__body-grid">
        <main ref="conversationRef" class="ticket-detail__conversation">
          <div class="ticket-detail__section-title">
            <div>
              <p class="ticket-ui__eyebrow">CONVERSATION</p>
              <h2>{{ t('ticketCenter.detail.timelineTitle') }}</h2>
            </div>
            <span class="ticket-detail__message-count">
              <strong>{{ publicMessageCount }}</strong> {{ t('ticketCenter.detail.publicReplyCount') }}
            </span>
          </div>

          <article class="ticket-detail__original">
            <div class="ticket-detail__message-head">
              <span class="ticket-detail__avatar">{{ ticket.reporterUsername.slice(0, 1) }}</span>
              <span>
                <strong>{{ ticket.reporterUsername }}</strong>
                <small>{{ t('ticketCenter.detail.originalDescription') }} · {{ formatRelativeTime(ticket.createdAt, locale) }}</small>
              </span>
              <span class="ticket-detail__message-kind">{{ t('ticketCenter.detail.originalKind') }}</span>
            </div>
            <p>{{ ticket.content }}</p>
            <TicketAttachmentGallery :attachments="ticket.attachments" />
          </article>

          <ol v-if="visibleMessages.length" class="ticket-detail__timeline" :aria-label="t('ticketCenter.detail.timelineAria')">
            <li
              v-for="message in visibleMessages"
              :key="message.id"
              class="ticket-detail__event"
              :class="`kind-${message.kind}`"
            >
              <span class="ticket-detail__event-marker" aria-hidden="true"></span>
              <article class="ticket-detail__message">
                <div class="ticket-detail__message-head">
                  <span
                    class="ticket-detail__avatar"
                    :class="{ 'is-staff': message.authorKind === 'staff', 'is-system': message.kind === 'system' }"
                  >
                    {{ message.authorKind === 'system' ? 'N' : (message.authorUsername?.slice(0, 1) ?? '•') }}
                  </span>
                  <span>
                    <strong>{{ message.authorUsername ?? t('ticketCenter.detail.systemAuthor') }}</strong>
                    <small>
                      {{ formatRelativeTime(message.createdAt, locale) }}
                      <template v-if="message.eventType">
                        <i aria-hidden="true">·</i> {{ message.eventType }}
                      </template>
                    </small>
                  </span>
                  <span class="ticket-detail__message-kind" :class="`kind-label-${message.kind}`">
                    {{ messageKindLabel(message) }}
                  </span>
                </div>
                <p>{{ message.body }}</p>
                <TicketAttachmentGallery :attachments="message.attachments" compact />
              </article>
            </li>
          </ol>
          <p v-else class="ticket-detail__no-messages">{{ t('ticketCenter.detail.noMessages') }}</p>

          <form
            v-if="canReply"
            class="ticket-detail__reply"
            @submit.prevent="submitReply"
          >
            <div class="ticket-detail__reply-mode">
              <span class="ticket-ui__eyebrow">
                {{ perspective === 'reporter' ? 'PUBLIC REPLY' : 'REPLY VISIBILITY' }}
              </span>
              <div
                v-if="perspective === 'staff'"
                class="ticket-detail__visibility-switch"
                role="group"
                :aria-label="t('ticketCenter.detail.visibilityLabel')"
              >
                <button
                  type="button"
                  :class="{ 'is-active': visibility === 'public' }"
                  :aria-pressed="visibility === 'public'"
                  @click="visibility = 'public'"
                >
                  {{ t('ticketCenter.detail.publicReply') }}
                </button>
                <button
                  type="button"
                  :class="{ 'is-active': visibility === 'internal' }"
                  :aria-pressed="visibility === 'internal'"
                  @click="visibility = 'internal'"
                >
                  {{ t('ticketCenter.detail.internalNote') }}
                </button>
              </div>
              <span v-else class="ticket-detail__only-public">{{ t('ticketCenter.detail.onlyPublic') }}</span>
            </div>
            <label class="ticket-ui__field">
              <span class="sr-only">{{ t('ticketCenter.detail.replyContent') }}</span>
              <textarea
                v-model="body"
                rows="3"
                maxlength="4000"
                :placeholder="perspective === 'reporter' ? t('ticketCenter.detail.replyPlaceholderReporter') : visibility === 'internal' ? t('ticketCenter.detail.replyPlaceholderInternal') : t('ticketCenter.detail.replyPlaceholderStaff')"
              />
            </label>
            <TicketAttachmentPicker
              v-model="replyAttachments"
              :disabled="busyKey === 'reply'"
              @update:busy="replyPickerBusy = $event"
            />
            <div class="ticket-detail__reply-foot">
              <span>{{ t('ticketCenter.detail.replyHint') }}</span>
              <button
                type="submit"
                class="ticket-ui__button ticket-ui__button--primary"
                :disabled="!body.trim() || busyKey === 'reply' || replyPickerBusy"
              >
                {{ busyKey === 'reply' ? t('ticketCenter.detail.sendingReply') : t('ticketCenter.detail.sendReply') }}
              </button>
            </div>
          </form>
          <div v-else class="ticket-detail__readonly" role="status">
            <span aria-hidden="true">◌</span>
            {{ readonlyText }}
          </div>
        </main>

        <aside ref="asideRef" class="ticket-detail__aside" :style="{ '--aside-offset': `${asideOffset}px` }">
          <BorderGlow
            class="ticket-detail__progress-glow"
            :edge-sensitivity="0"
            glow-color="266 42 70"
            :glow-radius="16"
            :glow-intensity="0.34"
            :fill-opacity="0.04"
            :border-radius="Number(10)"
          >
            <div class="ticket-detail__progress-card">
              <div class="ticket-detail__progress-heading">
                <span class="ticket-ui__eyebrow">PROGRESS</span>
                <span class="ticket-detail__step-count">0{{ progressStep }} / 04</span>
              </div>
              <div class="ticket-detail__steps">
                <div class="is-done"><i>✓</i><span>{{ t('ticketCenter.detail.stepSubmitted') }}</span></div>
                <div :class="{ 'is-done': progressStep >= 2, 'is-current': progressStep === 2 }"><i>✓</i><span>{{ t('ticketCenter.detail.stepHandling') }}</span></div>
                <div :class="{ 'is-done': progressStep >= 3, 'is-current': progressStep === 3 }"><i>✓</i><span>{{ t('ticketCenter.detail.stepWaitingConfirm') }}</span></div>
                <div :class="{ 'is-done': progressStep >= 4, 'is-current': progressStep === 4 }"><i>✓</i><span>{{ t('ticketCenter.detail.stepArchived') }}</span></div>
              </div>
              <PixelTransition
                class="ticket-detail__pixel-state"
                :grid-size="5"
                :once="false"
                :pixel-color="'var(--ticket-accent, #6d4fd0)'"
                :fill-span="0.18"
                :clear-span="0.16"
                :pixel-duration="0.035"
                :aspect-ratio="'23%'"
                :border-radius="6"
              >
                <template #first>
                  <div class="ticket-detail__pixel-content">
                    <span>{{ t('ticketCenter.detail.currentStatus') }}</span>
                    <strong>{{ t(`ticketCenter.status.${status}`) }}</strong>
                  </div>
                </template>
                <template #second>
                  <div class="ticket-detail__pixel-content">
                    <span>{{ t('ticketCenter.detail.nextStep') }}</span>
                    <strong>{{ nextStepText }}</strong>
                  </div>
                </template>
              </PixelTransition>
              <p class="ticket-detail__pixel-hint">{{ t('ticketCenter.detail.pixelHint') }}</p>
            </div>
          </BorderGlow>

          <div class="ticket-detail__private-count">
            <span>{{ t('ticketCenter.detail.publicReplyCount') }}</span>
            <strong><span class="sr-only">{{ publicMessageCount }}</span><span aria-hidden="true"><CountUp :to="publicMessageCount" :duration="0.45" /></span></strong>
            <small>{{ t('ticketCenter.detail.publicCountHint') }}</small>
          </div>

          <div v-if="perspective === 'reporter' && canConfirm" class="ticket-detail__actions">
            <p class="ticket-detail__confirm-copy">{{ t('ticketCenter.detail.confirmCopy') }}</p>
            <StarBorder
              as="div"
              class="ticket-detail__star-confirm"
              color="var(--ticket-accent, #6d4fd0)"
              speed="8s"
              :thickness="1"
              radius="8px"
              background="var(--ticket-surface, #fff)"
              border-color="var(--ticket-line, rgba(25,20,35,.11))"
            >
              <HoldButton
                :label="t('ticketCenter.detail.confirmHold')"
                :done-label="t('ticketCenter.detail.confirmed')"
                :duration="900"
                size="sm"
                accent-color="var(--ticket-accent, #6d4fd0)"
                fill-color="var(--ticket-accent-soft, rgba(109,79,208,.08))"
                done-color="var(--ticket-status-resolved-bg, rgba(0,155,124,.12))"
                :done="ticket.status === 'closed'"
                :disabled="busyKey === 'confirm'"
                @hold="confirmSolved"
              />
            </StarBorder>
            <button class="ticket-detail__control" type="button" :disabled="Boolean(busyKey)" @click="openReopen">
              {{ t('ticketCenter.detail.reopenAction') }} <span aria-hidden="true">↗</span>
            </button>

            <form v-if="reopenOpen" class="ticket-detail__reopen" @submit.prevent="submitReopen">
              <label class="ticket-ui__field">
                <span>{{ t('ticketCenter.detail.reopenMessageLabel') }}</span>
                <textarea
                  v-model="reopenMessage"
                  rows="3"
                  maxlength="2000"
                  :placeholder="t('ticketCenter.detail.reopenPlaceholder')"
                />
              </label>
              <small>{{ t('ticketCenter.detail.reopenHint') }}</small>
              <div class="ticket-detail__reopen-actions">
                <button type="button" class="ticket-detail__control ticket-detail__control--subtle" :disabled="Boolean(busyKey)" @click="reopenOpen = false">
                  {{ t('ticketCenter.actions.cancel') }}
                </button>
                <button type="submit" class="ticket-ui__button ticket-ui__button--primary" :disabled="Boolean(busyKey)">
                  {{ busyKey === 'reopen' ? t('ticketCenter.detail.reopening') : t('ticketCenter.detail.reopenSubmit') }}
                </button>
              </div>
            </form>
          </div>

          <div v-if="perspective === 'staff'" class="ticket-detail__actions">
            <button
              v-if="canClaim"
              type="button"
              class="ticket-ui__button ticket-ui__button--primary"
              :disabled="Boolean(busyKey)"
              @click="claim"
            >
              {{ busyKey === 'claim' ? t('ticketCenter.detail.claiming') : t('ticketCenter.detail.claimAction') }}
            </button>
            <p v-else-if="status === 'unassigned'" class="ticket-detail__claim-note">
              {{ t('ticketCenter.detail.claimRoleRequired') }}
            </p>

            <div v-if="canUpdateStatus" class="ticket-detail__status-actions">
              <span>{{ t('ticketCenter.detail.updateStatus') }}</span>
              <div>
                <button
                  v-for="target in statusTargets"
                  :key="target"
                  type="button"
                  class="ticket-detail__status-button"
                  :disabled="Boolean(busyKey)"
                  @click="changeStatus(target)"
                >
                  {{ t(`ticketCenter.status.${target}`) }}
                </button>
              </div>
            </div>

            <button
              v-if="canRelease"
              type="button"
              class="ticket-detail__control ticket-detail__control--error"
              :disabled="Boolean(busyKey)"
              @click="releaseClaim"
            >
              {{ t('ticketCenter.detail.releaseAction') }} <span aria-hidden="true">×</span>
            </button>

            <button
              v-if="canAssign"
              type="button"
              class="ticket-detail__control"
              :aria-expanded="assignmentOpen"
              @click="assignmentOpen = !assignmentOpen"
            >
              {{ assignmentOpen ? t('ticketCenter.assignment.collapse') : t('ticketCenter.assignment.open') }}
              <span aria-hidden="true">{{ assignmentOpen ? '−' : '+' }}</span>
            </button>
          </div>
        </aside>
      </div>

      <TicketAssignmentPanel
        v-if="canAssign && assignmentOpen"
        class="ticket-detail__assignment"
        :ticket="ticket"
        :busy="busyKey === 'assignment'"
        @submit="applyAssignment"
      />
    </template>
  </section>
</template>

<style scoped>
.ticket-ui {
  color: var(--ticket-ink);
}

.ticket-detail__navline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 0 12px;
}

.ticket-detail__back {
  color: var(--ticket-muted);
  font-size: 13px;
  text-decoration: none;
}

.ticket-detail__back:hover {
  color: var(--ticket-accent);
}

.ticket-detail__refresh {
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid var(--ticket-line);
  border-radius: 7px;
  background: transparent;
  color: var(--ticket-muted);
  font: 500 12px var(--font-primary);
  cursor: pointer;
}

.ticket-detail__refresh:hover:not(:disabled) {
  border-color: var(--ticket-accent);
  color: var(--ticket-accent);
}

.ticket-detail__refresh:disabled {
  opacity: 0.5;
  cursor: progress;
}

.ticket-detail__topline,
.ticket-detail__status-band,
.ticket-detail__section-title,
.ticket-detail__message-head,
.ticket-detail__reply-mode,
.ticket-detail__reply-foot,
.ticket-detail__progress-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.ticket-detail__topline {
  align-items: flex-start;
  padding: 2px 0 16px;
  border-bottom: 1px solid var(--ticket-line);
}

.ticket-ui__eyebrow {
  color: var(--ticket-accent);
  font: 500 12px/1.5 var(--font-mono, var(--font-primary));
  letter-spacing: 0.11em;
}

.ticket-ui__eyebrow > span {
  padding: 0 4px;
  color: var(--ticket-muted);
}

.ticket-detail__topline h1 {
  margin: 6px 0 0;
  font-size: clamp(22px, 2.4vw, 28px);
  font-weight: 600;
  line-height: 1.28;
  letter-spacing: -0.035em;
  overflow-wrap: anywhere;
}

.ticket-detail__access-role {
  flex: 0 0 auto;
  padding: 6px 10px;
  border: 1px solid var(--ticket-line);
  border-radius: 7px;
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-detail__denied {
  display: grid;
  justify-items: start;
  gap: 10px;
  max-width: 620px;
  margin: 32px auto;
  padding: 28px;
  border: 1px solid var(--ticket-line);
  border-radius: var(--ticket-radius);
  background: var(--ticket-surface);
}

.ticket-detail__denied h1 {
  margin: 0;
  font-size: 22px;
  line-height: 1.3;
}

.ticket-detail__denied p:not(.ticket-ui__eyebrow) {
  margin: 0;
  color: var(--ticket-muted);
  font-size: 14px;
  line-height: 1.65;
}

.ticket-detail__denied-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 4px;
}

.ticket-detail__action-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid var(--ticket-danger-border);
  border-radius: 8px;
  background: var(--ticket-danger-bg);
  color: var(--ticket-danger);
  font-size: 13px;
  line-height: 1.5;
}

.ticket-detail__action-error button {
  flex: 0 0 auto;
  min-height: 28px;
  padding: 0 8px;
  border: 1px solid currentColor;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: 500 12px var(--font-primary);
  cursor: pointer;
}

.ticket-detail__status-band {
  align-items: center;
  margin-top: 14px;
  padding: 14px 16px;
  border: 1px solid var(--ticket-line);
  border-radius: var(--ticket-radius);
  background: var(--ticket-soft);
}

.ticket-detail__status-copy {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.ticket-detail__status-label {
  font-size: 17px;
  font-weight: 600;
}

.ticket-detail__status-caption {
  color: var(--ticket-muted);
  font-size: 13px;
  line-height: 1.5;
}

.ticket-detail__status-art {
  min-width: 140px;
  text-align: right;
}

.ticket-detail__flap {
  display: inline-flex;
}

.ticket-detail__deadline {
  margin: 8px 2px 0;
  color: var(--ticket-muted);
  font-size: 13px;
  line-height: 1.5;
}

.ticket-detail__deadline.is-expired {
  color: var(--ticket-warning);
}

.ticket-detail__meta-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin: 12px 0 18px;
  border: 1px solid var(--ticket-line);
  border-radius: var(--ticket-radius);
  background: var(--ticket-surface);
}

.ticket-detail__meta-grid > div {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 11px 13px;
}

.ticket-detail__meta-grid > div + div {
  border-left: 1px solid var(--ticket-line);
}

.ticket-detail__meta-grid span {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-detail__meta-grid strong {
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ticket-detail__body-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(250px, 0.7fr);
  gap: var(--ticket-gap);
  align-items: start;
}

.ticket-detail__conversation {
  min-width: 0;
}

.ticket-detail__section-title {
  margin-bottom: 12px;
}

.ticket-detail__section-title h2 {
  margin: 3px 0 0;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.ticket-detail__message-count {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-detail__message-count strong {
  margin-right: 3px;
  color: var(--ticket-accent);
  font: 600 16px var(--font-mono, var(--font-primary));
}

.ticket-detail__original,
.ticket-detail__message {
  padding: 14px;
  border: 1px solid var(--ticket-line);
  border-radius: 10px;
  background: var(--ticket-surface);
}

.ticket-detail__original {
  background: color-mix(in srgb, var(--ticket-surface) 94%, var(--ticket-accent));
}

.ticket-detail__message-head {
  justify-content: flex-start;
}

.ticket-detail__avatar {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  border: 1px solid var(--ticket-line);
  border-radius: 50%;
  background: var(--ticket-soft);
  color: var(--ticket-accent);
  font-size: 12px;
  font-weight: 600;
}

.ticket-detail__avatar.is-staff {
  background: color-mix(in srgb, var(--ticket-accent) 15%, var(--ticket-surface));
}

.ticket-detail__avatar.is-system {
  border-radius: 7px;
  background: var(--ticket-surface);
}

.ticket-detail__message-head > span:nth-child(2) {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.ticket-detail__message-head strong {
  font-size: 14px;
  font-weight: 600;
}

.ticket-detail__message-head small {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-detail__message-head small i {
  padding: 0 2px;
  font-style: normal;
  opacity: 0.6;
}

.ticket-detail__message-kind {
  margin-left: auto;
  padding: 4px 7px;
  border: 1px solid var(--ticket-line);
  border-radius: 5px;
  color: var(--ticket-muted);
  font-size: 12px;
  white-space: nowrap;
}

.ticket-detail__message-kind.kind-label-internal {
  border-color: var(--ticket-warning-border);
  background: var(--ticket-warning-bg);
  color: var(--ticket-warning);
}

.ticket-detail__message-kind.kind-label-system {
  border-style: dashed;
}

.ticket-detail__original > p,
.ticket-detail__message > p {
  margin: 11px 0 0;
  color: var(--ticket-ink);
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.ticket-detail__timeline {
  display: grid;
  gap: 0;
  margin: 10px 0 0 14px;
  padding: 0 0 0 18px;
  border-left: 1px solid var(--ticket-line);
  list-style: none;
}

.ticket-detail__event {
  position: relative;
  padding: 10px 0 0;
  list-style: none;
}

.ticket-detail__event-marker {
  position: absolute;
  top: 24px;
  left: -24px;
  width: 10px;
  height: 10px;
  border: 2px solid var(--ticket-surface);
  border-radius: 50%;
  background: var(--ticket-accent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--ticket-accent) 45%, transparent);
}

.ticket-detail__event.kind-internal .ticket-detail__event-marker {
  background: var(--ticket-warning-mark);
  box-shadow: 0 0 0 1px var(--ticket-warning-border);
}

.ticket-detail__event.kind-system .ticket-detail__event-marker {
  background: var(--ticket-muted);
  box-shadow: none;
}

.ticket-detail__event.kind-internal .ticket-detail__message {
  background: color-mix(in srgb, var(--ticket-warning-bg) 45%, var(--ticket-surface));
}

.ticket-detail__no-messages {
  margin: 12px 0 0;
  padding: 14px;
  border: 1px dashed var(--ticket-line);
  border-radius: 9px;
  color: var(--ticket-muted);
  font-size: 13px;
  text-align: center;
}

.ticket-detail__reply {
  display: grid;
  gap: 10px;
  margin-top: 14px;
  padding: 14px;
  border: 1px solid var(--ticket-line);
  border-radius: 10px;
  background: var(--ticket-surface);
}

.ticket-detail__reply-mode {
  min-height: 30px;
}

.ticket-detail__only-public {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-detail__visibility-switch {
  display: inline-flex;
  gap: 3px;
  padding: 3px;
  border: 1px solid var(--ticket-line);
  border-radius: 7px;
  background: color-mix(in srgb, var(--ticket-surface) 85%, var(--ticket-accent));
}

.ticket-detail__visibility-switch button {
  min-height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--ticket-muted);
  font: 500 12px var(--font-primary);
  cursor: pointer;
}

.ticket-detail__visibility-switch button.is-active {
  background: var(--ticket-surface);
  color: var(--ticket-ink);
  box-shadow: 0 1px 3px rgba(20, 16, 32, 0.12);
}

.ticket-ui__field {
  display: grid;
  gap: 6px;
  color: var(--ticket-ink);
  font-size: 13px;
}

.ticket-ui__field textarea {
  width: 100%;
  min-height: 84px;
  padding: 10px 12px;
  border: 1px solid var(--ticket-line);
  border-radius: 8px;
  outline: 0;
  background: color-mix(in srgb, var(--ticket-surface) 94%, var(--ticket-accent));
  color: var(--ticket-ink);
  font: 400 14px/1.6 var(--font-primary);
  resize: vertical;
}

.ticket-ui__field textarea:focus {
  border-color: var(--ticket-accent);
  box-shadow: 0 0 0 3px var(--ticket-accent-soft);
}

.ticket-ui__field textarea::placeholder {
  color: var(--ticket-muted);
}

.ticket-detail__reply-foot {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-detail__readonly {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  padding: 13px;
  border: 1px solid var(--ticket-line);
  border-radius: 9px;
  background: var(--ticket-soft);
  color: var(--ticket-muted);
  font-size: 13px;
  line-height: 1.5;
}

.ticket-detail__readonly span {
  color: var(--ticket-accent);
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
  font: 500 13px var(--font-primary);
  text-decoration: none;
  cursor: pointer;
  transition: border-color 150ms ease, color 150ms ease, background-color 150ms ease;
}

.ticket-ui__button:hover:not(:disabled) {
  border-color: var(--ticket-accent);
  color: var(--ticket-accent);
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

.ticket-ui__button:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.ticket-detail__aside {
  position: sticky;
  top: calc(64px + 24px);
  z-index: 1;
  display: grid;
  align-self: start;
  gap: 12px;
  margin-top: var(--aside-offset, 0);
}

.ticket-detail__progress-glow {
  overflow: hidden;
}

.ticket-detail__progress-card {
  display: grid;
  gap: 13px;
  padding: 14px;
  border: 1px solid var(--ticket-line);
  border-radius: 10px;
  background: var(--ticket-surface);
}

.ticket-detail__step-count {
  color: var(--ticket-muted);
  font: 12px var(--font-mono, var(--font-primary));
}

.ticket-detail__steps {
  display: grid;
  gap: 9px;
  padding-left: 2px;
}

.ticket-detail__steps > div {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ticket-muted);
  font-size: 13px;
}

.ticket-detail__steps i {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border: 1px solid var(--ticket-line);
  border-radius: 50%;
  color: transparent;
  font-size: 10px;
  font-style: normal;
}

.ticket-detail__steps > div.is-done {
  color: var(--ticket-ink);
}

.ticket-detail__steps > div.is-done i {
  border-color: var(--ticket-accent);
  background: var(--ticket-accent);
  color: var(--ticket-on-accent);
}

.ticket-detail__steps > div.is-current:not(.is-done) i {
  border-color: var(--ticket-accent);
  box-shadow: 0 0 0 3px var(--ticket-accent-soft);
}

.ticket-detail__pixel-state {
  width: 100%;
}

.ticket-detail__pixel-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 100%;
  padding: 0 10px;
  border: 1px solid var(--ticket-line);
  border-radius: 6px;
  background: color-mix(in srgb, var(--ticket-accent) 8%, var(--ticket-surface));
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-detail__pixel-content strong {
  color: var(--ticket-ink);
  font-size: 12px;
  font-weight: 600;
}

.ticket-detail__pixel-hint {
  margin-top: -7px;
  color: var(--ticket-muted);
  font-size: 12px;
  text-align: right;
}

.ticket-detail__private-count,
.ticket-detail__actions {
  display: grid;
  gap: 9px;
  padding: 14px;
  border: 1px solid var(--ticket-line);
  border-radius: var(--ticket-radius);
  background: var(--ticket-surface);
}

.ticket-detail__private-count > span {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-detail__private-count > strong {
  color: var(--ticket-accent);
  font-size: 28px;
  font-weight: 600;
  letter-spacing: -0.05em;
}

.ticket-detail__private-count small {
  color: var(--ticket-muted);
  font-size: 12px;
  line-height: 1.45;
}

.ticket-detail__actions {
  align-content: start;
}

.ticket-detail__control {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 38px;
  padding: 0 10px;
  border: 1px solid var(--ticket-line);
  border-radius: 7px;
  background: transparent;
  color: var(--ticket-ink);
  font: 500 13px var(--font-primary);
  text-align: left;
  cursor: pointer;
  transition: border-color 150ms ease, background-color 150ms ease;
}

.ticket-detail__control:hover:not(:disabled) {
  border-color: var(--ticket-accent);
  background: var(--ticket-soft);
}

.ticket-detail__control > span {
  color: var(--ticket-accent);
  font-size: 14px;
}

.ticket-detail__control:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ticket-detail__control--subtle {
  color: var(--ticket-muted);
}

.ticket-detail__control--error:hover:not(:disabled) {
  border-color: var(--ticket-danger-border);
  background: var(--ticket-danger-bg);
}

.ticket-detail__control--error > span {
  color: var(--ticket-danger);
}

.ticket-detail__confirm-copy {
  margin: 0;
  color: var(--ticket-muted);
  font-size: 13px;
  line-height: 1.55;
}

.ticket-detail__star-confirm {
  width: 100%;
}

.ticket-detail__star-confirm :deep(.star-content) {
  display: grid;
  place-items: center;
  padding: 5px;
}

.ticket-detail__star-confirm :deep(.hb-root) {
  min-width: 100%;
}

.ticket-detail__reopen {
  display: grid;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--ticket-line);
}

.ticket-detail__reopen small {
  color: var(--ticket-muted);
  font-size: 12px;
  line-height: 1.5;
}

.ticket-detail__reopen-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.ticket-detail__reopen-actions .ticket-detail__control {
  flex: 0 0 auto;
  min-width: 72px;
  justify-content: center;
}

.ticket-detail__claim-note {
  margin: 0;
  color: var(--ticket-warning);
  font-size: 12px;
  line-height: 1.55;
}

.ticket-detail__status-actions {
  display: grid;
  gap: 7px;
  padding-top: 4px;
}

.ticket-detail__status-actions > span {
  color: var(--ticket-muted);
  font-size: 12px;
}

.ticket-detail__status-actions > div {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ticket-detail__status-button {
  min-height: 34px;
  padding: 0 9px;
  border: 1px solid var(--ticket-line);
  border-radius: 7px;
  background: var(--ticket-soft);
  color: var(--ticket-ink);
  font: 500 12px var(--font-primary);
  cursor: pointer;
}

.ticket-detail__status-button:hover:not(:disabled) {
  border-color: var(--ticket-accent);
  color: var(--ticket-accent);
}

.ticket-detail__status-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ticket-detail__assignment {
  margin-top: 16px;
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
  .ticket-detail__body-grid {
    grid-template-columns: 1fr;
  }

  .ticket-detail__aside {
    position: static;
    top: auto;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
    margin-top: 0;
  }

  .ticket-detail__progress-glow {
    grid-row: span 2;
  }
}

@media (max-width: 680px) {
  .ticket-detail__topline {
    flex-direction: column;
  }

  .ticket-detail__status-band {
    align-items: flex-start;
    flex-direction: column;
  }

  .ticket-detail__status-art {
    align-self: flex-end;
    max-width: 100%;
  }

  .ticket-detail__meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ticket-detail__meta-grid > div:nth-child(3) {
    border-left: 0;
    border-top: 1px solid var(--ticket-line);
  }

  .ticket-detail__meta-grid > div:nth-child(4) {
    border-top: 1px solid var(--ticket-line);
  }

  .ticket-detail__aside {
    grid-template-columns: 1fr;
  }

  .ticket-detail__progress-glow {
    grid-row: auto;
  }

  .ticket-detail__reply-foot {
    align-items: flex-start;
    flex-direction: column;
  }

  .ticket-detail__reply-foot .ticket-ui__button {
    width: 100%;
  }

  .ticket-detail__message-head {
    flex-wrap: wrap;
  }

  .ticket-detail__message-kind {
    margin-left: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ticket-detail *,
  .ticket-detail *::before,
  .ticket-detail *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
