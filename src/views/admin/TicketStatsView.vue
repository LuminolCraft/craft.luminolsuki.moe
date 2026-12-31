<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { errorToResetAt, isAppError } from '@/lib/api'
import {
  TICKET_MODULES,
  formatDateTime,
  getTicketStats,
  ticketErrorKey,
  type TicketModule,
  type TicketStatsView,
} from '@/lib/tickets'

const { t, locale } = useI18n()
const loading = ref(true)
const loadError = ref('')
const moduleFilter = ref<TicketModule | ''>('')
const fromMonth = ref('')
const toMonth = ref('')
const stats = ref<TicketStatsView | null>(null)
let loadSeq = 0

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

function formatNumber(value: number): string {
  return new Intl.NumberFormat(locale.value).format(value)
}

function formatDuration(ms: number | null): string {
  if (ms === null) return t('ticketCenter.stats.noSample')
  if (ms < 1000) return t('ticketCenter.stats.milliseconds', { value: formatNumber(ms) })
  const seconds = ms / 1000
  if (seconds < 60) {
    return t('ticketCenter.stats.seconds', {
      value: new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(seconds),
    })
  }
  const minutes = seconds / 60
  if (minutes < 60) {
    return t('ticketCenter.stats.minutes', {
      value: new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(minutes),
    })
  }
  const hours = minutes / 60
  if (hours < 24) {
    return t('ticketCenter.stats.hours', {
      value: new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(hours),
    })
  }
  return t('ticketCenter.stats.days', {
    value: new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(hours / 24),
  })
}

async function loadStats(): Promise<void> {
  if (fromMonth.value && toMonth.value && fromMonth.value > toMonth.value) {
    loadError.value = t('ticketCenter.stats.monthOrderError')
    return
  }
  const seq = ++loadSeq
  loading.value = true
  loadError.value = ''
  try {
    const result = await getTicketStats({
      ...(moduleFilter.value ? { module: moduleFilter.value } : {}),
      ...(fromMonth.value ? { fromMonth: fromMonth.value } : {}),
      ...(toMonth.value ? { toMonth: toMonth.value } : {}),
    })
    if (seq !== loadSeq) return
    stats.value = result
  } catch (error) {
    if (seq !== loadSeq) return
    stats.value = null
    loadError.value = describeError(error)
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

function resetFilters(): void {
  moduleFilter.value = ''
  fromMonth.value = ''
  toMonth.value = ''
  void loadStats()
}

onMounted(() => void loadStats())
</script>

<template>
  <div class="ticket-stats-page">
    <header class="page-head">
      <h1 class="page-title">{{ t('ticketCenter.stats.title') }}</h1>
      <p class="page-subtitle">{{ t('ticketCenter.stats.subtitle') }}</p>
    </header>

    <form class="ticket-stats__filters" @submit.prevent="loadStats">
      <label>
        <span>{{ t('ticketCenter.filters.module') }}</span>
        <select v-model="moduleFilter" class="input">
          <option value="">{{ t('ticketCenter.filters.allModules') }}</option>
          <option v-for="module in TICKET_MODULES" :key="module" :value="module">
            {{ t(`ticketCenter.module.${module}`) }}
          </option>
        </select>
      </label>
      <label>
        <span>{{ t('ticketCenter.stats.fromMonth') }}</span>
        <input
          v-model="fromMonth"
          class="input"
          type="month"
          :max="toMonth || undefined"
          :aria-label="t('ticketCenter.stats.fromMonth')"
        />
      </label>
      <label>
        <span>{{ t('ticketCenter.stats.toMonth') }}</span>
        <input
          v-model="toMonth"
          class="input"
          type="month"
          :min="fromMonth || undefined"
          :aria-label="t('ticketCenter.stats.toMonth')"
        />
      </label>
      <button type="submit" class="btn" :disabled="loading">
        {{ t('ticketCenter.stats.apply') }}
      </button>
      <button type="button" class="btn ghost" :disabled="loading" @click="resetFilters">
        {{ t('ticketCenter.filters.clear') }}
      </button>
    </form>

    <p v-if="loadError" class="page-error" role="alert">{{ loadError }}</p>
    <div v-if="loading" class="page-loading" role="status">{{ t('ticketCenter.stats.loading') }}</div>

    <template v-else-if="stats">
      <section class="ticket-stats__cards" :aria-label="t('ticketCenter.stats.totalsLabel')">
        <article class="ticket-stats__card">
          <span>{{ t('ticketCenter.stats.createdCount') }}</span>
          <strong>{{ formatNumber(stats.totals.createdCount) }}</strong>
          <small>{{ t('ticketCenter.stats.createdHint') }}</small>
        </article>
        <article class="ticket-stats__card">
          <span>{{ t('ticketCenter.stats.firstResponseCount') }}</span>
          <strong>{{ formatNumber(stats.totals.firstResponseCount) }}</strong>
          <small>
            {{ t('ticketCenter.stats.avgFirstResponse', {
              value: formatDuration(stats.totals.avgFirstResponseMs),
            }) }}
          </small>
        </article>
        <article class="ticket-stats__card">
          <span>{{ t('ticketCenter.stats.closedCount') }}</span>
          <strong>{{ formatNumber(stats.totals.closedCount) }}</strong>
          <small>
            {{ t('ticketCenter.stats.avgResolution', {
              value: formatDuration(stats.totals.avgResolutionMs),
            }) }}
          </small>
        </article>
      </section>

      <p v-if="stats.items.length === 0" class="page-empty">{{ t('ticketCenter.stats.empty') }}</p>
      <div v-else class="table-wrap">
        <table class="data-table ticket-stats__table">
          <thead>
            <tr>
              <th>{{ t('ticketCenter.stats.month') }}</th>
              <th>{{ t('ticketCenter.detail.originalModule') }}</th>
              <th>{{ t('ticketCenter.stats.createdCount') }}</th>
              <th>{{ t('ticketCenter.stats.firstResponseShort') }}</th>
              <th>{{ t('ticketCenter.stats.avgFirstResponseShort') }}</th>
              <th>{{ t('ticketCenter.stats.closedCount') }}</th>
              <th>{{ t('ticketCenter.stats.avgResolutionShort') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in stats.items" :key="`${item.month}-${item.module}`">
              <td class="ticket-stats__mono">{{ item.month }}</td>
              <td>{{ item.moduleLabel }}</td>
              <td>{{ formatNumber(item.createdCount) }}</td>
              <td>{{ formatNumber(item.firstResponseCount) }}</td>
              <td :title="item.avgFirstResponseMs === null ? undefined : `${item.avgFirstResponseMs} ms`">
                {{ formatDuration(item.avgFirstResponseMs) }}
              </td>
              <td>{{ formatNumber(item.closedCount) }}</td>
              <td :title="item.avgResolutionMs === null ? undefined : `${item.avgResolutionMs} ms`">
                {{ formatDuration(item.avgResolutionMs) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p class="ticket-stats__note">{{ t('ticketCenter.stats.scopeNote') }}</p>
      <p v-if="stats.items.length" class="ticket-stats__generated">
        {{ t('ticketCenter.stats.loadedAt', { time: formatDateTime(Date.now(), locale) }) }}
      </p>
    </template>
  </div>
</template>

<style scoped>
@import './admin-shared.css';

.ticket-stats__filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.75rem;
  margin-bottom: 1.4rem;
}

.ticket-stats__filters label {
  display: grid;
  gap: 0.3rem;
  min-width: 0;
  color: var(--text-secondary);
  font-size: 0.78rem;
}

.ticket-stats__filters .input {
  min-height: 2.4rem;
  min-width: 9rem;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: var(--card-bg);
  color: var(--text-color);
  padding: 0 0.65rem;
  font: 400 0.85rem var(--font-primary);
}

.ticket-stats__cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.9rem;
  margin-bottom: 1.2rem;
}

.ticket-stats__card {
  display: grid;
  gap: 0.35rem;
  padding: 1rem;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: var(--card-bg);
}

.ticket-stats__card span {
  color: var(--text-secondary);
  font-size: 0.78rem;
}

.ticket-stats__card strong {
  color: var(--text-color);
  font-size: 1.8rem;
  font-weight: 650;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.ticket-stats__card small {
  color: var(--text-secondary);
  font-size: 0.78rem;
  line-height: 1.45;
}

.ticket-stats__mono {
  font-family: var(--font-mono, var(--font-primary));
  white-space: nowrap;
}

.ticket-stats__note,
.ticket-stats__generated {
  margin: 0.9rem 0 0;
  color: var(--text-secondary);
  font-size: 0.8rem;
  line-height: 1.6;
}

.ticket-stats__generated {
  margin-top: 0.35rem;
  font-family: var(--font-mono, var(--font-primary));
  font-size: 0.74rem;
}

@media (max-width: 760px) {
  .ticket-stats__cards {
    grid-template-columns: 1fr;
  }

  .ticket-stats__filters label,
  .ticket-stats__filters .input {
    width: 100%;
  }
}

/* ---------- 控制台视觉统一 ---------- */
.ticket-stats-page .ticket-stats__filters {
  gap: 10px;
  margin-bottom: 16px;
}

.ticket-stats-page .ticket-stats__filters label {
  gap: 5px;
  color: var(--admin-muted, var(--text-secondary));
  font-size: 12px;
  font-weight: 560;
}

.ticket-stats-page .ticket-stats__filters .input {
  min-height: 40px;
  min-width: 10rem;
  padding: 0 11px;
  border-color: var(--admin-line-strong, var(--border-color));
  border-radius: 9px;
  background: var(--admin-surface-solid, var(--card-bg));
  color: var(--admin-ink, var(--text-color));
  font-size: 13.5px;
}

.ticket-stats-page .ticket-stats__filters .btn {
  min-height: 40px;
}

.ticket-stats-page .ticket-stats__cards {
  gap: 12px;
  margin-bottom: 16px;
}

.ticket-stats-page .ticket-stats__card {
  gap: 5px;
  padding: 16px 18px;
  border: 1px solid var(--admin-line, var(--border-color));
  border-radius: var(--admin-radius, 12px);
  background: var(--admin-surface, var(--card-bg));
  box-shadow: var(--admin-shadow, none);
}

.ticket-stats-page .ticket-stats__card span {
  color: var(--admin-muted, var(--text-secondary));
  font-size: 12px;
}

.ticket-stats-page .ticket-stats__card strong {
  color: var(--admin-ink, var(--text-color));
  font-size: 28px;
  font-weight: 640;
  letter-spacing: -0.03em;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.ticket-stats-page .ticket-stats__card small {
  color: var(--admin-muted, var(--text-secondary));
  font-size: 12px;
  line-height: 1.6;
}

.ticket-stats-page .ticket-stats__note,
.ticket-stats-page .ticket-stats__generated {
  color: var(--admin-muted, var(--text-secondary));
  font-size: 12px;
  line-height: 1.7;
}

.ticket-stats-page .ticket-stats__generated {
  font-family: var(--admin-mono, var(--font-mono, monospace));
  font-size: 11.5px;
}
</style>
