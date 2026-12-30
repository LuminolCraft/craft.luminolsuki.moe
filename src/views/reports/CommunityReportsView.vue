<script setup lang="ts">
/**
 * 社区管理 · 举报值班台（`/community/reports`，staff 及以上）。
 *
 * 三条硬规则：
 * 1. 字段分层由后端决定：staff 视图没有逐票明细、目标 UUID、内部备注；
 *    管理组（admin / owner）响应才带这些字段，前端只按响应结构渲染。
 * 2. 投票仅作参考，不自动改变状态；处置只对管理组开放（canResolveReports）。
 * 3. 真实接口：GET /reports、GET /reports/:id、POST /reports/:id/vote、
 *    POST /admin/reports/:id/resolve，以及带会话 Cookie 的附件预览 blob。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AnimatedContent from '@/components/bits/AnimatedContent.vue'
import CountUp from '@/components/bits/CountUp.vue'
import GlareHover from '@/components/bits/GlareHover.vue'
import SplitText from '@/components/bits/SplitText.vue'
import ReportCaseDetail from '@/components/reports/ReportCaseDetail.vue'
import { isAdminReport, type ReportCaseView } from '@/components/reports/report-types'
import { api, apiClient, isAppError } from '@/lib/api'
import {
  ReportSseConnection,
  reportDetailStreamUrl,
  reportQueueStreamUrl,
  type ReportStreamEvent,
} from '@/lib/report-stream'
import { useAuthorizationStore } from '@/stores/authorization'
import { useToastStore } from '@/stores/toast'
import type { AppError } from '@/types/auth'
import type {
  ReportEvidence,
  ReportStatus,
  ReportVerdict,
  ReportVoteTally,
  ResolveReportInput,
  ResolveReportResult,
  StaffReport,
} from '@/types/nexus'

const LIMIT = 20
const STATUS_TABS: (ReportStatus | 'all')[] = ['pending', 'banned', 'rejected', 'all']
const ERROR_CODE_KEYS: Record<string, string> = {
  FORBIDDEN: 'reports.errors.forbidden',
  REPORT_NOT_FOUND: 'reports.errors.notFound',
  NOT_FOUND: 'reports.errors.notFound',
  REPORT_STATE_CONFLICT: 'reports.errors.conflict',
  REPORT_TARGET_UNRESOLVED: 'reports.errors.targetUnresolved',
  REPORT_TARGET_MISMATCH: 'reports.errors.targetMismatch',
  RATE_LIMITED: 'reports.errors.rateLimited',
  VALIDATION_ERROR: 'reports.errors.validation',
  NETWORK_ERROR: 'reports.errors.network',
}

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authz = useAuthorizationStore()
const toast = useToastStore()

function queryString(value: unknown): string {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : ''
  return typeof value === 'string' ? value : ''
}

function parsePage(value: unknown): number {
  const parsed = Number(queryString(value))
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 10_000 ? parsed : 1
}

function mapErrorKey(error: unknown, fallback: string): string {
  if (isAppError(error)) {
    const code = (error as AppError).code
    if (code && ERROR_CODE_KEYS[code]) return ERROR_CODE_KEYS[code]
  }
  return fallback
}

const canResolve = computed(() => authz.canResolveReports())
const statusFilter = computed<ReportStatus | 'all'>(() => {
  const value = queryString(route.query.status)
  return value === 'banned' || value === 'rejected' || value === 'all' ? value : 'pending'
})
const appliedQuery = computed(() => queryString(route.query.q).trim().slice(0, 64))
const page = computed(() => parsePage(route.query.page))

const queryInput = ref(appliedQuery.value)
const items = ref<StaffReport[]>([])
const total = ref(0)
const loadingQueue = ref(true)
const queueErrorKey = ref('')
const statusTotals = ref<Record<'pending' | 'banned' | 'rejected' | 'total', number | null>>({
  pending: null,
  banned: null,
  rejected: null,
  total: null,
})
/** 首次载入用 CountUp 弹簧入场；之后处置/投票引起的刷新直接展示最新值，避免离屏时停在起始值。 */
const metricsSettled = ref(false)

const selectedId = ref(queryString(route.query.case))
const detail = ref<ReportCaseView | null>(null)
const detailLoading = ref(false)
const detailErrorKey = ref('')
const previews = ref<Record<string, string>>({})
const previewFailures = ref<Record<string, boolean>>({})
const myVotes = ref<Record<string, ReportVerdict>>({})
const voteNote = ref('')
const voting = ref(false)
const resolving = ref(false)
const resolveDone = ref(false)
const resolveErrorKey = ref('')
const mobileDetail = ref(false)
const now = ref(Date.now())
const detailRef = ref<HTMLElement | null>(null)

let queueSeq = 0
let detailSeq = 0
let previewSeq = 0
let totalsSeq = 0
let previewEvidenceKey = ''
let searchTimer: ReturnType<typeof setTimeout> | null = null
let clockTimer: ReturnType<typeof setInterval> | null = null
let queueSse: ReportSseConnection | null = null
let detailSse: ReportSseConnection | null = null
let realtimeRefreshTimer: ReturnType<typeof setTimeout> | null = null
let realtimeActive = false
let pendingQueueRefresh = false
let pendingDetailRefresh = false
let countsFromQueue = false

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / LIMIT)))
const roleTitle = computed(() =>
  canResolve.value ? t('community.reports.roleResolver') : t('community.reports.roleStaff'),
)
const roleHint = computed(() =>
  canResolve.value
    ? t('community.reports.roleHintResolver')
    : t('community.reports.roleHintStaff'),
)
const metricCards = computed(() => [
  { key: 'pending', value: statusTotals.value.pending, label: t('reports.status.pending'), tone: 'pending' },
  { key: 'banned', value: statusTotals.value.banned, label: t('reports.status.banned'), tone: 'banned' },
  { key: 'rejected', value: statusTotals.value.rejected, label: t('reports.status.rejected'), tone: 'rejected' },
  { key: 'total', value: statusTotals.value.total, label: t('community.reports.metrics.total'), tone: 'neutral' },
])
const currentMyVote = computed<ReportVerdict | null>(() => {
  const id = detail.value?.id
  return id ? (myVotes.value[id] ?? null) : null
})
const resolveErrorText = computed(() =>
  resolveErrorKey.value ? t(resolveErrorKey.value) : '',
)
const pageSummary = computed(() => {
  const totalText = t('community.reports.totalCount', { n: total.value })
  if (pageCount.value <= 1) return totalText
  return `${totalText} · ${t('community.reports.pageInfo', { page: page.value, pages: pageCount.value })}`
})

function tabLabel(value: ReportStatus | 'all'): string {
  return value === 'all' ? t('community.reports.allStatus') : t(`reports.status.${value}`)
}

function tabCount(value: ReportStatus | 'all'): number | null {
  return value === 'all' ? statusTotals.value.total : statusTotals.value[value]
}

function relativeTime(ts: number): string {
  const diff = Math.max(1, now.value - ts)
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return t('community.reports.time.justNow')
  if (minutes < 60) return t('community.reports.time.minutes', { n: minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t('community.reports.time.hours', { n: hours })
  return t('community.reports.time.days', { n: Math.floor(hours / 24) })
}

function replaceQuery(patch: Record<string, string | undefined>): void {
  const merged: Record<string, unknown> = { ...route.query, ...patch }
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(merged)) {
    if (typeof value === 'string' && value !== '') next[key] = value
    else if (Array.isArray(value) && typeof value[0] === 'string' && value[0] !== '') next[key] = value[0]
  }
  if (next.status === 'pending') delete next.status
  if (next.page === '1') delete next.page
  void router.replace({ path: route.path, query: next })
}

function clearPreviewTimer(): void {
  if (searchTimer) {
    clearTimeout(searchTimer)
    searchTimer = null
  }
}

function onSearchInput(): void {
  clearPreviewTimer()
  searchTimer = setTimeout(() => {
    searchTimer = null
    const nextQuery = queryInput.value.trim()
    if (nextQuery === appliedQuery.value) return
    replaceQuery({ q: nextQuery || undefined, page: undefined, case: undefined })
  }, 350)
}

function submitSearchNow(): void {
  clearPreviewTimer()
  const nextQuery = queryInput.value.trim()
  if (nextQuery === appliedQuery.value) return
  replaceQuery({ q: nextQuery || undefined, page: undefined, case: undefined })
}

watch(appliedQuery, (value) => {
  if (queryInput.value.trim() !== value) queryInput.value = value
})

function clearSearch(): void {
  clearPreviewTimer()
  queryInput.value = ''
  replaceQuery({ q: undefined, page: undefined, case: undefined })
}

function clearFilters(): void {
  clearPreviewTimer()
  const changed = statusFilter.value !== 'all' || Boolean(appliedQuery.value) || page.value !== 1
  queryInput.value = ''
  if (!changed) {
    void reloadDesk()
    return
  }
  replaceQuery({ status: 'all', q: undefined, page: undefined, case: undefined })
}

function selectStatus(tab: ReportStatus | 'all'): void {
  if (tab === statusFilter.value) return
  clearPreviewTimer()
  const nextQuery = queryInput.value.trim()
  replaceQuery({
    status: tab === 'pending' ? undefined : tab,
    q: nextQuery || undefined,
    page: undefined,
    case: undefined,
  })
}

function goToPage(nextPage: number): void {
  if (nextPage < 1 || nextPage > pageCount.value || nextPage === page.value) return
  replaceQuery({ page: nextPage === 1 ? undefined : String(nextPage), case: undefined })
}

function releasePreviews(): void {
  previewSeq += 1
  for (const url of Object.values(previews.value)) {
    if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url)
  }
  previews.value = {}
  previewFailures.value = {}
  previewEvidenceKey = ''
}

async function ensurePreviews(evidence: ReportEvidence[]): Promise<void> {
  const key = evidence.map((item) => item.id).join('|')
  if (key === previewEvidenceKey) return
  releasePreviews()
  const seq = previewSeq
  previewEvidenceKey = key
  if (evidence.length === 0) return

  await Promise.allSettled(
    evidence.map(async (item) => {
      try {
        const blob = await apiClient.get(`/media/report-evidence/${item.id}`, {
          responseType: 'blob',
        })
        if (seq !== previewSeq) return
        let url: string | null = null
        try {
          if (typeof URL.createObjectURL === 'function') url = URL.createObjectURL(blob as unknown as Blob)
        } catch {
          url = null
        }
        if (!url) {
          previewFailures.value = { ...previewFailures.value, [item.id]: true }
          return
        }
        previews.value = { ...previews.value, [item.id]: url }
      } catch {
        if (seq === previewSeq) {
          previewFailures.value = { ...previewFailures.value, [item.id]: true }
        }
      }
    }),
  )
}

function clearDetail(): void {
  detailSeq += 1
  detail.value = null
  detailLoading.value = false
  detailErrorKey.value = ''
  releasePreviews()
}

async function loadDetail(id: string, options: { soft?: boolean } = {}): Promise<void> {
  if (!id) {
    clearDetail()
    return
  }
  const seq = ++detailSeq
  if (detail.value?.id !== id) {
    resolveDone.value = false
    resolveErrorKey.value = ''
    voteNote.value = ''
  }
  if (!options.soft) {
    detail.value = null
    detailErrorKey.value = ''
    releasePreviews()
  } else {
    detailErrorKey.value = ''
  }
  detailLoading.value = true
  try {
    const data = await api.get<ReportCaseView>(`/reports/${encodeURIComponent(id)}`)
    if (seq !== detailSeq) return
    if (
      options.soft &&
      detail.value?.id === data.id &&
      typeof detail.value.revision === 'number' &&
      typeof data.revision === 'number' &&
      data.revision <= detail.value.revision
    ) {
      detailLoading.value = false
      return
    }
    detail.value = data
    detailLoading.value = false
    void ensurePreviews(Array.isArray(data.evidence) ? data.evidence : [])
  } catch (error) {
    if (seq !== detailSeq) return
    detailLoading.value = false
    if (!options.soft) {
      detail.value = null
      detailErrorKey.value = mapErrorKey(error, 'reports.errors.loadFailed')
    }
  }
}

async function loadQueue(options: { soft?: boolean } = {}): Promise<boolean> {
  const seq = ++queueSeq
  if (!options.soft) {
    loadingQueue.value = true
    queueErrorKey.value = ''
  }
  const params = new URLSearchParams({ page: String(page.value), limit: String(LIMIT) })
  if (statusFilter.value !== 'all') params.set('status', statusFilter.value)
  if (appliedQuery.value) params.set('q', appliedQuery.value)

  try {
    const data = await api.get<{
      items: StaffReport[]
      total: number
      counts?: { pending?: number; banned?: number; rejected?: number; total?: number }
    }>(
      `/reports?${params.toString()}`,
    )
    if (seq !== queueSeq) return false
    items.value = Array.isArray(data.items) ? data.items : []
    total.value = typeof data.total === 'number' ? data.total : 0
    if (
      data.counts &&
      typeof data.counts.pending === 'number' &&
      typeof data.counts.banned === 'number' &&
      typeof data.counts.rejected === 'number' &&
      typeof data.counts.total === 'number'
    ) {
      statusTotals.value = {
        pending: data.counts.pending,
        banned: data.counts.banned,
        rejected: data.counts.rejected,
        total: data.counts.total,
      }
      metricsSettled.value = true
      countsFromQueue = true
    }
    loadingQueue.value = false
    if (!countsFromQueue && statusTotals.value.total === null) void loadTotals()
  } catch (error) {
    if (seq !== queueSeq) return false
    loadingQueue.value = false
    if (!options.soft) {
      items.value = []
      total.value = 0
      queueErrorKey.value = mapErrorKey(error, 'reports.errors.loadFailed')
    }
    return false
  }

  if (items.value.length === 0 && page.value > 1 && total.value > 0) {
    const lastPage = Math.max(1, Math.ceil(total.value / LIMIT))
    replaceQuery({ page: lastPage === 1 ? undefined : String(lastPage), case: undefined })
    return true
  }
  if (items.value.length === 0) {
    if (!options.soft || !selectedId.value) {
      selectedId.value = ''
      clearDetail()
    }
    return true
  }
  if (
    !selectedId.value ||
    (!options.soft && !items.value.some((item) => item.id === selectedId.value))
  ) {
    selectedId.value = items.value[0]!.id
    replaceQuery({ case: selectedId.value })
  }
  return true
}

async function reloadDesk(): Promise<void> {
  const ok = await loadQueue()
  if (!ok) return
  if (items.value.length === 0) {
    clearDetail()
    return
  }
  await loadDetail(selectedId.value)
}

async function loadTotals(): Promise<void> {
  const seq = ++totalsSeq
  try {
    const [pending, banned, rejected, all] = await Promise.all([
      api.get<{ total: number }>('/reports?page=1&limit=1&status=pending'),
      api.get<{ total: number }>('/reports?page=1&limit=1&status=banned'),
      api.get<{ total: number }>('/reports?page=1&limit=1&status=rejected'),
      api.get<{ total: number }>('/reports?page=1&limit=1'),
    ])
    if (seq !== totalsSeq) return
    if (statusTotals.value.pending !== null) metricsSettled.value = true
    statusTotals.value = {
      pending: Number(pending.total ?? 0),
      banned: Number(banned.total ?? 0),
      rejected: Number(rejected.total ?? 0),
      total: Number(all.total ?? 0),
    }
  } catch {
    if (seq === totalsSeq) {
      statusTotals.value = { pending: null, banned: null, rejected: null, total: null }
    }
  }
}

function refreshQueueFromSignal(): void {
  void loadQueue({ soft: true }).then(() => {
    // 兼容尚未返回 counts 的旧 Worker：继续用原有 4 次统计请求。
    if (!countsFromQueue) void loadTotals()
  })
}

function refreshDetailFromSignal(): void {
  if (selectedId.value) void loadDetail(selectedId.value, { soft: true })
}

function scheduleRealtimeRefresh(): void {
  if (realtimeRefreshTimer !== null) return
  realtimeRefreshTimer = setTimeout(() => {
    realtimeRefreshTimer = null
    if (pendingQueueRefresh) {
      pendingQueueRefresh = false
      refreshQueueFromSignal()
    }
    if (pendingDetailRefresh) {
      pendingDetailRefresh = false
      refreshDetailFromSignal()
    }
  }, 100)
}

function queueSignalPending(): void {
  pendingQueueRefresh = true
  if (selectedId.value) pendingDetailRefresh = true
  scheduleRealtimeRefresh()
}

function handleQueueStreamEvent(event: ReportStreamEvent): void {
  if (event.type !== 'report.queue.changed') return
  queueSignalPending()
}

function handleDetailStreamEvent(event: ReportStreamEvent, reportId: string): void {
  if (event.type !== 'report.changed' || event.reportId !== reportId) return
  if (selectedId.value !== reportId) return
  const current = detail.value
  if (
    current?.id === reportId &&
    typeof current.revision === 'number' &&
    event.revision <= current.revision
  ) {
    return
  }
  pendingDetailRefresh = true
  pendingQueueRefresh = true
  scheduleRealtimeRefresh()
}

function connectQueueStream(): void {
  queueSse?.stop()
  queueSse = new ReportSseConnection({
    url: reportQueueStreamUrl(),
    onEvent: handleQueueStreamEvent,
    onReady: queueSignalPending,
    onFallback: queueSignalPending,
  })
  queueSse.start()
}

function connectDetailStream(): void {
  detailSse?.stop()
  detailSse = null
  if (!realtimeActive || !selectedId.value) return
  const reportId = selectedId.value
  detailSse = new ReportSseConnection({
    url: reportDetailStreamUrl(reportId),
    onEvent: (event) => handleDetailStreamEvent(event, reportId),
    onReady: () => {
      if (selectedId.value !== reportId) return
      pendingDetailRefresh = true
      scheduleRealtimeRefresh()
    },
    onFallback: () => {
      if (selectedId.value !== reportId) return
      pendingDetailRefresh = true
      scheduleRealtimeRefresh()
    },
  })
  detailSse.start()
}

function handleRealtimeVisibility(): void {
  if (document.visibilityState !== 'visible') return
  queueSignalPending()
}

function startRealtime(): void {
  if (realtimeActive) return
  realtimeActive = true
  document.addEventListener('visibilitychange', handleRealtimeVisibility)
  connectQueueStream()
  connectDetailStream()
}

function stopRealtime(): void {
  realtimeActive = false
  document.removeEventListener('visibilitychange', handleRealtimeVisibility)
  queueSse?.stop()
  queueSse = null
  detailSse?.stop()
  detailSse = null
  if (realtimeRefreshTimer !== null) {
    clearTimeout(realtimeRefreshTimer)
    realtimeRefreshTimer = null
  }
  pendingQueueRefresh = false
  pendingDetailRefresh = false
}

function backToQueue(): void {
  mobileDetail.value = false
}

function selectReport(id: string): void {
  const changed = selectedId.value !== id || detail.value?.id !== id
  if (changed) {
    selectedId.value = id
    resolveDone.value = false
    resolveErrorKey.value = ''
    voteNote.value = ''
    replaceQuery({ case: id })
    void loadDetail(id)
  }
  mobileDetail.value = true
  void nextTick(() => {
    const el = detailRef.value
    if (!el) return
    const mobile = window.matchMedia?.('(max-width: 900px)').matches ?? false
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    if (mobile || el.getBoundingClientRect().top < 76) {
      el.scrollIntoView?.({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    }
  })
}

function retryQueue(): void {
  void loadTotals()
  void reloadDesk()
}

function retryDetail(): void {
  if (selectedId.value) void loadDetail(selectedId.value)
}

async function handleVote(verdict: ReportVerdict): Promise<void> {
  const report = detail.value
  if (!report || report.status !== 'pending' || voting.value) return
  voting.value = true
  try {
    const note = voteNote.value.trim()
    const result = await api.post<{ voteTally: ReportVoteTally; revision?: number }>(
      `/reports/${encodeURIComponent(report.id)}/vote`,
      { verdict, ...(note ? { note } : {}) },
    )
    myVotes.value = { ...myVotes.value, [report.id]: verdict }
    if (detail.value?.id === report.id && result?.voteTally) {
      detail.value = {
        ...detail.value,
        voteTally: result.voteTally,
        ...(typeof result.revision === 'number' ? { revision: result.revision } : {}),
      }
    }
    voteNote.value = ''
    toast.success(t('community.reports.voted'))
    await Promise.allSettled([loadDetail(report.id, { soft: true }), loadQueue({ soft: true })])
  } catch (error) {
    if (isAppError(error) && error.code === 'REPORT_STATE_CONFLICT') {
      void refreshDetailFromSignal()
      refreshQueueFromSignal()
    }
    toast.error(t(mapErrorKey(error, 'reports.errors.voteFailed')))
  } finally {
    voting.value = false
  }
}

async function handleResolve(payload: ResolveReportInput): Promise<void> {
  const report = detail.value
  if (!report || !canResolve.value || resolving.value || !isAdminReport(report)) return
  resolving.value = true
  resolveDone.value = false
  resolveErrorKey.value = ''
  try {
    const result = await api.post<ResolveReportResult>(
      `/admin/reports/${encodeURIComponent(report.id)}/resolve`,
      payload,
    )
    resolveDone.value = true
    toast.success(
      result.deduped ? t('community.reports.resolvedDeduped') : t('community.reports.resolved'),
    )
    mobileDetail.value = false
    await Promise.allSettled([loadTotals(), reloadDesk()])
  } catch (error) {
    resolveDone.value = false
    resolveErrorKey.value = mapErrorKey(error, 'reports.errors.resolveFailed')
    if (isAppError(error) && error.code === 'REPORT_STATE_CONFLICT') {
      refreshDetailFromSignal()
      refreshQueueFromSignal()
    }
    toast.error(t(resolveErrorKey.value))
  } finally {
    resolving.value = false
    resolveDone.value = false
  }
}

watch([statusFilter, appliedQuery, page], () => {
  clearPreviewTimer()
  mobileDetail.value = false
  resolveDone.value = false
  resolveErrorKey.value = ''
  void reloadDesk()
})
watch(selectedId, () => {
  if (realtimeActive) connectDetailStream()
})

onMounted(() => {
  void reloadDesk()
  startRealtime()
  clockTimer = setInterval(() => {
    now.value = Date.now()
  }, 60_000)
})

onBeforeUnmount(() => {
  clearPreviewTimer()
  stopRealtime()
  if (clockTimer) {
    clearInterval(clockTimer)
    clockTimer = null
  }
  queueSeq += 1
  totalsSeq += 1
  clearDetail()
  previewSeq += 1
})
</script>

<template>
  <main class="report-ui report-desk">
    <div class="report-shell">
      <header class="report-desk__head">
        <div>
          <p class="report-eyebrow">{{ t('community.reports.eyebrow') }}</p>
          <SplitText
            class-name="report-desk__title"
            tag="h1"
            :text="t('community.reports.title')"
            text-align="left"
            :duration="0.52"
            :delay="18"
            stagger-from="start"
          />
          <p class="report-desk__lead">{{ t('community.reports.subtitle') }}</p>
        </div>
        <!-- <div class="report-desk__identity report-panel">
          <div class="report-desk__identity-top">
            <span class="report-eyebrow">{{ t('community.reports.roleLabel') }}</span>
          </div>
          <strong>{{ roleTitle }}</strong>
          <p>{{ roleHint }}</p>
        </div> -->
      </header>

      <section class="report-desk__metrics" :aria-label="t('community.reports.metrics.label')">
        <article
          v-for="metric in metricCards"
          :key="metric.key"
          class="report-metric report-panel"
          :data-tone="metric.tone"
        >
          <span class="report-metric__label">{{ metric.label }}</span>
          <strong class="report-metric__value report-mono">
            <CountUp
              v-if="metric.value !== null && !metricsSettled"
              :key="`${metric.key}-${metric.value}`"
              :to="metric.value"
              :from="0"
              :duration="0.55"
            />
            <span v-else-if="metric.value !== null">{{ metric.value }}</span>
            <span v-else>—</span>
          </strong>
        </article>
      </section>

      <div class="report-desk__layout">
        <section
          class="report-queue report-panel"
          :class="{ 'is-mobile-hidden': mobileDetail }"
          aria-labelledby="report-queue-title"
        >
          <div class="report-queue__head">
            <div>
              <p class="report-eyebrow" aria-hidden="true">{{ t('community.reports.queueEyebrow') }}</p>
              <h2 id="report-queue-title" class="report-section-title">{{ t('community.reports.queueTitle') }}</h2>
            </div>
            <span class="report-queue__count report-mono">{{ total }}</span>
          </div>

          <label class="report-queue__search" for="report-queue-search">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="5.7" stroke="currentColor" stroke-width="1.7" />
              <path d="m15.2 15.2 4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
            </svg>
            <input
              id="report-queue-search"
              v-model="queryInput"
              class="report-queue__search-input"
              type="search"
              maxlength="64"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              :placeholder="t('community.reports.searchPlaceholder')"
              :aria-label="t('community.reports.searchPlaceholder')"
              @input="onSearchInput"
              @keyup.enter="submitSearchNow"
            />
            <button
              v-if="queryInput"
              type="button"
              class="report-queue__search-clear"
              :aria-label="t('community.reports.clearSearch')"
              @click="clearSearch"
            >
              ×
            </button>
          </label>
          <p class="report-hint report-queue__search-hint">{{ t('community.reports.searchHint') }}</p>

          <div class="report-queue__tabs" role="group" :aria-label="t('community.reports.statusFilter')">
            <button
              v-for="tab in STATUS_TABS"
              :key="tab"
              type="button"
              class="report-queue__tab"
              :class="{ 'is-active': statusFilter === tab }"
              :aria-pressed="statusFilter === tab"
              @click="selectStatus(tab)"
            >
              <span>{{ tabLabel(tab) }}</span>
              <small v-if="tabCount(tab) !== null" class="report-mono">{{ tabCount(tab) }}</small>
            </button>
          </div>

          <div v-if="loadingQueue" class="report-queue__loading" role="status" aria-live="polite" aria-busy="true">
            <span class="report-sr-only">{{ t('community.reports.loading') }}</span>
            <div v-for="n in 5" :key="n" class="report-skeleton report-queue__skeleton-row"></div>
          </div>

          <div v-else-if="queueErrorKey" class="report-queue__state report-queue__state--error">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path d="M12 4.2 21 19.5H3L12 4.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
              <path d="M12 9v5.2M12 16.9v.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
            <p role="alert">{{ t(queueErrorKey) }}</p>
            <button type="button" class="report-btn report-btn--small" @click="retryQueue">
              {{ t('reports.common.retry') }}
            </button>
          </div>

          <div v-else-if="items.length === 0" class="report-queue__empty">
            <p>{{ t('community.reports.empty') }}</p>
            <button type="button" class="report-btn report-btn--small" @click="clearFilters">
              {{ t('community.reports.clearFilters') }}
            </button>
          </div>

          <template v-else>
            <ul class="report-queue__case-list">
              <li v-for="item in items" :key="item.id">
                <GlareHover
                  bare
                  class="report-queue-case-glare"
                  glare-color="color-mix(in srgb, var(--primary-color) 24%, transparent)"
                  :transition-duration="450"
                  play-once
                >
                  <button
                    type="button"
                    class="report-queue-case"
                    :class="{ 'is-active': selectedId === item.id }"
                    :aria-pressed="selectedId === item.id"
                    :aria-label="
                      t('community.reports.caseAria', {
                        target: item.targetPlayerName,
                        category: t(`reports.category.${item.category}`),
                        status: t(`reports.status.${item.status}`),
                      })
                    "
                    :data-case-id="item.id"
                    @click="selectReport(item.id)"
                  >
                    <span class="report-queue-case__main">
                      <span class="report-queue-case__target">{{ item.targetPlayerName }}</span>
                      <span class="report-badge" :data-status="item.status">
                        {{ t(`reports.status.${item.status}`) }}
                      </span>
                    </span>
                    <span class="report-queue-case__meta">
                      <span>{{ t(`reports.category.${item.category}`) }}</span>
                      <span aria-hidden="true">·</span>
                      <span>{{ relativeTime(item.createdAt) }}</span>
                    </span>
                    <span class="report-queue-case__foot">
                      <span class="report-queue-case__reporter">{{ item.reporterUsername }}</span>
                      <span class="report-queue-case__votes report-mono">
                        <i aria-hidden="true"></i>
                        {{ t('community.reports.votesShort', { a: item.voteTally.violation, b: item.voteTally.noViolation }) }}
                      </span>
                    </span>
                  </button>
                </GlareHover>
              </li>
            </ul>

            <footer class="report-queue__pager">
              <span class="report-hint">{{ pageSummary }}</span>
              <div v-if="pageCount > 1" class="report-queue__pager-actions">
                <button
                  type="button"
                  class="report-btn report-btn--small"
                  :disabled="page <= 1 || loadingQueue"
                  :aria-label="t('community.reports.prevPage')"
                  @click="goToPage(page - 1)"
                >
                  ←
                </button>
                <span class="report-mono report-queue__page-num">{{ page }} / {{ pageCount }}</span>
                <button
                  type="button"
                  class="report-btn report-btn--small"
                  :disabled="page >= pageCount || loadingQueue"
                  :aria-label="t('community.reports.nextPage')"
                  @click="goToPage(page + 1)"
                >
                  →
                </button>
              </div>
            </footer>
          </template>
        </section>

        <section
          id="report-detail"
          ref="detailRef"
          class="report-detail report-panel"
          :class="{ 'is-mobile-open': mobileDetail }"
          :aria-label="t('community.reports.detail.aria')"
          :aria-busy="detailLoading"
        >
          <button
            v-if="mobileDetail"
            type="button"
            class="report-detail__back"
            data-test="report-detail-back"
            @click="backToQueue"
          >
            <span aria-hidden="true">←</span>
            {{ t('community.reports.backToQueue') }}
          </button>

          <div
            v-if="detailLoading && !detail"
            class="report-detail__loading"
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            <span class="report-sr-only">{{ t('community.reports.detailLoading') }}</span>
            <div class="report-detail__skeleton-meta">
              <div class="report-skeleton" style="width: 74px; height: 24px"></div>
              <div class="report-skeleton" style="width: 90px; height: 24px"></div>
            </div>
            <div class="report-skeleton" style="width: 42%; height: 26px"></div>
            <div class="report-skeleton" style="width: 100%; height: 66px; margin-top: 8px"></div>
            <div class="report-skeleton" style="width: 100%; height: 190px; margin-top: 12px"></div>
            <div class="report-skeleton" style="width: 100%; height: 96px; margin-top: 12px"></div>
          </div>

          <div v-else-if="detailErrorKey" class="report-detail__state report-detail__state--error">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
              <path d="M12 4.2 21 19.5H3L12 4.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
              <path d="M12 9v5.2M12 16.9v.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
            <p role="alert">{{ t(detailErrorKey) }}</p>
            <button type="button" class="report-btn report-btn--small" @click="retryDetail">
              {{ t('reports.common.retry') }}
            </button>
          </div>

          <AnimatedContent
            v-else-if="detail"
            :key="detail.id"
            class-name="report-detail__motion"
            trigger="mount"
            :distance="10"
            :duration="0.34"
            :scale="0.994"
            :blur="2"
            :once="true"
          >
            <ReportCaseDetail
              v-model:vote-note="voteNote"
              :report="detail"
              :can-resolve="canResolve"
              :previews="previews"
              :preview-failures="previewFailures"
              :my-vote="currentMyVote"
              :voting="voting"
              :resolving="resolving"
              :resolve-done="resolveDone"
              :resolve-error="resolveErrorText"
              @vote="handleVote"
              @resolve="handleResolve"
            />
          </AnimatedContent>

          <div v-else class="report-detail__empty">
            <p>{{ t('community.reports.noSelection') }}</p>
          </div>
        </section>
      </div>
    </div>
  </main>
</template>

<style>
@import '@/components/reports/report-ui.css';
</style>

<style scoped>
.report-desk {
  padding-top: calc(64px + 22px);
}

.report-desk__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin: 4px 0 18px;
}

.report-desk__title {
  margin: 7px 0 0;
  color: var(--report-ink);
  font-size: 32px;
  font-weight: 640;
  letter-spacing: -0.045em;
  line-height: 1.18;
}

.report-desk__lead {
  max-width: 66ch;
  margin: 9px 0 0;
  color: var(--report-muted);
  font-size: 14px;
  line-height: 1.7;
}

.report-desk__identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 0 1 330px;
  padding: 12px 14px;
}

.report-desk__identity-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.report-desk__identity strong {
  margin-top: 3px;
  color: var(--report-ink);
  font-size: 15px;
  font-weight: 620;
}

.report-desk__identity p {
  margin: 0;
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.55;
}

.report-desk__metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 14px;
  padding-block: 0;
}

.report-metric {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  box-shadow: none;
}

.report-metric__label {
  color: var(--report-muted);
  font-size: 12px;
}

.report-metric__value {
  color: var(--report-ink);
  font-size: 22px;
  font-weight: 600;
  line-height: 1;
}

.report-metric__value {
  display: inline-block;
  min-width: 1ch;
  text-align: right;
}

.report-metric[data-tone='pending'] .report-metric__value {
  color: var(--report-warn);
}

.report-metric[data-tone='banned'] .report-metric__value {
  color: var(--report-positive);
}

.report-desk__layout {
  display: grid;
  grid-template-columns: 386px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.report-queue {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 16px;
}

.report-queue__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.report-queue__count {
  display: inline-grid;
  place-items: center;
  min-width: 28px;
  height: 24px;
  padding: 0 7px;
  border: 1px solid var(--report-line);
  border-radius: 6px;
  background: var(--report-surface-soft);
  color: var(--report-muted);
  font-size: 11px;
}

.report-queue__search {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  margin-top: 13px;
  padding: 0 10px;
  border: 1px solid var(--report-line-strong);
  border-radius: var(--report-radius-sm);
  background: var(--report-surface-solid);
  color: var(--report-muted);
  transition:
    border-color 150ms ease,
    box-shadow 150ms ease;
}

.report-queue__search:focus-within {
  border-color: var(--report-accent);
  box-shadow: 0 0 0 3px var(--report-accent-soft);
}

.report-queue__search-input {
  min-width: 0;
  flex: 1 1 auto;
  height: 40px;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--report-ink);
  font-size: 14px;
}

.report-queue__search-input::placeholder {
  color: color-mix(in srgb, var(--report-muted) 78%, transparent);
}

.report-queue__search-input::-webkit-search-cancel-button {
  display: none;
}

.report-queue__search-clear {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--report-muted);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.report-queue__search-clear:hover {
  background: var(--report-surface-soft);
  color: var(--report-ink);
}

.report-queue__search-clear:focus-visible,
.report-queue__tab:focus-visible,
.report-queue-case:focus-visible,
.report-detail__back:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--report-accent));
  outline-offset: 2px;
}

.report-queue__search-hint {
  margin: 5px 1px 0;
  font-size: 11px;
}

.report-queue__tabs {
  display: flex;
  gap: 4px;
  margin-top: 11px;
  padding: 3px;
  overflow-x: auto;
  border: 1px solid var(--report-line);
  border-radius: 9px;
  background: var(--report-surface-soft);
  scrollbar-width: none;
}

.report-queue__tabs::-webkit-scrollbar {
  display: none;
}

.report-queue__tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  flex: 1 0 auto;
  min-height: 32px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--report-muted);
  font-size: 12px;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    color 150ms ease;
}

.report-queue__tab small {
  color: color-mix(in srgb, var(--report-muted) 80%, transparent);
  font-size: 10px;
}

.report-queue__tab:hover {
  color: var(--report-ink);
}

.report-queue__tab.is-active {
  background: var(--report-surface-solid);
  color: var(--report-ink);
  box-shadow: 0 0 0 1px var(--report-line-strong);
  font-weight: 600;
}

.report-queue__tab.is-active small {
  color: var(--report-accent-ink);
}

.report-queue__loading {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 11px;
}

.report-queue__skeleton-row {
  height: 64px;
  border-radius: 9px;
}

.report-queue__state,
.report-queue__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 11px;
  padding: 26px 14px;
  border: 1px dashed var(--report-line-strong);
  border-radius: 9px;
  color: var(--report-muted);
  font-size: 13px;
  text-align: center;
}

.report-queue__state p,
.report-queue__empty p {
  margin: 0;
}

.report-queue__state--error {
  border-color: var(--report-danger-line);
  background: var(--report-danger-soft);
  color: var(--report-danger);
}

.report-queue__state--error p {
  color: var(--report-ink);
}

.report-queue__case-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 11px 0 0;
  padding: 0;
  list-style: none;
}

.report-queue-case-glare {
  border-radius: 9px;
}

.report-queue-case-glare :deep(.glare-hover__overlay) {
  z-index: 1;
}

.report-queue-case {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 11px 11px 10px 13px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--report-ink);
  text-align: left;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    border-color 150ms ease;
}

.report-queue-case::before {
  position: absolute;
  top: 9px;
  bottom: 9px;
  left: 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: transparent;
  content: '';
}

.report-queue-case:hover {
  background: var(--report-surface-soft);
}

.report-queue-case.is-active {
  border-color: var(--report-accent-strong);
  background: var(--report-accent-soft);
  box-shadow: inset 0 0 0 1px var(--report-accent-soft);
}

.report-queue-case.is-active::before {
  background: var(--report-accent);
}

.report-queue-case__main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.report-queue-case__target {
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 620;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.report-queue-case__meta,
.report-queue-case__foot {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--report-muted);
  font-size: 12px;
}

.report-queue-case__foot {
  justify-content: space-between;
  gap: 12px;
}

.report-queue-case__reporter {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.report-queue-case__votes {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: 0 0 auto;
  color: var(--report-muted);
  font-size: 11px;
}

.report-queue-case__votes i {
  display: inline-block;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--report-accent);
}

.report-queue__pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 12px;
  padding-top: 11px;
  border-top: 1px solid var(--report-line);
}

.report-queue__pager-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.report-queue__page-num {
  min-width: 48px;
  color: var(--report-muted);
  font-size: 12px;
  text-align: center;
}

.report-detail {
  min-width: 0;
  padding: 22px 24px;
  scroll-margin-top: 76px;
}

.report-detail__motion {
  width: 100%;
}

.report-detail__back {
  display: none;
  align-items: center;
  gap: 7px;
  min-height: 36px;
  margin: -4px 0 14px;
  padding: 0 10px 0 4px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--report-accent-ink);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.report-detail__back:hover {
  background: var(--report-accent-soft);
}

.report-detail__loading {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.report-detail__skeleton-meta {
  display: flex;
  gap: 8px;
}

.report-detail__state,
.report-detail__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 240px;
  padding: 24px 16px;
  color: var(--report-muted);
  font-size: 13px;
  text-align: center;
}

.report-detail__state p,
.report-detail__empty p {
  margin: 0;
}

.report-detail__state--error {
  color: var(--report-danger);
}

.report-detail__state--error p {
  color: var(--report-ink);
}

@media (max-width: 1080px) {
  .report-desk__layout {
    grid-template-columns: 350px minmax(0, 1fr);
  }

  .report-desk__head {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
  }

  .report-desk__identity {
    flex: 0 1 auto;
    width: min(100%, 420px);
  }
}

@media (max-width: 900px) {
  .report-desk__layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .report-queue.is-mobile-hidden {
    display: none;
  }

  .report-detail {
    display: none;
    padding: 18px 16px;
  }

  .report-detail.is-mobile-open {
    display: block;
  }

  .report-detail__back {
    display: inline-flex;
  }
}

@media (max-width: 768px) {
  .report-desk {
    padding-top: calc(56px + 16px);
  }

  .report-desk__title {
    font-size: 28px;
  }

  .report-desk__metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .report-metric {
    padding: 10px 12px;
  }

  .report-metric__value {
    font-size: 20px;
  }

  .report-queue {
    padding: 14px;
  }

  .report-queue__search {
    min-height: 44px;
  }

  .report-queue__search-input {
    font-size: 16px;
  }

  .report-queue__tab {
    min-height: 38px;
  }

  .report-queue-case {
    min-height: 78px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .report-queue__tab,
  .report-queue-case,
  .report-queue__search {
    transition: none;
  }
}
</style>
