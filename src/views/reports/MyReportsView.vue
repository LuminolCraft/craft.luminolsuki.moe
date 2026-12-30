<script setup lang="ts">
/**
 * 我的举报（`/me/reports`）：玩家本人的举报记录簿。
 *
 * 真实接口：
 * - `GET /me/reports?page=&limit=`：当前用户的举报列表（按提交时间倒序，不带附件）。
 * - `GET /me/reports/:id`：本人某条举报的详情（含附件元数据；非本人后端返回 404）。
 * - `GET /media/report-evidence/:id`：带会话 Cookie 的附件 blob；仅举报人本人与 staff 及以上可读。
 *
 * 列表项不展示附件数量（列表接口不返回 evidence），附件只在详情里按真实元数据渲染。
 * 页面的 total、状态与结案说明全部来自后端；不做状态筛选与状态统计（接口不支持）。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AnimatedContent from '@/components/bits/AnimatedContent.vue'
import CountUp from '@/components/bits/CountUp.vue'
import GlareHover from '@/components/bits/GlareHover.vue'
import SplitText from '@/components/bits/SplitText.vue'
import MyReportDetail from '@/components/reports/MyReportDetail.vue'
import { api, apiClient, isAppError } from '@/lib/api'
import { useToastStore } from '@/stores/toast'
import type { AppError } from '@/types/auth'
import type { MyReport, ReportEvidence } from '@/types/nexus'

const LIMIT = 20
const ERROR_CODE_KEYS: Record<string, string> = {
  REPORT_NOT_FOUND: 'reports.errors.notFound',
  NOT_FOUND: 'reports.errors.notFound',
  FORBIDDEN: 'reports.errors.forbidden',
  RATE_LIMITED: 'reports.errors.rateLimited',
  VALIDATION_ERROR: 'reports.errors.validation',
  NETWORK_ERROR: 'reports.errors.network',
}

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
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

function formatShortTime(ms: number, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms))
}

const page = computed(() => parsePage(route.query.page))
const selectedId = computed(() => queryString(route.query.id).trim())
const mobileDetail = ref(Boolean(selectedId.value))

const items = ref<MyReport[]>([])
const total = ref<number | null>(null)
const loadingList = ref(true)
const listErrorKey = ref('')
/** 首次载入用 CountUp 入场；之后的刷新直接展示真实数值。 */
const totalSettled = ref(false)

const detail = ref<MyReport | null>(null)
const detailLoading = ref(false)
const detailErrorKey = ref('')
const refreshing = ref(false)
const previews = ref<Record<string, string>>({})
const previewFailures = ref<Record<string, boolean>>({})

const detailRef = ref<HTMLElement | null>(null)

let listSeq = 0
let detailSeq = 0
let previewSeq = 0
let previewKey = ''

const pageCount = computed(() => Math.max(1, Math.ceil((total.value ?? 0) / LIMIT)))
const showInitialSkeleton = computed(
  () => loadingList.value && total.value === null && !listErrorKey.value,
)

function replaceQuery(patch: Record<string, string | undefined>): void {
  const merged: Record<string, unknown> = { ...route.query, ...patch }
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(merged)) {
    if (typeof value === 'string' && value !== '') next[key] = value
    else if (Array.isArray(value) && typeof value[0] === 'string' && value[0] !== '') next[key] = value[0]
  }
  if (next.page === '1') delete next.page
  void router.replace({ path: route.path, query: next })
}

function releasePreviews(): void {
  previewSeq += 1
  for (const url of Object.values(previews.value)) {
    if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url)
  }
  previews.value = {}
  previewFailures.value = {}
  previewKey = ''
}

async function loadPreviews(evidence: ReportEvidence[]): Promise<void> {
  const key = evidence.map((item) => item.id).join('|')
  if (key === previewKey) return
  releasePreviews()
  const seq = previewSeq
  previewKey = key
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
          if (typeof URL.createObjectURL === 'function') {
            url = URL.createObjectURL(blob as unknown as Blob)
          }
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
  detailErrorKey.value = ''
  if (!options.soft) {
    detail.value = null
    detailLoading.value = true
    releasePreviews()
  }
  try {
    const data = await api.get<MyReport>(`/me/reports/${encodeURIComponent(id)}`)
    if (seq !== detailSeq) return
    detail.value = data
    detailLoading.value = false
    void loadPreviews(Array.isArray(data.evidence) ? data.evidence : [])
  } catch (error) {
    if (seq !== detailSeq) return
    detailLoading.value = false
    const key = mapErrorKey(error, 'reports.errors.loadFailed')
    if (options.soft) {
      toast.error(t(key))
    } else {
      detail.value = null
      detailErrorKey.value = key
    }
  }
}

async function loadList(options: { soft?: boolean } = {}): Promise<boolean> {
  const seq = ++listSeq
  if (!options.soft) {
    loadingList.value = true
    listErrorKey.value = ''
  }
  try {
    const data = await api.get<{ items: MyReport[]; total: number }>(
      `/me/reports?page=${page.value}&limit=${LIMIT}`,
    )
    if (seq !== listSeq) return false
    items.value = Array.isArray(data.items) ? data.items : []
    const nextTotal = typeof data.total === 'number' ? data.total : 0
    if (total.value !== null) totalSettled.value = true
    total.value = nextTotal
    loadingList.value = false
  } catch (error) {
    if (seq !== listSeq) return false
    loadingList.value = false
    if (!options.soft) {
      items.value = []
      total.value = null
      totalSettled.value = false
      listErrorKey.value = mapErrorKey(error, 'reports.errors.loadFailed')
      clearDetail()
    }
    return false
  }

  if (options.soft) return true

  if (items.value.length === 0) {
    if (nextPageOutOfRange()) return true
    if (selectedId.value) replaceQuery({ id: undefined })
    clearDetail()
    return true
  }
  if (!selectedId.value) {
    replaceQuery({ id: items.value[0]!.id })
  }
  return true

  function nextPageOutOfRange(): boolean {
    if ((total.value ?? 0) <= 0 || page.value <= 1) return false
    const lastPage = Math.max(1, Math.ceil((total.value ?? 0) / LIMIT))
    if (page.value <= lastPage) return false
    replaceQuery({ page: lastPage === 1 ? undefined : String(lastPage), id: undefined })
    return true
  }
}

function retryList(): void {
  void loadList()
}

function retryDetail(): void {
  if (selectedId.value) void loadDetail(selectedId.value)
}

function selectRecord(id: string): void {
  mobileDetail.value = true
  if (selectedId.value !== id) {
    replaceQuery({ id })
  } else if (!detail.value || detailErrorKey.value) {
    void loadDetail(id)
  }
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

function backToList(): void {
  mobileDetail.value = false
}

function goToPage(next: number): void {
  if (next < 1 || next > pageCount.value || next === page.value) return
  mobileDetail.value = false
  replaceQuery({ page: next === 1 ? undefined : String(next), id: undefined })
}

async function refreshRecord(): Promise<void> {
  const id = detail.value?.id
  if (!id || refreshing.value) return
  refreshing.value = true
  try {
    await Promise.allSettled([loadDetail(id, { soft: true }), loadList({ soft: true })])
  } finally {
    refreshing.value = false
  }
}

function statusLabel(status: string): string {
  return t(`reports.status.${status}`)
}

function categoryLabel(category: string): string {
  return t(`reports.category.${category}`)
}

watch(page, () => {
  mobileDetail.value = false
  void loadList()
})

watch(
  selectedId,
  (id) => {
    if (id) void loadDetail(id)
    else clearDetail()
  },
  { immediate: true },
)

onMounted(() => {
  void loadList()
})

onBeforeUnmount(() => {
  listSeq += 1
  clearDetail()
})
</script>

<template>
  <main class="report-ui report-mine">
    <div class="report-shell">
      <header class="report-mine__head">
        <div class="report-mine__intro">
          <p class="report-eyebrow">{{ t('reports.mine.eyebrow') }}</p>
          <SplitText
            class-name="report-mine__title"
            tag="h1"
            :text="t('reports.mine.title')"
            text-align="left"
            :duration="0.52"
            :delay="18"
            stagger-from="start"
          />
          <p class="report-mine__lead">{{ t('reports.mine.subtitle') }}</p>
        </div>
        <!-- <div class="report-mine__summary report-panel">
          <p class="report-eyebrow">{{ t('reports.mine.totalLabel') }}</p>
          <div class="report-mine__total">
            <strong class="report-mono">
              <template v-if="total !== null">
                <CountUp
                  v-if="!totalSettled"
                  :key="`total-${total}`"
                  :to="total"
                  :from="0"
                  :duration="0.55"
                />
                <template v-else>{{ total }}</template>
              </template>
              <template v-else>—</template>
            </strong>
            <span class="report-mine__unit">{{ t('reports.mine.totalUnit') }}</span>
          </div>
          <router-link class="report-btn report-btn--primary report-mine__new" to="/report">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
              <path d="M12 5.5v13M5.5 12h13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
            {{ t('reports.mine.newReport') }}
          </router-link>
        </div> -->
      </header>

      <div
        v-if="showInitialSkeleton"
        class="report-mine__layout"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <span class="report-sr-only">{{ t('reports.mine.loading') }}</span>
        <section class="report-mine__list report-panel">
          <div class="report-skeleton" style="width: 44%; height: 24px"></div>
          <div class="report-mine__skeleton-list">
            <div v-for="n in 5" :key="n" class="report-skeleton report-mine__skeleton-row"></div>
          </div>
        </section>
        <section class="report-mine__detail report-panel">
          <div class="report-mine__detail-loading">
            <div class="report-mine__detail-skeleton-meta">
              <div class="report-skeleton" style="width: 70px; height: 24px"></div>
              <div class="report-skeleton" style="width: 86px; height: 24px"></div>
            </div>
            <div class="report-skeleton" style="width: 38%; height: 28px"></div>
            <div class="report-skeleton" style="width: 100%; height: 86px; margin-top: 6px"></div>
            <div class="report-skeleton" style="width: 100%; height: 150px; margin-top: 6px"></div>
            <div class="report-skeleton" style="width: 100%; height: 96px; margin-top: 6px"></div>
          </div>
        </section>
      </div>

      <section
        v-else-if="listErrorKey"
        class="report-mine__state report-panel"
        role="alert"
        data-test="my-report-list-error"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
          <path d="M12 4.2 21 19.5H3L12 4.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M12 9v5.2M12 16.9v.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
        <p>{{ t(listErrorKey) }}</p>
        <button type="button" class="report-btn report-btn--small" @click="retryList">
          {{ t('reports.common.retry') }}
        </button>
      </section>

      <section
        v-else-if="total === 0 || items.length === 0"
        class="report-mine__empty report-panel"
        data-test="my-report-empty"
      >
        <span class="report-mine__empty-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
            <rect x="4.5" y="3.8" width="15" height="16.8" rx="2.4" stroke="currentColor" stroke-width="1.6" />
            <path d="M8.2 8.6h7.6M8.2 12.2h7.6M8.2 15.8h4.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          </svg>
        </span>
        <h2 class="report-mine__empty-title">{{ t('reports.mine.empty') }}</h2>
        <p class="report-mine__empty-hint">{{ t('reports.mine.emptyHint') }}</p>
        <router-link class="report-btn report-btn--primary" to="/report">
          {{ t('reports.mine.emptyAction') }}
        </router-link>
      </section>

      <div v-else class="report-mine__layout">
        <section
          class="report-mine__list report-panel"
          :class="{ 'is-mobile-hidden': mobileDetail }"
          aria-labelledby="report-mine-list-title"
          :aria-busy="loadingList"
        >
          <div class="report-mine__list-head">
            <div>
              <p class="report-eyebrow" aria-hidden="true">{{ t('reports.mine.listEyebrow') }}</p>
              <h2 id="report-mine-list-title" class="report-section-title">{{ t('reports.mine.listTitle') }}</h2>
            </div>
            <span class="report-mine__list-count report-mono">{{ total }}</span>
          </div>

          <div v-if="loadingList" class="report-mine__skeleton-list" role="status" aria-live="polite">
            <span class="report-sr-only">{{ t('reports.mine.loading') }}</span>
            <div v-for="n in 4" :key="n" class="report-skeleton report-mine__skeleton-row"></div>
          </div>

          <template v-else>
            <ul class="report-mine__records">
              <li v-for="item in items" :key="item.id">
                <GlareHover
                  bare
                  class="report-mine-case-glare"
                  glare-color="color-mix(in srgb, var(--primary-color) 24%, transparent)"
                  :transition-duration="450"
                  play-once
                >
                  <button
                    type="button"
                    class="report-mine-case"
                    :class="{ 'is-active': selectedId === item.id }"
                    :aria-pressed="selectedId === item.id"
                    :aria-label="
                      t('reports.mine.selectAria', {
                        target: item.targetPlayerName,
                        category: categoryLabel(item.category),
                        status: statusLabel(item.status),
                      })
                    "
                    :data-record-id="item.id"
                    @click="selectRecord(item.id)"
                  >
                    <span class="report-mine-case__top">
                      <span class="report-mine-case__target">{{ item.targetPlayerName }}</span>
                      <span class="report-badge" :data-status="item.status">{{ statusLabel(item.status) }}</span>
                    </span>
                    <span class="report-mine-case__meta">
                      <span>{{ categoryLabel(item.category) }}</span>
                      <span aria-hidden="true">·</span>
                      <time class="report-mono" :datetime="new Date(item.createdAt).toISOString()">
                        {{ formatShortTime(item.createdAt, locale) }}
                      </time>
                    </span>
                    <span class="report-mine-case__excerpt">{{ item.description }}</span>
                  </button>
                </GlareHover>
              </li>
            </ul>

            <footer class="report-mine__pager">
              <span class="report-hint">{{ t('reports.mine.listCount', { n: total ?? 0 }) }}</span>
              <div v-if="pageCount > 1" class="report-mine__pager-actions">
                <button
                  type="button"
                  class="report-btn report-btn--small"
                  :disabled="page <= 1 || loadingList"
                  :aria-label="t('reports.mine.prevPage')"
                  @click="goToPage(page - 1)"
                >
                  ←
                </button>
                <span class="report-mono report-mine__page-num">
                  {{ t('reports.mine.pageInfo', { page, pages: pageCount }) }}
                </span>
                <button
                  type="button"
                  class="report-btn report-btn--small"
                  :disabled="page >= pageCount || loadingList"
                  :aria-label="t('reports.mine.nextPage')"
                  @click="goToPage(page + 1)"
                >
                  →
                </button>
              </div>
            </footer>
          </template>
        </section>

        <section
          id="report-mine-detail"
          ref="detailRef"
          class="report-mine__detail report-panel"
          :class="{ 'is-mobile-open': mobileDetail }"
          :aria-label="t('reports.mine.detailAria')"
          :aria-busy="detailLoading || refreshing"
        >
          <button
            v-if="mobileDetail"
            type="button"
            class="report-mine__back"
            data-test="my-report-back"
            @click="backToList"
          >
            <span aria-hidden="true">←</span>
            {{ t('reports.mine.backToList') }}
          </button>

          <div
            v-if="detailLoading && !detail"
            class="report-mine__detail-loading"
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            <span class="report-sr-only">{{ t('reports.mine.detailLoading') }}</span>
            <div class="report-mine__detail-skeleton-meta">
              <div class="report-skeleton" style="width: 70px; height: 24px"></div>
              <div class="report-skeleton" style="width: 86px; height: 24px"></div>
            </div>
            <div class="report-skeleton" style="width: 38%; height: 28px"></div>
            <div class="report-skeleton" style="width: 100%; height: 86px; margin-top: 6px"></div>
            <div class="report-skeleton" style="width: 100%; height: 150px; margin-top: 6px"></div>
            <div class="report-skeleton" style="width: 100%; height: 96px; margin-top: 6px"></div>
          </div>

          <div
            v-else-if="detailErrorKey"
            class="report-mine__detail-state"
            role="alert"
            data-test="my-report-detail-error"
          >
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
              <path d="M12 4.2 21 19.5H3L12 4.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
              <path d="M12 9v5.2M12 16.9v.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
            <p>{{ t(detailErrorKey) }}</p>
            <button type="button" class="report-btn report-btn--small" @click="retryDetail">
              {{ t('reports.common.retry') }}
            </button>
          </div>

          <AnimatedContent
            v-else-if="detail"
            :key="detail.id"
            class-name="report-mine__detail-motion"
            trigger="mount"
            :distance="10"
            :duration="0.34"
            :scale="0.994"
            :blur="2"
            :once="true"
          >
            <MyReportDetail
              :report="detail"
              :previews="previews"
              :preview-failures="previewFailures"
              :refreshing="refreshing"
              @refresh="refreshRecord"
            />
          </AnimatedContent>

          <div v-else class="report-mine__detail-empty">
            <p>{{ t('reports.mine.noSelection') }}</p>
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
.report-mine {
  padding-top: calc(64px + 22px);
}

.report-mine__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin: 4px 0 18px;
}

.report-mine__intro {
  min-width: 0;
}

.report-mine__title {
  margin: 7px 0 0;
  color: var(--report-ink);
  font-size: 32px;
  font-weight: 640;
  letter-spacing: -0.045em;
  line-height: 1.18;
}

.report-mine__lead {
  max-width: 64ch;
  margin: 9px 0 0;
  color: var(--report-muted);
  font-size: 14px;
  line-height: 1.7;
}

.report-mine__summary {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  flex: 0 1 320px;
  padding: 12px 14px 14px;
  box-shadow: none;
}

.report-mine__total {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.report-mine__total strong {
  color: var(--report-ink);
  font-size: 26px;
  font-weight: 620;
  line-height: 1.15;
}

.report-mine__unit {
  color: var(--report-muted);
  font-size: 12px;
}

.report-mine__new {
  width: 100%;
  margin-top: 5px;
}

.report-mine__layout {
  display: grid;
  grid-template-columns: 360px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.report-mine__list {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 16px;
}

.report-mine__list-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.report-mine__list-count {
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

.report-mine__skeleton-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 13px;
}

.report-mine__skeleton-row {
  height: 78px;
  border-radius: 9px;
}

.report-mine__records {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}

.report-mine-case-glare {
  border-radius: 9px;
}

.report-mine-case-glare :deep(.glare-hover__overlay) {
  z-index: 1;
}

.report-mine-case {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 11px 11px 11px 13px;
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

.report-mine-case::before {
  position: absolute;
  top: 9px;
  bottom: 9px;
  left: 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: transparent;
  content: '';
}

.report-mine-case:hover {
  background: var(--report-surface-soft);
}

.report-mine-case.is-active {
  border-color: var(--report-accent-strong);
  background: var(--report-accent-soft);
  box-shadow: inset 0 0 0 1px var(--report-accent-soft);
}

.report-mine-case.is-active::before {
  background: var(--report-accent);
}

.report-mine-case:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--report-accent));
  outline-offset: 2px;
}

.report-mine-case__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.report-mine-case__target {
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 620;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.report-mine-case__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 6px;
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.5;
}

.report-mine-case__excerpt {
  display: -webkit-box;
  overflow: hidden;
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  line-clamp: 1;
}

.report-mine__pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 12px;
  padding-top: 11px;
  border-top: 1px solid var(--report-line);
}

.report-mine__pager-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.report-mine__page-num {
  min-width: 62px;
  color: var(--report-muted);
  font-size: 12px;
  text-align: center;
  white-space: nowrap;
}

.report-mine__detail {
  min-width: 0;
  padding: 22px 24px;
  scroll-margin-top: 76px;
}

.report-mine__detail-motion {
  width: 100%;
}

.report-mine__detail-loading {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.report-mine__detail-skeleton-meta {
  display: flex;
  gap: 8px;
}

.report-mine__back {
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

.report-mine__back:hover {
  background: var(--report-accent-soft);
}

.report-mine__back:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--report-accent));
  outline-offset: 2px;
}

.report-mine__detail-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 260px;
  padding: 24px 16px;
  color: var(--report-muted);
  font-size: 13px;
  text-align: center;
}

.report-mine__detail-empty p {
  margin: 0;
}

.report-mine__detail-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 260px;
  padding: 24px 16px;
  color: var(--report-muted);
  text-align: center;
}

.report-mine__detail-state svg {
  color: var(--report-danger);
}

.report-mine__detail-state p {
  margin: 0;
  color: var(--report-ink);
  font-size: 13px;
}

.report-mine__state,
.report-mine__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 280px;
  padding: 36px 20px;
  color: var(--report-muted);
  text-align: center;
}

.report-mine__state {
  border-color: var(--report-danger-line);
  background: var(--report-danger-soft);
}

.report-mine__state svg {
  color: var(--report-danger);
}

.report-mine__state p {
  margin: 0;
  color: var(--report-ink);
  font-size: 14px;
}

.report-mine__empty {
  gap: 8px;
  box-shadow: none;
}

.report-mine__empty-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  margin-bottom: 4px;
  border: 1px solid var(--report-line);
  border-radius: 14px;
  background: var(--report-surface-soft);
  color: var(--report-accent-ink);
}

.report-mine__empty-title {
  margin: 6px 0 0;
  color: var(--report-ink);
  font-size: 19px;
  font-weight: 640;
  letter-spacing: -0.02em;
  line-height: 1.35;
}

.report-mine__empty-hint {
  max-width: 44ch;
  margin: 0;
  color: var(--report-muted);
  font-size: 13px;
  line-height: 1.7;
}

.report-mine__empty .report-btn {
  margin-top: 8px;
}

@media (max-width: 1080px) {
  .report-mine__layout {
    grid-template-columns: 330px minmax(0, 1fr);
  }
}

@media (max-width: 900px) {
  .report-mine__head {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
  }

  .report-mine__summary {
    flex: 0 1 auto;
    width: min(100%, 360px);
  }

  .report-mine__layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .report-mine__list.is-mobile-hidden {
    display: none;
  }

  .report-mine__detail {
    display: none;
    padding: 18px 16px;
  }

  .report-mine__detail.is-mobile-open {
    display: block;
  }

  .report-mine__back {
    display: inline-flex;
  }
}

@media (max-width: 768px) {
  .report-mine {
    padding-top: calc(56px + 16px);
  }

  .report-mine__title {
    font-size: 28px;
  }

  .report-mine__summary {
    width: 100%;
  }

  .report-mine__list {
    padding: 14px;
  }

  .report-mine-case {
    min-height: 78px;
  }

  .report-mine__pager .report-btn--small {
    min-height: 40px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .report-mine-case {
    transition: none;
  }
}
</style>
