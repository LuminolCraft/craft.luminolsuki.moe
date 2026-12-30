<!--
  NotificationsView —— 通知中心（收件箱式）

  左列是通知列表，右列是全文阅读区：点条目只切换右侧内容，不再直接跳转。
  之前每个条目整块是「跳到 link」的按钮，公告较长时用户在列表里只能看到两行摘要，
  点一下就被带走，等于看不到全文。现在 link 只在阅读区底部作为明确的次要动作出现。

  移动端（≤900）阅读区变成从底部升起的全屏面板，带返回按钮。
  入口支持 /notifications?id=<id>（铃铛点击跳这里并直接展开该条）。
-->
<template>
  <div class="notif-page">
    <header class="page-head">
      <div class="page-head-row">
        <div>
          <h1 class="page-title">{{ t('notification.center.title') }}</h1>
          <p class="page-subtitle">{{ t('notification.center.subtitle') }}</p>
        </div>
        <button
          type="button"
          class="btn ghost"
          :disabled="markingAll || store.unreadCount === 0"
          @click="onMarkAllRead"
        >
          {{ t('notification.center.markAllRead') }}
        </button>
      </div>
    </header>

    <div v-if="store.listLoading && !store.list.length" class="page-loading">
      {{ t('notification.center.loading') }}
    </div>

    <template v-else>
      <p v-if="!store.list.length" class="page-empty">{{ t('notification.center.empty') }}</p>

      <div v-else class="inbox">
        <!-- 列表 -->
        <ul class="inbox-list">
          <li
            v-for="n in store.list"
            :key="n.id"
            class="inbox-row"
            :class="{ unread: !n.readAt, active: n.id === activeId }"
          >
            <button type="button" class="inbox-item" @click="select(n, true)">
              <span class="inbox-meta">
                <span class="inbox-type" :data-type="n.type">{{ typeLabel(n.type) }}</span>
                <span
                  v-if="!n.readAt"
                  class="unread-dot"
                  :title="t('notification.center.markRead')"
                />
                <span class="inbox-time">{{ formatTime(n.createdAt) }}</span>
              </span>
              <span class="inbox-title">{{ n.title }}</span>
              <span v-if="n.body" class="inbox-snippet">{{ n.body }}</span>
            </button>
          </li>
        </ul>

        <!-- 阅读区：桌面右栏 / 移动端全屏面板 -->
        <article class="inbox-detail" :class="{ 'is-open': !!active }">
          <template v-if="active">
            <div class="detail-scroll">
              <header class="detail-head">
                <button
                  type="button"
                  class="detail-back"
                  :aria-label="t('notification.center.back')"
                  @click="closeDetail"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 6l-6 6 6 6" />
                  </svg>
                </button>
                <span class="inbox-type" :data-type="active.type">{{
                  typeLabel(active.type)
                }}</span>
                <time class="detail-time" :datetime="isoTime(active.createdAt)">{{
                  fullTime(active.createdAt)
                }}</time>
              </header>

              <h2 class="detail-title">{{ active.title }}</h2>

              <div v-if="active.body" class="detail-body">{{ active.body }}</div>
              <p v-else class="detail-empty">{{ t('notification.center.emptyBody') }}</p>
            </div>

            <footer v-if="active.link && isInternalPath(active.link)" class="detail-foot">
              <RouterLink class="detail-link-btn" :to="active.link">
                {{ t('notification.center.openLink') }}
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 6l6 6-6 6" />
                </svg>
              </RouterLink>
              <span class="detail-link-path">{{ active.link }}</span>
            </footer>
          </template>

          <div v-else class="detail-placeholder">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M8 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm1 4h6M9 12h6M9 16h4"
              />
            </svg>
            <p>{{ t('notification.center.selectHint') }}</p>
          </div>
        </article>
      </div>

      <!-- 分页器：mirror 既有列表页（admin/UsersView）prev/next 模式 -->
      <div v-if="hasMore || page > 1" class="pager">
        <button
          type="button"
          class="pager-btn"
          :disabled="page <= 1 || store.listLoading"
          @click="go(page - 1)"
        >
          {{ t('notification.center.prev') }}
        </button>
        <span class="pager-label">{{ t('notification.center.pageOf', { page }) }}</span>
        <button
          type="button"
          class="pager-btn"
          :disabled="!hasMore || store.listLoading"
          @click="go(page + 1)"
        >
          {{ t('notification.center.next') }}
        </button>
      </div>
    </template>

    <p v-if="store.listError" class="page-error" role="alert">
      {{ t('notification.center.error') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useNotificationsStore } from '@/stores/notifications'
import { isInternalPath } from '@/utils/internalPath'
import type { NotificationItem } from '@/types/notification'
import { useGsap } from '@/composables/useGsap'

/**
 * 通知中心：收件箱（列表 + 全文阅读区）。
 * 网络逻辑全部在 notifications store，本页只做选择、已读回执与分页。
 */
const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const store = useNotificationsStore()
const { create, reduceMotion } = useGsap()

const LIMIT = 20
const page = ref(1)
const markingAll = ref(false)
const activeId = ref<string | null>(null)

const active = computed(() => store.list.find((n) => n.id === activeId.value) ?? null)
const hasMore = computed(() => page.value * LIMIT < store.total)

function typeLabel(type: NotificationItem['type']): string {
  if (type === 'ticket') return t('notification.center.type.ticket')
  return type === 'warning'
    ? t('notification.center.type.warning')
    : t('notification.center.type.announcement')
}

/** 相对时间（刚刚/N 分钟前/N 小时前/N 天前），超过 7 天回退本地日期 */
function formatTime(ts?: number | null): string {
  if (!ts) return ''
  const diff = Date.now() - ts
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (diff < minute) return t('notification.time.justNow')
  if (diff < hour) return t('notification.time.minutesAgo', { n: Math.floor(diff / minute) })
  if (diff < day) return t('notification.time.hoursAgo', { n: Math.floor(diff / hour) })
  if (diff < 7 * day) return t('notification.time.daysAgo', { n: Math.floor(diff / day) })
  return new Date(ts).toLocaleDateString()
}

/** 阅读区用绝对时间：相对时间在两栏里没有「刚刚」的语境 */
function fullTime(ts?: number | null): string {
  if (!ts) return ''
  return new Date(ts).toLocaleString(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function isoTime(ts?: number | null): string | undefined {
  return ts ? new Date(ts).toISOString() : undefined
}

/** 选中一条：只切阅读区；用户主动点才写已读回执 */
function select(n: NotificationItem, mark: boolean) {
  activeId.value = n.id
  if (mark && !n.readAt && store.list.some((x) => x.id === n.id)) {
    store.markRead(n.id).catch(() => {})
    void router.replace({ query: { ...route.query, id: n.id } })
    return
  }
  if (route.query.id !== n.id) void router.replace({ query: { ...route.query, id: n.id } })
}

function closeDetail() {
  activeId.value = null
  const q = { ...route.query }
  delete q.id
  void router.replace({ query: q })
}

async function go(nextPage: number) {
  try {
    await store.fetchList(nextPage, LIMIT)
    page.value = nextPage
    // 翻页后保留选择（同一条仍在新页里就继续展开）
    if (activeId.value && !store.list.some((n) => n.id === activeId.value)) activeId.value = null
  } catch {
    /* 错误态由 store.listError 驱动展示 */
  }
}

async function onMarkAllRead() {
  if (markingAll.value) return
  markingAll.value = true
  try {
    await store.markAllRead()
  } catch {
    /* 保持未读状态，可重试 */
  } finally {
    markingAll.value = false
  }
}

/** 深链：/notifications?id=xxx（铃铛点击跳进来） */
function applyQueryId() {
  const id = route.query.id
  if (typeof id === 'string' && id) {
    if (store.list.some((n) => n.id === id)) activeId.value = id
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && activeId.value) closeDetail()
}

watch(() => route.query.id, applyQueryId)

onMounted(() => {
  create((g) => {
    if (reduceMotion()) return
    g.from('.notif-page > *', {
      autoAlpha: 0,
      y: 16,
      duration: 0.5,
      ease: 'power3.out',
      stagger: 0.06,
      clearProps: 'all',
    })
  })
  window.addEventListener('keydown', onKeydown)
  void go(1).then(() => {
    if (route.query.id) {
      applyQueryId()
      return
    }
    // 桌面默认展开最新一条：进来就能读到公告，但不改已读状态。
    // 移动端阅读区是全屏面板，自动展开会把列表整个盖住，只在用户点击时打开。
    const first = store.list[0]
    if (first && window.matchMedia('(min-width: 901px)').matches) activeId.value = first.id
  })
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.notif-page {
  max-width: 72rem;
  margin: 0 auto;
  /* 顶部余量覆盖固定导航（64px），mirror Archive 等独立页的大间距习惯 */
  padding: var(--space-24, 6rem) var(--space-4, 1rem) var(--space-20, 5rem);
}

.page-head {
  margin-bottom: 1.4rem;
}

.page-head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.page-title {
  font-size: clamp(1.4rem, 3vw, 1.8rem);
  font-weight: 700;
  letter-spacing: -0.8px;
  color: var(--text-color);
  margin: 0 0 0.4rem;
}

.page-subtitle {
  font-size: 0.9rem;
  color: var(--text-secondary);
  margin: 0;
}

.page-loading,
.page-empty {
  font-size: 0.9rem;
  color: var(--text-secondary);
  padding: 1.2rem 0;
}

.page-error {
  margin-top: 1.2rem;
  padding: 0.75rem 0.9rem;
  border-left: 2px solid var(--error-color, #e5484d);
  background: color-mix(in srgb, var(--error-color, #e5484d) 6%, transparent);
  font-size: 0.85rem;
  color: var(--error-color, #e5484d);
}

/* ---------- 收件箱：左列表 + 右阅读区 ---------- */
.inbox {
  display: grid;
  grid-template-columns: minmax(0, 21rem) minmax(0, 1fr);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  overflow: hidden;
  background: var(--background-color);
  min-height: 32rem;
}

.inbox-list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-right: 1px solid var(--border-color);
  overflow-y: auto;
  max-height: min(72dvh, 44rem);
}

.inbox-row + .inbox-row {
  border-top: 1px solid color-mix(in srgb, var(--border-color) 55%, transparent);
}

.inbox-row.unread {
  box-shadow: inset 3px 0 0 var(--primary-color);
}

.inbox-row.active {
  background: color-mix(in srgb, var(--primary-color) 9%, transparent);
}

.inbox-item {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  width: 100%;
  padding: 0.85rem 1rem;
  background: none;
  border: none;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.inbox-item:hover {
  background: color-mix(in srgb, var(--text-color) 5%, transparent);
}

.inbox-item:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--primary-color));
  outline-offset: -2px;
}

.inbox-meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.inbox-type {
  flex-shrink: 0;
  padding: 0.05rem 0.45rem;
  border-radius: 5px;
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--primary-color);
  border: 1px solid color-mix(in srgb, var(--primary-color) 35%, transparent);
}

.inbox-type[data-type='warning'] {
  color: var(--error-color, #e5484d);
  border-color: color-mix(in srgb, var(--error-color, #e5484d) 35%, transparent);
}

.unread-dot {
  flex-shrink: 0;
  width: 7px;
  height: 7px;
  border-radius: 99px;
  background: var(--primary-color);
}

.inbox-time {
  margin-left: auto;
  flex-shrink: 0;
  font-size: 0.72rem;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}

.inbox-title {
  font-size: 0.92rem;
  line-height: 1.45;
  color: var(--text-color);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.inbox-row.unread .inbox-title {
  font-weight: 700;
}

.inbox-snippet {
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* ---------- 阅读区 ---------- */
.inbox-detail {
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  max-height: min(72dvh, 44rem);
}

/* 正文自己滚，跳转按钮固定在底部：长公告也不会把动作挤出视野 */
.detail-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 1.5rem 1.8rem 1.4rem;
  /* 常驻细滚动条：长公告要让人一眼看出下面还有内容 */
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--text-color) 22%, transparent) transparent;
}
.detail-scroll::-webkit-scrollbar {
  width: 8px;
}
.detail-scroll::-webkit-scrollbar-thumb {
  border-radius: 99px;
  background: color-mix(in srgb, var(--text-color) 20%, transparent);
}
.detail-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.detail-head {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 0.9rem;
}

.detail-back {
  display: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  margin-left: -0.5rem;
  padding: 0;
  background: none;
  border: none;
  border-radius: 8px;
  color: var(--text-color);
  cursor: pointer;
}

.detail-back svg {
  width: 20px;
  height: 20px;
}

.detail-back:hover {
  background: color-mix(in srgb, var(--text-color) 6%, transparent);
}

.detail-time {
  margin-left: auto;
  font-size: 0.76rem;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}

.detail-title {
  margin: 0 0 1.1rem;
  font-size: clamp(1.15rem, 2vw, 1.45rem);
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: -0.3px;
  color: var(--text-color);
}

/* 正文按用户输入的换行原样渲染（公告多是多段落），不注入 HTML */
.detail-body {
  font-size: 0.92rem;
  line-height: 1.85;
  color: color-mix(in srgb, var(--text-color) 88%, transparent);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.detail-empty {
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.detail-foot {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  flex-wrap: wrap;
  padding: 0.9rem 1.8rem;
  border-top: 1px solid var(--border-color);
  background: var(--background-color);
}

.detail-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 38px;
  padding: 0 1rem;
  border-radius: 8px;
  background: var(--primary-color);
  color: #fff;
  font-size: 0.85rem;
  font-weight: 600;
  text-decoration: none;
  transition:
    translate 0.15s ease,
    opacity 0.15s ease;
}

.detail-link-btn svg {
  width: 16px;
  height: 16px;
}

.detail-link-btn:hover {
  translate: 0 -1px;
}

.detail-link-path {
  font-size: 0.76rem;
  color: var(--text-secondary);
  font-family: var(--font-mono, monospace);
  overflow-wrap: anywhere;
}

.detail-placeholder {
  height: 100%;
  min-height: 20rem;
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  color: var(--text-secondary);
  font-size: 0.88rem;
}

.detail-placeholder svg {
  width: 34px;
  height: 34px;
  opacity: 0.5;
}

.detail-placeholder p {
  margin: 0;
}

/* ---------- 分页（mirror admin-shared.css） ---------- */
.pager {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-top: 1.2rem;
}

.pager-btn {
  padding: 0.45rem 1rem;
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-color);
  font-size: 0.85rem;
  cursor: pointer;
  transition: border-color 0.15s ease;
}

.pager-btn:hover:not(:disabled) {
  border-color: var(--primary-color);
}

.pager-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.pager-label {
  font-size: 0.82rem;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}

/* ---------- 按钮（mirror admin-shared.css .btn） ---------- */
.btn {
  padding: 0.5rem 1.1rem;
  background: var(--primary-color);
  border: none;
  border-radius: 6px;
  color: #fff;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    translate 0.15s ease,
    opacity 0.15s ease;
}

.btn:hover:not(:disabled) {
  translate: 0 -1px;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn.ghost {
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-color);
}

/* ---------- 移动端：列表单列，阅读区升为全屏面板 ---------- */
@media (max-width: 900px) {
  .notif-page {
    padding-top: 5rem;
  }

  .inbox {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }

  .inbox-list {
    border-right: none;
    max-height: none;
    overflow: visible;
  }

  .inbox-detail {
    position: fixed;
    inset: 0;
    z-index: 1300;
    max-height: none;
    background: var(--background-color);
    transform: translateY(100%);
    visibility: hidden;
    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
    overscroll-behavior: contain;
  }

  .detail-scroll {
    padding: calc(64px + 1rem) 1.15rem 1.4rem;
  }

  .detail-foot {
    padding: 0.9rem 1.15rem calc(0.9rem + env(safe-area-inset-bottom, 0px));
  }

  .inbox-detail.is-open {
    transform: none;
    visibility: visible;
  }

  .detail-back {
    display: inline-flex;
  }

  .detail-title {
    font-size: 1.2rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .inbox-detail {
    transition: none;
  }
}
</style>
