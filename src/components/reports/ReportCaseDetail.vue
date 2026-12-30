<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ReportEvidenceGallery from './ReportEvidenceGallery.vue'
import ReportResolutionForm from './ReportResolutionForm.vue'
import { isAdminReport, type ReportCaseView } from './report-types'
import type { ReportVerdict, ResolveReportInput } from '@/types/nexus'

const props = withDefaults(
  defineProps<{
    report: ReportCaseView
    canResolve: boolean
    previews: Record<string, string>
    previewFailures: Record<string, boolean>
    myVote: ReportVerdict | null
    voting: boolean
    resolving: boolean
    resolveDone: boolean
    resolveError?: string
  }>(),
  { resolveError: '' },
)

const emit = defineEmits<{
  vote: [verdict: ReportVerdict]
  resolve: [payload: ResolveReportInput]
}>()

const voteNote = defineModel<string>('voteNote', { default: '' })
const { t, locale } = useI18n()

const adminReport = computed(() => (isAdminReport(props.report) ? props.report : null))
const isPending = computed(() => props.report.status === 'pending')
const createdLabel = computed(() => formatTime(props.report.createdAt))
const resolvedLabel = computed(() => (props.report.resolvedAt ? formatTime(props.report.resolvedAt) : ''))
const violationPercent = computed(() => {
  const { violation, noViolation } = props.report.voteTally
  const total = violation + noViolation
  return total === 0 ? 0 : (violation / total) * 100
})
const voteHint = computed(() => {
  if (props.voting) return t('community.reports.vote.saving')
  if (props.myVote) {
    return t('community.reports.vote.current', { verdict: verdictLabel(props.myVote) })
  }
  return t('community.reports.vote.advisory')
})

function formatTime(ms: number): string {
  const lang = locale.value.toLowerCase().startsWith('en') ? 'en-US' : 'zh-CN'
  return new Intl.DateTimeFormat(lang, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ms)
}

function verdictLabel(verdict: ReportVerdict): string {
  return t(`community.reports.verdict.${verdict}`)
}
</script>

<template>
  <article
    class="report-case"
    :aria-labelledby="`report-case-title-${props.report.id}`"
    data-test="case-detail"
    :data-status="props.report.status"
  >
    <header class="report-case__head">
      <div class="report-case__meta">
        <span class="report-chip">{{ t(`reports.category.${props.report.category}`) }}</span>
        <span class="report-badge" :data-status="props.report.status">
          {{ t(`reports.status.${props.report.status}`) }}
        </span>
        <span class="report-mono report-case__id">{{ props.report.id }}</span>
      </div>
      <div class="report-case__title-row">
        <h2 :id="`report-case-title-${props.report.id}`" class="report-case__title">
          {{ props.report.targetPlayerName }}
        </h2>
        <time class="report-case__time" :datetime="new Date(props.report.createdAt).toISOString()">
          {{ createdLabel }}
        </time>
      </div>
      <p class="report-case__reporter">
        {{ t('community.reports.detail.reporter') }}
        <strong>{{ props.report.reporterUsername }}</strong>
        <span v-if="props.report.reporterAccountDeleted" class="report-case__deleted">
          {{ t('community.reports.detail.deletedReporter') }}
        </span>
      </p>
    </header>

    <section class="report-case__section" aria-labelledby="report-case-description-title">
      <h3 id="report-case-description-title" class="report-case__label">
        {{ t('community.reports.detail.description') }}
      </h3>
      <p class="report-case__description">{{ props.report.description }}</p>
      <p
        v-if="props.report.linkUrl"
        class="report-case__legacy-link"
        data-test="case-legacy-link"
        role="note"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
          <path
            d="M10.2 13.8a4.2 4.2 0 0 0 5.9 0l2.4-2.4a4.2 4.2 0 0 0-5.9-5.9l-1 1M13.8 10.2a4.2 4.2 0 0 0-5.9 0l-2.4 2.4a4.2 4.2 0 0 0 5.9 5.9l1-1M4.5 4.5l15 15"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <span>{{ t('community.reports.detail.legacyLinkDisabled') }}</span>
      </p>
    </section>

    <section class="report-case__section" aria-labelledby="report-case-evidence-title">
      <div class="report-case__section-head">
        <h3 id="report-case-evidence-title" class="report-case__label">
          {{ t('community.reports.detail.evidence', { n: props.report.evidence.length }) }}
        </h3>
        <span v-if="props.report.evidence.length" class="report-hint">
          {{ t('community.reports.detail.evidenceHint') }}
        </span>
      </div>
      <ReportEvidenceGallery
        :evidence="props.report.evidence"
        :previews="props.previews"
        :preview-failures="props.previewFailures"
      />
    </section>

    <section v-if="adminReport" class="report-case__admin" aria-label="管理员字段">
      <div class="report-case__admin-head">
        <span class="report-badge report-badge--plain report-badge--accent">
          {{ t('community.reports.adminOnly') }}
        </span>
      </div>
      <dl class="report-case__admin-grid">
        <div>
          <dt>{{ t('community.reports.detail.targetAccount') }}</dt>
          <dd class="report-mono">{{ adminReport.targetMinecraftAccountId ?? t('community.reports.detail.unlinked') }}</dd>
        </div>
        <div>
          <dt>{{ t('community.reports.detail.targetUuid') }}</dt>
          <dd class="report-mono report-case__uuid">
            {{ adminReport.targetMinecraftUuid ?? t('community.reports.detail.unlinked') }}
          </dd>
        </div>
        <div class="report-case__admin-wide">
          <dt>{{ t('community.reports.detail.internalNote') }}</dt>
          <dd>{{ adminReport.resolutionNote ?? t('community.reports.detail.noInternalNote') }}</dd>
        </div>
        <div v-if="adminReport.resolvedBy" class="report-case__admin-wide">
          <dt>{{ t('community.reports.detail.resolvedBy') }}</dt>
          <dd>
            <span class="report-mono">{{ adminReport.resolvedBy }}</span>
            <span v-if="resolvedLabel"> · {{ resolvedLabel }}</span>
          </dd>
        </div>
      </dl>
    </section>

    <section class="report-case__section report-case__vote" aria-labelledby="report-case-vote-title" :aria-busy="props.voting">
      <div class="report-case__section-head">
        <h3 id="report-case-vote-title" class="report-case__label">{{ t('community.reports.vote.title') }}</h3>
        <span class="report-hint">{{ t('community.reports.vote.advisoryShort') }}</span>
      </div>
      <div class="report-case__tally">
        <div class="report-case__tally-labels">
          <span>
            <i class="report-case__tally-dot report-case__tally-dot--violation" aria-hidden="true"></i>
            {{ t('community.reports.vote.violation') }}
            <strong class="report-mono">{{ props.report.voteTally.violation }}</strong>
          </span>
          <span>
            <i class="report-case__tally-dot report-case__tally-dot--none" aria-hidden="true"></i>
            {{ t('community.reports.vote.noViolation') }}
            <strong class="report-mono">{{ props.report.voteTally.noViolation }}</strong>
          </span>
        </div>
        <div
          class="report-case__tally-bar"
          role="img"
          :aria-label="
            t('community.reports.vote.tallyLabel', {
              violation: props.report.voteTally.violation,
              noViolation: props.report.voteTally.noViolation,
            })
          "
        >
          <span
            class="report-case__tally-fill report-case__tally-fill--violation"
            :style="{ width: `${violationPercent}%` }"
          ></span>
          <span class="report-case__tally-fill report-case__tally-fill--none"></span>
        </div>
      </div>

      <template v-if="isPending">
        <label class="report-field">
          <span class="report-label">{{ t('community.reports.vote.noteLabel') }}</span>
          <input
            v-model="voteNote"
            class="report-input"
            type="text"
            maxlength="200"
            :disabled="props.voting"
            :placeholder="t('community.reports.vote.notePlaceholder')"
            :aria-label="t('community.reports.vote.noteLabel')"
          />
        </label>
        <div class="report-case__vote-actions">
          <button
            type="button"
            class="report-btn report-case__vote-btn"
            :class="{ 'is-selected': props.myVote === 'violation' }"
            :aria-pressed="props.myVote === 'violation'"
            :disabled="props.voting"
            data-vote="violation"
            @click="emit('vote', 'violation')"
          >
            {{
              props.myVote === 'violation'
                ? t('community.reports.vote.changeViolation')
                : t('community.reports.vote.violation')
            }}
          </button>
          <button
            type="button"
            class="report-btn report-case__vote-btn"
            :class="{ 'is-selected': props.myVote === 'no_violation' }"
            :aria-pressed="props.myVote === 'no_violation'"
            :disabled="props.voting"
            data-vote="no_violation"
            @click="emit('vote', 'no_violation')"
          >
            {{
              props.myVote === 'no_violation'
                ? t('community.reports.vote.changeNoViolation')
                : t('community.reports.vote.noViolation')
            }}
          </button>
        </div>
        <p class="report-hint" aria-live="polite">{{ voteHint }}</p>
      </template>
      <p v-else class="report-hint">{{ t('community.reports.vote.closed') }}</p>
    </section>

    <section
      v-if="adminReport && adminReport.votes.length > 0"
      class="report-case__section report-case__vote-detail"
      aria-labelledby="report-case-votes-title"
    >
      <div class="report-case__section-head">
        <h3 id="report-case-votes-title" class="report-case__label">
          {{ t('community.reports.vote.details') }}
        </h3>
        <span class="report-badge report-badge--plain">{{ t('community.reports.adminOnly') }}</span>
      </div>
      <ul class="report-case__vote-list">
        <li v-for="item in adminReport.votes" :key="`${item.voterUsername}-${item.updatedAt}`">
          <div class="report-case__vote-list-head">
            <strong class="report-mono">
              {{ item.voterUsername }}
              <small v-if="item.voterDeleted" class="report-case__vote-deleted">
                {{ t('community.reports.deletedAccount') }}
              </small>
            </strong>
            <span class="report-case__verdict" :data-verdict="item.verdict">
              {{ verdictLabel(item.verdict) }}
            </span>
          </div>
          <p v-if="item.note" class="report-case__vote-note">{{ item.note }}</p>
        </li>
      </ul>
    </section>

    <section
      v-if="!isPending"
      class="report-case__section report-case__outcome"
      aria-labelledby="report-case-outcome-title"
    >
      <h3 id="report-case-outcome-title" class="report-case__label">
        {{ t('community.reports.detail.outcome') }}
      </h3>
      <p v-if="props.report.resolutionMessage" class="report-case__outcome-message">
        {{ props.report.resolutionMessage }}
      </p>
      <p v-else class="report-hint">{{ t('community.reports.detail.noReporterMessage') }}</p>
      <p v-if="adminReport" class="report-case__outcome-internal">
        {{ t('community.reports.detail.internalNote') }}：{{ adminReport.resolutionNote ?? '—' }}
        <template v-if="adminReport.resolvedBy"> · {{ adminReport.resolvedBy }}</template>
      </p>
    </section>

    <template v-else>
      <ReportResolutionForm
        v-if="adminReport && props.canResolve"
        :report="adminReport"
        :resolving="props.resolving"
        :done="props.resolveDone"
        :error-text="props.resolveError"
        @resolve="emit('resolve', $event)"
      />
      <p v-else-if="!props.canResolve" class="report-notice report-notice--warn report-case__staff-limit">
        {{ t('community.reports.staffLimit') }}
      </p>
    </template>
  </article>
</template>

<style scoped>
.report-case {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.report-case__head {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.report-case__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}

.report-case__id {
  margin-left: auto;
  color: var(--report-muted);
  font-size: 11px;
  letter-spacing: 0.02em;
}

.report-case__title-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.report-case__title {
  margin: 0;
  color: var(--report-ink);
  font-size: 24px;
  font-weight: 640;
  letter-spacing: -0.035em;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.report-case__time {
  flex: 0 0 auto;
  color: var(--report-muted);
  font-size: 12px;
}

.report-case__reporter {
  margin: 0;
  color: var(--report-muted);
  font-size: 13px;
}

.report-case__reporter strong {
  color: var(--report-ink);
  font-weight: 580;
}

.report-case__deleted {
  margin-left: 5px;
  color: var(--report-warn);
}

.report-case__section {
  min-width: 0;
  padding-top: 15px;
  border-top: 1px solid var(--report-line);
}

.report-case__section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 9px;
}

.report-case__label {
  margin: 0 0 8px;
  color: var(--report-ink);
  font-size: 13px;
  font-weight: 620;
  line-height: 1.4;
}

.report-case__section-head .report-case__label {
  margin-bottom: 0;
}

.report-case__description {
  margin: 0;
  color: var(--report-ink);
  font-size: 14px;
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.report-case__legacy-link {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 10px 0 0;
  padding: 8px 10px;
  border: 1px dashed var(--report-line-strong);
  border-radius: 8px;
  background: var(--report-surface-soft);
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.65;
}

.report-case__legacy-link svg {
  flex: 0 0 auto;
  margin-top: 2px;
}

.report-case__admin {
  padding: 12px;
  border: 1px dashed var(--report-accent-strong);
  border-radius: 10px;
  background: color-mix(in srgb, var(--report-accent-soft) 58%, transparent);
}

.report-case__admin-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 9px;
}

.report-case__admin-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 14px;
  margin: 0;
}

.report-case__admin-grid > div {
  min-width: 0;
}

.report-case__admin-wide {
  grid-column: 1 / -1;
}

.report-case__admin-grid dt {
  margin-bottom: 2px;
  color: var(--report-muted);
  font-size: 11px;
}

.report-case__admin-grid dd {
  margin: 0;
  color: var(--report-ink);
  font-size: 13px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.report-case__uuid {
  font-size: 11px !important;
  word-break: break-all;
}

.report-case__tally {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 12px;
}

.report-case__tally-labels {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--report-muted);
  font-size: 12px;
}

.report-case__tally-labels span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.report-case__tally-labels strong {
  color: var(--report-ink);
  font-weight: 600;
}

.report-case__tally-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.report-case__tally-dot--violation {
  background: var(--report-accent);
}

.report-case__tally-dot--none {
  background: var(--report-neutral);
}

.report-case__tally-bar {
  display: flex;
  height: 5px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--report-neutral) 22%, transparent);
}

.report-case__tally-fill {
  display: block;
  height: 100%;
  transition: width 220ms ease;
}

.report-case__tally-fill--violation {
  background: var(--report-accent);
}

.report-case__tally-fill--none {
  flex: 1 1 auto;
  background: color-mix(in srgb, var(--report-neutral) 55%, transparent);
}

.report-case__vote-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 10px 0 8px;
}

.report-case__vote-btn {
  min-height: 40px;
  white-space: normal;
  line-height: 1.3;
  text-align: center;
}

.report-case__vote-btn.is-selected {
  border-color: var(--report-accent);
  background: var(--report-accent-soft);
  color: var(--report-accent-ink);
  box-shadow: inset 0 0 0 1px var(--report-accent);
}

.report-case__vote-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.report-case__vote-list li {
  padding: 8px 10px;
  border: 1px solid var(--report-line);
  border-radius: var(--report-radius-sm);
  background: var(--report-surface-soft);
}

.report-case__vote-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}

.report-case__vote-deleted {
  margin-left: 5px;
  color: var(--report-muted);
  font-weight: 400;
}

.report-case__verdict {
  color: var(--report-positive);
  font-weight: 600;
}

.report-case__verdict[data-verdict='violation'] {
  color: var(--report-danger);
}

.report-case__vote-note {
  margin: 5px 0 0;
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.report-case__outcome-message {
  margin: 0;
  padding: 11px 12px;
  border: 1px solid var(--report-line);
  border-radius: var(--report-radius-sm);
  background: var(--report-surface-soft);
  color: var(--report-ink);
  font-size: 14px;
  line-height: 1.65;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.report-case__outcome-internal {
  margin: 9px 0 0;
  color: var(--report-muted);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.report-case__staff-limit {
  margin-top: 4px;
}

@media (max-width: 560px) {
  .report-case__title {
    font-size: 22px;
  }

  .report-case__id {
    flex-basis: 100%;
    margin-left: 0;
  }

  .report-case__admin-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .report-case__admin-wide {
    grid-column: auto;
  }
}
</style>
