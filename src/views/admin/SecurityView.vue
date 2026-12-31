<script setup lang="ts">
/**
 * 安全事件（`/admin/security`）：认证预警与临时止损控制台。
 *
 * 全部数据来自真实 API：GET /security/incidents（列表 / 状态筛选 / 真实 total）、
 * GET /security/incidents/:id（主体与通知投递）、GET /security/controls（隔离与冻结记录）。
 * 写操作对 admin / owner 可用，并且每次都要输入当前密码由服务端重新验证；密码只存在于本次表单内存，
 * 不写 Pinia、URL、存储或日志。所有错误按 error.code 映射文案，不比较后端 message。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AnimatedContent from '@/components/bits/AnimatedContent.vue'
import { useSecurityRealtime } from '@/composables/useSecurityRealtime'
import { useSecurityActions } from '@/composables/useSecurityActions'
import { isAppError } from '@/lib/api'
import {
  getSecurityControls,
  getSecurityIncident,
  getSecurityIncidents,
  type SecurityControlView,
  type SecurityIncidentDetail,
  type SecurityIncidentListItem,
  type SecurityIncidentStatus,
} from '@/lib/security'
import { useAuthorizationStore } from '@/stores/authorization'
import { useToastStore } from '@/stores/toast'
import {
  SECURITY_DURATIONS,
  SECURITY_ERROR_CODE_KEYS,
  SECURITY_INCIDENT_ID_RE,
  SECURITY_STATUSES,
  formatSecurityTime,
  isSecurityAutoActive,
  isSecurityControlActive,
  type SecurityFilterValue,
} from '@/lib/security-view'

const STATUSES = SECURITY_STATUSES
const INCIDENT_ID_RE = SECURITY_INCIDENT_ID_RE
const DURATIONS = SECURITY_DURATIONS

const { t, locale, te } = useI18n()
const route = useRoute()
const router = useRouter()
const authz = useAuthorizationStore()
const toast = useToastStore()

const isOwner = computed(() => authz.hasRole('owner'))
const canManage = computed(() => authz.hasAnyRole(['admin', 'owner']))

const incidents = ref<SecurityIncidentListItem[]>([])
const total = ref(0)
const statusFilter = ref<SecurityFilterValue>('all')
const listLoading = ref(true)
/** 筛选/同步等"已有内容时的重新取数"：保留当前列表并轻微变淡，不再切回骨架屏造成下方区块跳动。 */
const listRefreshing = ref(false)
const listError = ref('')
const counts = ref<Record<SecurityIncidentStatus, number | null>>({
  open: null,
  false_positive: null,
  resolved: null,
  closed: null,
})

const controls = ref<SecurityControlView[]>([])
const controlsLoading = ref(true)
const controlsRefreshing = ref(false)
const controlsError = ref('')

const selected = ref<SecurityIncidentDetail | null>(null)
const selectedId = ref('')
const detailLoading = ref(false)
const detailError = ref('')
const refreshing = ref(false)
const mobileDetail = ref(false)
const detailRef = ref<HTMLElement | null>(null)

const clockNow = ref(Date.now())

let listSeq = 0
let detailSeq = 0
let countsSeq = 0
let controlsSeq = 0
let refreshSeq = 0
let expiryTickTimer: ReturnType<typeof setInterval> | null = null
let lastExpiryTickAt = clockNow.value

const incidentQuery = computed(() => {
  const raw = route.query.incident
  return typeof raw === 'string' && INCIDENT_ID_RE.test(raw) ? raw : ''
})

const allTotal = computed<number | null>(() => {
  const values = STATUSES.map((status) => counts.value[status])
  if (values.some((value) => value === null)) return null
  return values.reduce<number>((sum, value) => sum + (value ?? 0), 0)
})

const filterTabs = computed(() => [
  {
    value: 'all' as SecurityFilterValue,
    label: t('admin.security.filters.all'),
    count: allTotal.value,
  },
  ...STATUSES.map((status) => ({
    value: status as SecurityFilterValue,
    label: t(`admin.security.filters.${status}`),
    count: counts.value[status],
  })),
])

const metricCards = computed(() =>
  STATUSES.map((status) => ({
    key: status,
    label: t(`admin.security.filters.${status}`),
    value: counts.value[status],
    tone: status === 'open' ? 'warn' : status === 'resolved' ? 'positive' : 'neutral',
  })),
)

const durationOptions = computed(() =>
  DURATIONS.map((item) => ({ minutes: item.minutes, label: t(item.key) })),
)

const autoSummary = computed(() => {
  const incident = selected.value
  if (!incident) return ''
  return incident.autoAction === 'source_isolated' && isAutoActive(incident)
    ? t('admin.security.autoActionDetail', {
        time: formatTime(incident.autoExpiresAt),
        count: incident.revokedSessions,
      })
    : t('admin.security.alertOnly')
})

function isAutoActive(
  item: Pick<SecurityIncidentListItem, 'autoAction' | 'autoExpiresAt'> | null,
): boolean {
  return isSecurityAutoActive(item, clockNow.value)
}

function isControlActive(
  control: Pick<SecurityControlView, 'active' | 'expiresAt' | 'revokedAt'> | null,
): boolean {
  return isSecurityControlActive(control, clockNow.value)
}

const realtimeStatusLabel = computed(() => {
  const status = realtime.status.value
  const key =
    status === 'connected'
      ? 'connected'
      : status === 'connecting' || status === 'idle'
        ? 'connecting'
        : status === 'reconnecting'
          ? 'reconnecting'
          : status === 'disabled'
            ? 'disabled'
            : 'fallback'
  return t(`admin.security.realtime.${key}`)
})

function formatTime(ms: number | null | undefined): string {
  return formatSecurityTime(ms, locale.value, t('admin.security.none'))
}

function labelOr(prefix: string, value: string): string {
  const key = `${prefix}.${value}`
  return te(key) ? t(key) : value
}

const statusLabel = (value: string) => labelOr('admin.security.statuses', value)
const ruleLabel = (value: string) => labelOr('admin.security.rules', value)
const typeLabel = (value: string) => labelOr('admin.security.subjectTypes', value)
const stateLabel = (value: string) => labelOr('admin.security.deliveryStates', value)
const severityLabel = (value: string) => labelOr('admin.security.severities', value.toLowerCase())

function errorMessage(error: unknown): string {
  if (!isAppError(error)) return t('admin.security.errors.generic')
  const key = SECURITY_ERROR_CODE_KEYS[error.code] ?? 'generic'
  return t(`admin.security.errors.${key}`)
}

function replaceQuery(patch: Record<string, string | undefined>): void {
  const merged: Record<string, unknown> = { ...route.query, ...patch }
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(merged)) {
    if (typeof value === 'string' && value !== '') next[key] = value
    else if (Array.isArray(value) && typeof value[0] === 'string' && value[0] !== '')
      next[key] = value[0]
  }
  void router.replace({ path: route.path, query: next })
}

async function loadCounts(): Promise<void> {
  const seq = ++countsSeq
  try {
    const results = await Promise.all(
      STATUSES.map((status) => getSecurityIncidents({ status, limit: 1 })),
    )
    if (seq !== countsSeq) return
    counts.value = {
      open: results[0]?.total ?? 0,
      false_positive: results[1]?.total ?? 0,
      resolved: results[2]?.total ?? 0,
      closed: results[3]?.total ?? 0,
    }
  } catch {
    /* 统计失败不阻断队列与详情；保留已取得的真实数值，首次失败显示 —。 */
  }
}

async function loadIncidents(options: { soft?: boolean } = {}): Promise<void> {
  const seq = ++listSeq
  if (options.soft) {
    // 首次加载尚未结束时沿用骨架屏；否则原地保留旧内容直到新结果返回。
    if (!listLoading.value) listRefreshing.value = true
  } else {
    listLoading.value = true
    listRefreshing.value = false
  }
  try {
    const filter = statusFilter.value
    const data = await getSecurityIncidents({
      limit: 50,
      ...(filter === 'all' ? {} : { status: filter }),
    })
    if (seq !== listSeq) return
    incidents.value = Array.isArray(data.items) ? data.items : []
    total.value = typeof data.total === 'number' ? data.total : 0
    listError.value = ''
    listLoading.value = false
    listRefreshing.value = false
  } catch (error) {
    if (seq !== listSeq) return
    incidents.value = []
    total.value = 0
    listLoading.value = false
    listRefreshing.value = false
    listError.value = errorMessage(error)
  }
}

async function loadControls(options: { soft?: boolean } = {}): Promise<void> {
  const seq = ++controlsSeq
  if (options.soft) {
    if (!controlsLoading.value) controlsRefreshing.value = true
  } else {
    controlsLoading.value = true
    controlsRefreshing.value = false
  }
  try {
    const data = await getSecurityControls()
    if (seq !== controlsSeq) return
    controls.value = Array.isArray(data.items) ? data.items : []
    controlsError.value = ''
    controlsLoading.value = false
    controlsRefreshing.value = false
  } catch (error) {
    if (seq !== controlsSeq) return
    controls.value = []
    controlsLoading.value = false
    controlsRefreshing.value = false
    controlsError.value = errorMessage(error)
  }
}

function dropDetail(): void {
  detailSeq += 1
  selected.value = null
  selectedId.value = ''
  detailLoading.value = false
  detailError.value = ''
}

function clearDetail(): void {
  dropDetail()
  mobileDetail.value = false
}

async function loadDetail(id: string, options: { soft?: boolean } = {}): Promise<void> {
  if (!id) {
    clearDetail()
    return
  }
  const seq = ++detailSeq
  detailError.value = ''
  if (!options.soft) {
    if (selected.value?.id !== id) selected.value = null
    detailLoading.value = true
  }
  try {
    const data = await getSecurityIncident(id)
    if (seq !== detailSeq) return
    selected.value = data
    selectedId.value = id
    detailLoading.value = false
  } catch (error) {
    if (seq !== detailSeq) return
    detailLoading.value = false
    if (options.soft) {
      toast.error(t('admin.security.loadFailed'), errorMessage(error))
    } else {
      selected.value = null
      detailError.value = errorMessage(error)
    }
  }
}

async function refreshAll(): Promise<void> {
  const seq = ++refreshSeq
  realtime.markRefreshed()
  refreshing.value = true
  try {
    await Promise.all([loadCounts(), loadIncidents({ soft: true }), loadControls({ soft: true })])
    if (seq !== refreshSeq) return
    if (selectedId.value) await loadDetail(selectedId.value, { soft: true })
  } finally {
    if (seq === refreshSeq) refreshing.value = false
  }
}

const realtime = useSecurityRealtime({
  onRefresh: () => refreshAll(),
  isPaused: () => busy.value || pending.value !== null,
})

const realtimeTone = computed(() => (realtime.status.value === 'connected' ? 'accent' : 'warn'))

const {
  dialogEl,
  pending,
  busy,
  form,
  closeDialog,
  onDialogClosed,
  submitAction,
  openSource,
  openFreeze,
  openUnfreeze,
  openRevokeSessions,
  openTriage,
} = useSecurityActions({
  t,
  selected,
  typeLabel,
  ruleLabel,
  errorMessage,
  refreshAll,
  notifySuccess: () => toast.success(t('admin.security.actionDone')),
  onDialogClosed: () => realtime.flushDeferred(),
})

function recordExpiryCandidates(now: number, previous: number): boolean {
  let expired = false
  const crossed = (expiresAt: number | null | undefined, active: boolean) =>
    Boolean(active && expiresAt && expiresAt > previous && expiresAt <= now)
  for (const item of incidents.value) {
    if (crossed(item.autoExpiresAt, isAutoActiveAt(item, previous))) expired = true
  }
  for (const control of controls.value) {
    if (crossed(control.expiresAt, isControlActiveAt(control, previous))) expired = true
  }
  if (selected.value) {
    const item = selected.value
    if (crossed(item.autoExpiresAt, isAutoActiveAt(item, previous))) expired = true
    for (const subject of item.subjects) {
      if (
        subject.control &&
        crossed(subject.control.expiresAt, isControlActiveAt(subject.control, previous))
      ) {
        expired = true
      }
    }
  }
  return expired
}

function isAutoActiveAt(
  item: Pick<SecurityIncidentListItem, 'autoAction' | 'autoExpiresAt'>,
  at: number,
): boolean {
  return (
    item.autoAction === 'source_isolated' && Boolean(item.autoExpiresAt && item.autoExpiresAt > at)
  )
}

function isControlActiveAt(
  control: Pick<SecurityControlView, 'active' | 'expiresAt' | 'revokedAt'>,
  at: number,
): boolean {
  return control.active && control.revokedAt === null && control.expiresAt > at
}

function tickExpiries(): void {
  const now = Date.now()
  const previous = lastExpiryTickAt
  lastExpiryTickAt = now
  clockNow.value = now
  if (recordExpiryCandidates(now, previous)) realtime.refreshForExpiry()
}

function retryDetail(): void {
  if (selectedId.value) void loadDetail(selectedId.value)
}

function openIncident(id: string): void {
  if (!INCIDENT_ID_RE.test(id)) return
  mobileDetail.value = true
  if (selectedId.value === id) {
    if (!selected.value || detailError.value) void loadDetail(id)
  } else if (incidentQuery.value !== id) {
    replaceQuery({ incident: id })
  }
  void nextTick(() => scrollDetailIntoView())
}

function scrollDetailIntoView(): void {
  const el = detailRef.value
  if (!el) return
  const mobile = window.matchMedia?.('(max-width: 900px)').matches ?? false
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  if (mobile || el.getBoundingClientRect().top < 70) {
    el.scrollIntoView?.({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }
}

function backToList(): void {
  mobileDetail.value = false
}

function closeDetail(): void {
  dropDetail()
  mobileDetail.value = false
  if (incidentQuery.value) replaceQuery({ incident: undefined })
}

function setFilter(next: SecurityFilterValue): void {
  if (statusFilter.value === next) return
  statusFilter.value = next
  mobileDetail.value = false
  dropDetail()
  if (incidentQuery.value) replaceQuery({ incident: undefined })
  void loadIncidents({ soft: true })
}

watch(
  incidentQuery,
  (id) => {
    if (id) {
      selectedId.value = id
      void loadDetail(id)
    } else {
      clearDetail()
    }
  },
  { immediate: true },
)

onMounted(() => {
  mobileDetail.value = Boolean(incidentQuery.value)
  expiryTickTimer = setInterval(tickExpiries, 5000)
})

onBeforeUnmount(() => {
  if (expiryTickTimer !== null) {
    clearInterval(expiryTickTimer)
    expiryTickTimer = null
  }
  listSeq += 1
  detailSeq += 1
  countsSeq += 1
  controlsSeq += 1
  refreshSeq += 1
  form.password = ''
})
</script>

<template>
  <div class="admin-ui security-page">
    <header class="admin-page-head">
      <div class="security-head__copy">
        <p class="admin-eyebrow">{{ t('admin.security.eyebrow') }}</p>
        <h1 class="admin-page-title">{{ t('admin.security.title') }}</h1>
        <p class="admin-page-lead">{{ t('admin.security.subtitle') }}</p>
      </div>
      <div class="admin-page-actions">
        <span
          class="admin-badge"
          :class="`admin-badge--${realtimeTone}`"
          :data-status="realtime.status.value"
          data-test="security-realtime"
        >
          {{ realtimeStatusLabel }}
        </span>
        <span
          class="admin-badge"
          :class="canManage ? 'admin-badge--accent' : 'admin-badge--warn'"
          data-test="security-role"
        >
          {{
            isOwner
              ? t('admin.security.ownerBadge')
              : canManage
                ? t('admin.security.adminBadge')
                : t('admin.security.readonlyBadge')
          }}
        </span>
        <button
          type="button"
          class="admin-btn admin-btn--ghost"
          :disabled="refreshing"
          :title="t('admin.security.autoRefreshHint')"
          data-test="security-refresh"
          @click="refreshAll"
        >
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            aria-hidden="true"
            :class="{ 'is-spinning': refreshing }"
          >
            <path
              d="M19.2 12a7.2 7.2 0 1 1-2.2-5.2M19.2 4.6v4h-4"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          {{ refreshing ? t('admin.security.refreshing') : t('admin.security.refresh') }}
        </button>
      </div>
    </header>

    <p v-if="!canManage" class="admin-notice admin-notice--warn security-readonly" role="note">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
        <rect
          x="5.2"
          y="10.4"
          width="13.6"
          height="9.2"
          rx="2.2"
          stroke="currentColor"
          stroke-width="1.6"
        />
        <path
          d="M8.2 10.4V8.2a3.8 3.8 0 0 1 7.6 0v2.2"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
        />
      </svg>
      <span>{{ t('admin.security.readonly') }}</span>
    </p>

    <section class="security-metrics" :aria-label="t('admin.security.metricsAria')">
      <article
        v-for="card in metricCards"
        :key="card.key"
        class="security-metric admin-panel"
        :data-tone="card.tone"
        :data-metric="card.key"
      >
        <span class="security-metric__label"><i aria-hidden="true"></i>{{ card.label }}</span>
        <strong class="admin-mono">{{ card.value ?? '—' }}</strong>
      </article>
    </section>

    <p v-if="listError" class="admin-notice admin-notice--danger security-banner" role="alert">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
        <path
          d="M12 4.2 21 19.5H3L12 4.2Z"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linejoin="round"
        />
        <path
          d="M12 9v5.2M12 16.9v.4"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
        />
      </svg>
      <span>{{ listError }}</span>
      <button type="button" class="admin-btn admin-btn--small admin-btn--ghost" @click="refreshAll">
        {{ t('admin.security.retry') }}
      </button>
    </p>

    <div class="security-layout">
      <section
        class="security-queue admin-panel"
        :class="{ 'is-mobile-hidden': mobileDetail, 'is-refreshing': listRefreshing }"
        :aria-label="t('admin.security.listAria')"
        :aria-busy="listLoading || listRefreshing"
      >
        <header class="security-panel-head">
          <div>
            <p class="admin-eyebrow">{{ t('admin.security.queueEyebrow') }}</p>
            <h2 class="admin-section-title">{{ t('admin.security.incidents') }}</h2>
          </div>
          <span class="security-count admin-mono" data-test="security-total">{{ total }}</span>
        </header>

        <div class="security-tabs" role="group" :aria-label="t('admin.security.filtersAria')">
          <button
            v-for="tab in filterTabs"
            :key="tab.value"
            type="button"
            class="security-tab"
            :class="{ 'is-active': statusFilter === tab.value }"
            :aria-pressed="statusFilter === tab.value"
            :data-filter="tab.value"
            @click="setFilter(tab.value)"
          >
            <span>{{ tab.label }}</span>
            <small v-if="tab.count !== null" class="admin-mono">{{ tab.count }}</small>
          </button>
        </div>

        <div v-if="listLoading" class="security-list-loading" role="status" aria-live="polite">
          <span class="admin-sr-only">{{ t('admin.security.loadingIncidents') }}</span>
          <div v-for="n in 4" :key="n" class="admin-skeleton security-list-skeleton"></div>
        </div>

        <div
          v-else-if="!listError && incidents.length === 0"
          class="security-empty"
          data-test="security-empty"
        >
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" aria-hidden="true">
            <path
              d="M12 3.5 4.8 6.3v4.9c0 4 3 7.4 7.2 9.1 4.2-1.7 7.2-5.1 7.2-9.1V6.3L12 3.5Z"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linejoin="round"
            />
            <path
              d="m8.8 12.2 2.2 2.2 4.2-4.4"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          <p class="security-empty__title">
            {{
              statusFilter === 'all' ? t('admin.security.empty') : t('admin.security.emptyFiltered')
            }}
          </p>
          <button
            v-if="statusFilter !== 'all'"
            type="button"
            class="admin-btn admin-btn--small"
            @click="setFilter('all')"
          >
            {{ t('admin.security.showAll') }}
          </button>
        </div>

        <ul v-else class="security-incidents">
          <li v-for="item in incidents" :key="item.id">
            <button
              type="button"
              class="security-incident"
              :class="{ 'is-active': selectedId === item.id }"
              :aria-pressed="selectedId === item.id"
              :aria-label="
                t('admin.security.selectAria', {
                  id: item.id,
                  rule: ruleLabel(item.rule),
                  status: statusLabel(item.status),
                })
              "
              :data-incident-id="item.id"
              @click="openIncident(item.id)"
            >
              <span class="security-incident__top">
                <span class="security-status" :data-status="item.status">
                  <i aria-hidden="true"></i>{{ statusLabel(item.status) }}
                </span>
                <span v-if="isAutoActive(item)" class="security-incident__auto">
                  {{ t('admin.security.autoActiveBadge') }}
                </span>
              </span>
              <strong class="security-incident__rule">{{ ruleLabel(item.rule) }}</strong>
              <span class="security-incident__id admin-mono">{{ item.id }}</span>
              <span class="security-incident__meta">
                <span>{{ t('admin.security.triggerTimes', { n: item.triggerCount }) }}</span>
                <span aria-hidden="true">·</span>
                <span>{{ formatTime(item.lastSeenAt) }}</span>
              </span>
              <span v-if="isAutoActive(item)" class="security-incident__contained">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" aria-hidden="true">
                  <path
                    d="M12 3.5 4.8 6.3v4.9c0 4 3 7.4 7.2 9.1 4.2-1.7 7.2-5.1 7.2-9.1V6.3L12 3.5Z"
                    stroke="currentColor"
                    stroke-width="1.7"
                    stroke-linejoin="round"
                  />
                </svg>
                {{ t('admin.security.autoActiveUntil', { time: formatTime(item.autoExpiresAt) }) }}
              </span>
            </button>
          </li>
        </ul>
      </section>

      <section
        id="security-detail"
        ref="detailRef"
        class="security-detail admin-panel"
        :class="{ 'is-mobile-open': mobileDetail }"
        :aria-label="t('admin.security.detailAria')"
        :aria-busy="detailLoading || refreshing"
      >
        <button
          v-if="mobileDetail"
          type="button"
          class="security-back"
          data-test="security-back"
          @click="backToList"
        >
          <span aria-hidden="true">←</span>
          {{ t('admin.security.backToList') }}
        </button>

        <div
          v-if="detailLoading && !selected"
          class="security-detail__loading"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <span class="admin-sr-only">{{ t('admin.security.detailLoading') }}</span>
          <div class="security-detail__skeleton-meta">
            <div class="admin-skeleton" style="width: 104px; height: 24px"></div>
            <div class="admin-skeleton" style="width: 132px; height: 24px"></div>
          </div>
          <div class="admin-skeleton" style="width: 52%; height: 26px"></div>
          <div class="admin-skeleton" style="width: 100%; height: 118px; margin-top: 8px"></div>
          <div class="admin-skeleton" style="width: 100%; height: 156px; margin-top: 8px"></div>
          <div class="admin-skeleton" style="width: 100%; height: 92px; margin-top: 8px"></div>
        </div>

        <div
          v-else-if="detailError"
          class="security-detail__error"
          role="alert"
          data-test="security-detail-error"
        >
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
            <path
              d="M12 4.2 21 19.5H3L12 4.2Z"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linejoin="round"
            />
            <path
              d="M12 9v5.2M12 16.9v.4"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
            />
          </svg>
          <p>{{ detailError }}</p>
          <button type="button" class="admin-btn admin-btn--small" @click="retryDetail">
            {{ t('admin.security.retry') }}
          </button>
        </div>

        <AnimatedContent
          v-else-if="selected"
          :key="selected.id"
          class-name="security-detail__motion"
          trigger="mount"
          :distance="10"
          :duration="0.34"
          :scale="0.994"
          :blur="2"
          :once="true"
        >
          <article class="security-case" data-test="security-detail" :data-status="selected.status">
            <header class="security-case__head">
              <div class="security-case__identity">
                <div class="security-case__tags">
                  <span class="security-status" :data-status="selected.status">
                    <i aria-hidden="true"></i>{{ statusLabel(selected.status) }}
                  </span>
                  <span class="admin-badge admin-badge--plain security-severity">
                    {{ t('admin.security.severityLabel') }} · {{ severityLabel(selected.severity) }}
                  </span>
                  <span v-if="isAutoActive(selected)" class="admin-badge admin-badge--warn">
                    {{ t('admin.security.autoActiveBadge') }}
                  </span>
                </div>
                <h2 class="security-case__title">{{ ruleLabel(selected.rule) }}</h2>
                <p class="security-case__id">
                  <span>{{ t('admin.security.eventId') }}</span>
                  <code class="admin-mono">{{ selected.id }}</code>
                </p>
              </div>
              <button
                type="button"
                class="admin-btn admin-btn--ghost admin-btn--small security-case__close"
                data-test="security-close-detail"
                @click="closeDetail"
              >
                {{ t('admin.security.closeDetail') }}
              </button>
            </header>

            <dl class="security-facts">
              <div>
                <dt>{{ t('admin.security.triggerCountLabel') }}</dt>
                <dd class="admin-mono">{{ selected.triggerCount }}</dd>
              </div>
              <div>
                <dt>{{ t('admin.security.firstSeen') }}</dt>
                <dd class="admin-mono">{{ formatTime(selected.firstSeenAt) }}</dd>
              </div>
              <div>
                <dt>{{ t('admin.security.lastSeen') }}</dt>
                <dd class="admin-mono">{{ formatTime(selected.lastSeenAt) }}</dd>
              </div>
              <div>
                <dt>{{ t('admin.security.revokedSessionsLabel') }}</dt>
                <dd class="admin-mono">{{ selected.revokedSessions }}</dd>
              </div>
              <div>
                <dt>{{ t('admin.security.notified') }}</dt>
                <dd>
                  {{
                    selected.notifiedAt
                      ? formatTime(selected.notifiedAt)
                      : t('admin.security.notQueued')
                  }}
                </dd>
              </div>
              <div>
                <dt>{{ t('admin.security.autoAction') }}</dt>
                <dd>{{ autoSummary }}</dd>
              </div>
            </dl>

            <section class="security-block" aria-labelledby="security-triage-title">
              <div class="security-block__head">
                <h3 id="security-triage-title" class="admin-subtitle">
                  {{ t('admin.security.triageInfo') }}
                </h3>
              </div>
              <div
                v-if="selected.triagedAt || selected.triagedBy || selected.triageNote"
                class="security-triage"
                data-test="security-triage-info"
              >
                <dl class="security-triage__meta">
                  <div v-if="selected.triagedAt">
                    <dt>{{ t('admin.security.triagedAt') }}</dt>
                    <dd class="admin-mono">{{ formatTime(selected.triagedAt) }}</dd>
                  </div>
                  <div v-if="selected.triagedBy">
                    <dt>{{ t('admin.security.triagedBy') }}</dt>
                    <dd class="admin-mono">{{ selected.triagedBy }}</dd>
                  </div>
                </dl>
                <p class="security-triage__note">
                  <span>{{ t('admin.security.triageNote') }}</span>
                  {{ selected.triageNote || t('admin.security.noTriageNote') }}
                </p>
              </div>
              <p v-else class="security-muted">{{ t('admin.security.notTriaged') }}</p>

              <div v-if="canManage" class="security-actions" data-test="security-triage-actions">
                <template v-if="selected.status === 'open'">
                  <button
                    type="button"
                    class="admin-btn admin-btn--small"
                    @click="openTriage('resolved')"
                  >
                    {{ t('admin.security.triageActions.resolved') }}
                  </button>
                  <button
                    type="button"
                    class="admin-btn admin-btn--small admin-btn--ghost"
                    @click="openTriage('false_positive')"
                  >
                    {{ t('admin.security.triageActions.falsePositive') }}
                  </button>
                  <button
                    type="button"
                    class="admin-btn admin-btn--small admin-btn--ghost"
                    @click="openTriage('closed')"
                  >
                    {{ t('admin.security.triageActions.closed') }}
                  </button>
                </template>
                <template v-else>
                  <button
                    type="button"
                    class="admin-btn admin-btn--small"
                    @click="openTriage('open')"
                  >
                    {{ t('admin.security.triageActions.open') }}
                  </button>
                  <button
                    v-if="selected.status !== 'resolved'"
                    type="button"
                    class="admin-btn admin-btn--small admin-btn--ghost"
                    @click="openTriage('resolved')"
                  >
                    {{ t('admin.security.triageActions.resolved') }}
                  </button>
                  <button
                    v-if="selected.status !== 'false_positive'"
                    type="button"
                    class="admin-btn admin-btn--small admin-btn--ghost"
                    @click="openTriage('false_positive')"
                  >
                    {{ t('admin.security.triageActions.falsePositive') }}
                  </button>
                  <button
                    v-if="selected.status !== 'closed'"
                    type="button"
                    class="admin-btn admin-btn--small admin-btn--ghost"
                    @click="openTriage('closed')"
                  >
                    {{ t('admin.security.triageActions.closed') }}
                  </button>
                </template>
              </div>
            </section>

            <section class="security-block" aria-labelledby="security-subjects-title">
              <div class="security-block__head">
                <h3 id="security-subjects-title" class="admin-subtitle">
                  {{ t('admin.security.subjects') }}
                </h3>
              </div>
              <p v-if="selected.subjects.length === 0" class="security-muted">
                {{ t('admin.security.noSubjects') }}
              </p>
              <ul v-else class="security-subjects">
                <li
                  v-for="subject in selected.subjects"
                  :key="`${subject.type}:${subject.hash}`"
                  class="security-subject"
                  :data-subject-type="subject.type"
                >
                  <header class="security-subject__head">
                    <div class="security-subject__id">
                      <span class="admin-badge admin-badge--plain">{{
                        typeLabel(subject.type)
                      }}</span>
                      <strong class="admin-mono">{{ subject.label }}</strong>
                    </div>
                    <span class="security-subject__occ admin-mono">
                      {{ t('admin.security.occurrences', { n: subject.occurrences }) }}
                    </span>
                  </header>
                  <p class="security-subject__meta">
                    <span>{{
                      t('admin.security.subjectMeta', { time: formatTime(subject.lastSeenAt) })
                    }}</span>
                    <template v-if="subject.targetUserId">
                      <span aria-hidden="true">·</span>
                      <span>
                        {{ t('admin.security.targetUserId') }}
                        <code class="admin-mono">{{ subject.targetUserId }}</code>
                      </span>
                    </template>
                  </p>
                  <p class="security-subject__control">
                    <span
                      class="security-dot"
                      :data-active="isControlActive(subject.control)"
                      aria-hidden="true"
                    ></span>
                    <span v-if="isControlActive(subject.control)">
                      {{
                        t('admin.security.controlActiveUntil', {
                          time: formatTime(subject.control?.expiresAt ?? null),
                        })
                      }}
                    </span>
                    <span v-else>{{ t('admin.security.controlInactive') }}</span>
                  </p>
                  <div v-if="canManage" class="security-actions">
                    <template v-if="subject.type === 'source'">
                      <template v-if="isControlActive(subject.control)">
                        <button
                          type="button"
                          class="admin-btn admin-btn--small"
                          @click="openSource('extend', subject)"
                        >
                          {{ t('admin.security.actionButtons.extend') }}
                        </button>
                        <button
                          type="button"
                          class="admin-btn admin-btn--small admin-btn--warn"
                          @click="openSource('unblock', subject)"
                        >
                          {{ t('admin.security.actionButtons.unblock') }}
                        </button>
                      </template>
                      <button
                        v-else
                        type="button"
                        class="admin-btn admin-btn--small"
                        @click="openSource('isolate', subject)"
                      >
                        {{ t('admin.security.actionButtons.isolate') }}
                      </button>
                    </template>
                    <template v-if="subject.type === 'account' && subject.targetUserId">
                      <button
                        v-if="isControlActive(subject.control)"
                        type="button"
                        class="admin-btn admin-btn--small"
                        @click="openUnfreeze(subject)"
                      >
                        {{ t('admin.security.actionButtons.unfreeze') }}
                      </button>
                      <button
                        v-else
                        type="button"
                        class="admin-btn admin-btn--small admin-btn--danger"
                        @click="openFreeze(subject)"
                      >
                        {{ t('admin.security.actionButtons.freeze') }}
                      </button>
                      <button
                        type="button"
                        class="admin-btn admin-btn--small admin-btn--danger"
                        @click="openRevokeSessions(subject)"
                      >
                        {{ t('admin.security.actionButtons.revokeSessions') }}
                      </button>
                    </template>
                  </div>
                </li>
              </ul>
            </section>

            <section class="security-block" aria-labelledby="security-deliveries-title">
              <div class="security-block__head">
                <h3 id="security-deliveries-title" class="admin-subtitle">
                  {{ t('admin.security.deliveries') }}
                </h3>
              </div>
              <p v-if="selected.deliveries.length === 0" class="security-muted">
                {{ t('admin.security.noDeliveries') }}
              </p>
              <ul v-else class="security-deliveries">
                <li v-for="mail in selected.deliveries" :key="mail.id" class="security-delivery">
                  <div class="security-delivery__top">
                    <span class="security-delivery__state" :data-state="mail.state">{{
                      stateLabel(mail.state)
                    }}</span>
                    <span class="admin-mono">{{ mail.recipientMasked }}</span>
                    <span class="security-delivery__attempts admin-mono">
                      {{ t('admin.security.attempts', { count: mail.attempts }) }}
                    </span>
                  </div>
                  <p class="security-delivery__meta">
                    <span class="admin-mono">{{
                      formatTime(mail.acceptedAt ?? mail.createdAt)
                    }}</span>
                    <template v-if="mail.messageId">
                      <span aria-hidden="true">·</span>
                      <span class="admin-mono">{{
                        t('admin.security.messageId', { id: mail.messageId })
                      }}</span>
                    </template>
                    <template v-if="mail.lastError">
                      <span aria-hidden="true">·</span>
                      <span class="security-delivery__error admin-mono">{{
                        t('admin.security.errorCode', { code: mail.lastError })
                      }}</span>
                    </template>
                    <template v-if="mail.state === 'retry'">
                      <span aria-hidden="true">·</span>
                      <span class="admin-mono">{{
                        t('admin.security.nextAttempt', { time: formatTime(mail.nextAttemptAt) })
                      }}</span>
                    </template>
                  </p>
                </li>
              </ul>
            </section>
          </article>
        </AnimatedContent>

        <div v-else class="security-detail__empty" data-test="security-detail-empty">
          <span class="security-detail__empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
              <path
                d="M12 3.5 4.8 6.3v4.9c0 4 3 7.4 7.2 9.1 4.2-1.7 7.2-5.1 7.2-9.1V6.3L12 3.5Z"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linejoin="round"
              />
              <path
                d="M12 8.4v5.2M12 16.3v.3"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
              />
            </svg>
          </span>
          <p>{{ t('admin.security.noSelection') }}</p>
        </div>
      </section>
    </div>

    <section
      class="security-controls admin-panel"
      :class="{ 'is-refreshing': controlsRefreshing }"
      :aria-label="t('admin.security.controlsAria')"
      :aria-busy="controlsLoading || controlsRefreshing"
    >
      <header class="security-panel-head">
        <div>
          <p class="admin-eyebrow">{{ t('admin.security.controlsEyebrow') }}</p>
          <h2 class="admin-section-title">{{ t('admin.security.controls') }}</h2>
        </div>
        <span class="security-count admin-mono" data-test="security-controls-count">{{
          controls.length
        }}</span>
      </header>

      <div v-if="controlsLoading" class="security-list-loading" role="status" aria-live="polite">
        <span class="admin-sr-only">{{ t('admin.security.loadingControls') }}</span>
        <div v-for="n in 3" :key="n" class="admin-skeleton security-control-skeleton"></div>
      </div>

      <div v-else-if="controlsError" class="security-controls__error" role="alert">
        <p class="admin-notice admin-notice--danger">{{ controlsError }}</p>
        <button type="button" class="admin-btn admin-btn--small" @click="refreshAll">
          {{ t('admin.security.retry') }}
        </button>
      </div>

      <div
        v-else-if="controls.length === 0"
        class="security-empty security-empty--inline"
        data-test="security-controls-empty"
      >
        <p class="security-empty__title">{{ t('admin.security.noControls') }}</p>
      </div>

      <div v-else class="security-controls-grid">
        <article
          v-for="control in controls"
          :key="`${control.controlType}:${control.subjectHash}`"
          class="security-control"
          :data-active="isControlActive(control)"
        >
          <header class="security-control__head">
            <span class="security-control__type">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" aria-hidden="true">
                <path
                  d="M12 3.5 4.8 6.3v4.9c0 4 3 7.4 7.2 9.1 4.2-1.7 7.2-5.1 7.2-9.1V6.3L12 3.5Z"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linejoin="round"
                />
              </svg>
              {{ typeLabel(control.controlType) }}
            </span>
            <span class="security-pill" :class="{ 'is-active': isControlActive(control) }">
              {{
                isControlActive(control)
                  ? t('admin.security.controlActive')
                  : t('admin.security.controlInactiveBadge')
              }}
            </span>
          </header>
          <strong class="security-control__label admin-mono">{{ control.label }}</strong>
          <p class="security-control__reason">{{ control.reason }}</p>
          <dl class="security-control__meta">
            <div>
              <dt>
                {{
                  isControlActive(control)
                    ? t('admin.security.expiresAt', { time: formatTime(control.expiresAt) })
                    : control.revokedAt
                      ? t('admin.security.revokedAt', { time: formatTime(control.revokedAt) })
                      : t('admin.security.expiresAt', { time: formatTime(control.expiresAt) })
                }}
              </dt>
              <dd>
                {{ t('admin.security.createdAtLabel', { time: formatTime(control.createdAt) }) }}
              </dd>
            </div>
            <div v-if="control.revokedReason">
              <dt>{{ t('admin.security.revokedReasonLabel') }}</dt>
              <dd>{{ control.revokedReason }}</dd>
            </div>
          </dl>
          <p v-if="control.autoReapplyAfter" class="security-control__note">
            {{
              t('admin.security.controlAutoReapply', { time: formatTime(control.autoReapplyAfter) })
            }}
          </p>
          <footer v-if="control.incidentId" class="security-control__foot">
            <button
              type="button"
              class="admin-btn admin-btn--small admin-btn--ghost"
              @click="openIncident(control.incidentId)"
            >
              {{ t('admin.security.viewIncident') }}
              <span aria-hidden="true">→</span>
            </button>
          </footer>
        </article>
      </div>
    </section>

    <dialog
      ref="dialogEl"
      class="security-dialog"
      aria-labelledby="security-dialog-title"
      @close="onDialogClosed"
      @cancel.prevent="closeDialog"
    >
      <form v-if="pending" class="security-dialog__form" @submit.prevent="submitAction">
        <header class="security-dialog__head">
          <div>
            <p class="admin-eyebrow">{{ t('admin.security.dialogEyebrow') }}</p>
            <h2 id="security-dialog-title" class="security-dialog__title">
              {{ t(pending.titleKey) }}
            </h2>
          </div>
          <button
            type="button"
            class="security-dialog__close"
            :aria-label="t('admin.security.dialogClose')"
            :disabled="busy"
            @click="closeDialog"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
              <path
                d="m6.5 6.5 11 11M17.5 6.5l-11 11"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </header>
        <p class="security-dialog__desc">{{ t(pending.descKey) }}</p>
        <div class="security-dialog__target">
          <span>{{ t('admin.security.dialogTarget') }}</span>
          <strong class="admin-mono">{{ pending.targetLabel }}</strong>
        </div>

        <label class="admin-form-field">
          <span class="admin-form-label">
            {{
              pending.optionalReason
                ? t('admin.security.triageNoteLabel')
                : t('admin.security.reasonLabel')
            }}
          </span>
          <textarea
            v-model="form.reason"
            class="admin-input"
            rows="3"
            :maxlength="pending.optionalReason ? 1000 : 500"
            :placeholder="
              pending.optionalReason
                ? t('admin.security.notePlaceholder')
                : t('admin.security.reasonPlaceholder')
            "
            :required="!pending.optionalReason"
            :disabled="busy"
            data-test="security-action-reason"
          />
          <span class="admin-hint"
            >{{ form.reason.length }} / {{ pending.optionalReason ? 1000 : 500 }}</span
          >
        </label>

        <fieldset v-if="pending.withDuration" class="security-duration">
          <legend class="admin-form-label">{{ t('admin.security.durationLabel') }}</legend>
          <div class="security-duration__options">
            <button
              v-for="option in durationOptions"
              :key="option.minutes"
              type="button"
              class="security-duration__option"
              :class="{ 'is-active': form.duration === option.minutes }"
              :aria-pressed="form.duration === option.minutes"
              :disabled="busy"
              :data-duration="option.minutes"
              @click="form.duration = option.minutes"
            >
              {{ option.label }}
            </button>
          </div>
        </fieldset>

        <label class="admin-form-field">
          <span class="admin-form-label">{{ t('admin.security.currentPassword') }}</span>
          <input
            v-model="form.password"
            class="admin-input"
            type="password"
            autocomplete="current-password"
            maxlength="256"
            required
            :placeholder="t('admin.security.passwordPlaceholder')"
            :disabled="busy"
            data-test="security-action-password"
          />
        </label>

        <p class="admin-hint security-dialog__hint">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" aria-hidden="true">
            <rect
              x="5.2"
              y="10.4"
              width="13.6"
              height="9.2"
              rx="2.2"
              stroke="currentColor"
              stroke-width="1.6"
            />
            <path
              d="M8.2 10.4V8.2a3.8 3.8 0 0 1 7.6 0v2.2"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
            />
          </svg>
          <span>{{ t('admin.security.passwordHint') }}</span>
        </p>

        <p
          v-if="form.error"
          class="admin-notice admin-notice--danger"
          role="alert"
          data-test="security-action-error"
        >
          {{ form.error }}
        </p>

        <footer class="security-dialog__actions">
          <button
            type="button"
            class="admin-btn admin-btn--ghost"
            :disabled="busy"
            @click="closeDialog"
          >
            {{ t('admin.common.cancel') }}
          </button>
          <button
            type="submit"
            class="admin-btn"
            :class="
              pending.tone === 'danger'
                ? 'admin-btn--danger'
                : pending.tone === 'warn'
                  ? 'admin-btn--warn'
                  : 'admin-btn--primary'
            "
            :disabled="busy"
            data-test="security-action-confirm"
          >
            {{ busy ? t('admin.common.saving') : t('admin.common.confirm') }}
          </button>
        </footer>
      </form>
    </dialog>
  </div>
</template>

<style scoped src="./security-view.css"></style>
