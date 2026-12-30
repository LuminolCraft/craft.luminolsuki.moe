<script setup lang="ts">
/**
 * 提交举报（`/report`）。
 *
 * 流程：先 `POST /me/reports` 建单拿到 id，再逐个把附件上传到
 * `POST /me/reports/:id/evidence`。这样失败的附件只丢单张，不会让整条举报回滚
 * （附件本来就是可选项），前端给出"举报已提交，附件可重新上传"的提示。
 */
import { computed, nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AnimatedContent from '@/components/bits/AnimatedContent.vue'
import SplitText from '@/components/bits/SplitText.vue'
import EvidenceDrop from '@/components/reports/EvidenceDrop.vue'
import ReportFlowGuide from '@/components/reports/ReportFlowGuide.vue'
import ReportSuccessReceipt from '@/components/reports/ReportSuccessReceipt.vue'
import type { ReportFlowStep, ReportReceipt } from '@/components/reports/report-types'
import { api, isAppError } from '@/lib/api'
import { useToastStore } from '@/stores/toast'
import type { AppError } from '@/types/auth'
import type {
  CreateReportInput,
  MyReport,
  ReportCategory,
  ReportEvidenceItem,
} from '@/types/nexus'

const PLAYER_NAME_RE = /^[A-Za-z0-9_]{3,16}$/

interface CategoryOption {
  value: ReportCategory
  icon: string
}

const CATEGORY_OPTIONS: CategoryOption[] = [
  {
    value: 'cheat',
    icon: 'M12 4v3M12 17v3M4 12h3M17 12h3M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8ZM12 11.2v1.6',
  },
  { value: 'steal', icon: 'M5.5 8.5h13l1 11h-15l1-11ZM9 8.5V6.5a3 3 0 0 1 6 0v2' },
  {
    value: 'grief',
    icon: 'M4.5 5.2h7l-2.3 4.9 4.6 2.2-2.5 6.6M14.8 4.8h4.7v6.4l-3.4 1.7 3 2.7-2.8 3.4',
  },
  { value: 'insult', icon: 'M4 5.2h16v11.2H9.3L4 19.5V5.2ZM12 8.2v4M12 14.2v.2' },
  {
    value: 'spam',
    icon: 'M4 10.8v4.4h3l6.2 3.2V6.4L7 9.6l-3 1.2ZM16.5 9.4a4.6 4.6 0 0 1 0 5.2M19 7.2a8 8 0 0 1 0 9.6',
  },
  {
    value: 'exploit',
    icon: 'M8.2 7.5h7.6v8H8.2zM9.5 4l2 3.2M14.5 4l-2 3.2M4 10.5h4.2M15.8 10.5H20M4 15h4.2M15.8 15H20M9.5 20l2-3.2M14.5 20l-2-3.2',
  },
  { value: 'other', icon: 'M6 12h.2M12 12h.2M18 12h.2' },
]

const FLOW_SECTION_IDS: Record<ReportFlowStep, string> = {
  target: 'report-section-target',
  incident: 'report-section-incident',
  evidence: 'report-section-evidence',
}

const FLOW_FIELD_IDS: Record<ReportFlowStep, string> = {
  target: 'report-target',
  incident: 'report-description',
  evidence: 'report-section-evidence',
}

const { t } = useI18n()
const router = useRouter()
const toast = useToastStore()

const targetPlayerName = ref('')
const category = ref<ReportCategory>('cheat')
const description = ref('')
const items = ref<ReportEvidenceItem[]>([])
const targetTouched = ref(false)
const descriptionTouched = ref(false)
const submitting = ref(false)
const errorKey = ref('')
/** 已建单但附件未传完时保留 id，允许"只重传附件" */
const createdReportId = ref<string | null>(null)
const createdReport = ref<MyReport | null>(null)
const uploadedEvidenceCount = ref(0)
const receipt = ref<ReportReceipt | null>(null)
const activeFlow = ref<ReportFlowStep>('target')
const flowMenuKey = ref(0)
const dropRef = ref<InstanceType<typeof EvidenceDrop> | null>(null)

const targetValid = computed(() => PLAYER_NAME_RE.test(targetPlayerName.value.trim()))
const descriptionLength = computed(() => description.value.length)
const descriptionValid = computed(() => {
  const length = description.value.trim().length
  return length >= 10 && length <= 2000
})
const targetErrorKey = computed(() => {
  const value = targetPlayerName.value.trim()
  if (!value) return 'reports.create.validation.targetRequired'
  if (!PLAYER_NAME_RE.test(value)) return 'reports.create.validation.targetInvalid'
  return ''
})
const descriptionErrorKey = computed(() => {
  const value = description.value.trim()
  if (!value) return 'reports.create.validation.descRequired'
  if (value.length < 10) return 'reports.create.validation.descShort'
  if (value.length > 2000) return 'reports.create.validation.descLong'
  return ''
})
const formLocked = computed(() => submitting.value || Boolean(createdReportId.value))
const canSubmit = computed(
  () =>
    !submitting.value &&
    !createdReportId.value &&
    targetValid.value &&
    descriptionValid.value,
)
const requiredCompleted = computed(
  () => [targetValid.value, Boolean(category.value), descriptionValid.value].filter(Boolean).length,
)
const categoryLabel = computed(() => t(`reports.category.${category.value}`))
const errorText = computed(() => (errorKey.value ? t(errorKey.value) : ''))

function mapErrorKey(error: unknown): string {
  if (isAppError(error)) {
    const code = (error as AppError).code
    if (code === 'REPORT_DUPLICATE_PENDING') return 'reports.errors.duplicate'
    if (code === 'RATE_LIMITED') return 'reports.errors.rateLimited'
    if (code === 'VALIDATION_ERROR') return 'reports.errors.validation'
    if (code === 'NETWORK_ERROR') return 'reports.errors.network'
  }
  return 'reports.errors.generic'
}

function setItems(next: ReportEvidenceItem[]): void {
  items.value = next
}

function focusFlowStep(step: ReportFlowStep): void {
  if (typeof document === 'undefined') return
  const section = document.getElementById(FLOW_SECTION_IDS[step])
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  section?.scrollIntoView?.({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  document.getElementById(FLOW_FIELD_IDS[step])?.focus({ preventScroll: true })
}

function onFlowFocus(step: ReportFlowStep): void {
  activeFlow.value = step
}

/** 与工单表单一致：只有前面的必填项有效时才允许点选后续分支，否则落回未完成阶段。 */
function navigateFlow(value: string): void {
  if (formLocked.value) return
  const step: ReportFlowStep = value === 'incident' || value === 'evidence' ? value : 'target'
  if (step !== 'target' && !targetValid.value) {
    targetTouched.value = true
    activeFlow.value = 'target'
    flowMenuKey.value += 1
    focusFlowStep('target')
    return
  }
  if (step === 'evidence' && !descriptionValid.value) {
    descriptionTouched.value = true
    activeFlow.value = 'incident'
    flowMenuKey.value += 1
    focusFlowStep('incident')
    return
  }
  activeFlow.value = step
  focusFlowStep(step)
}

async function uploadEvidence(
  reportId: string,
  attachments: ReportEvidenceItem[],
): Promise<ReportEvidenceItem[]> {
  const failedItems: ReportEvidenceItem[] = []
  for (const item of attachments) {
    try {
      await api.upload(`/me/reports/${reportId}/evidence`, item.blob, {
        filename: item.name,
        fields:
          item.setId !== undefined
            ? {
                setId: item.setId,
                ...(item.setIndex !== undefined ? { setIndex: String(item.setIndex) } : {}),
              }
            : undefined,
      })
      uploadedEvidenceCount.value += 1
    } catch {
      failedItems.push(item)
    }
  }
  return failedItems
}

function completeSubmission(report: MyReport): void {
  receipt.value = {
    id: report.id,
    targetPlayerName: report.targetPlayerName,
    category: report.category,
    evidenceCount: uploadedEvidenceCount.value,
    createdAt: report.createdAt,
  }
  toast.success(t('reports.submitted'))
  void nextTick(() => document.getElementById('report-receipt-title')?.focus())
}

async function submitReport(): Promise<void> {
  targetTouched.value = true
  descriptionTouched.value = true
  if (!canSubmit.value) return

  submitting.value = true
  errorKey.value = ''
  uploadedEvidenceCount.value = 0
  try {
    const payload: CreateReportInput = {
      targetPlayerName: targetPlayerName.value.trim(),
      category: category.value,
      description: description.value.trim(),
    }
    let created: MyReport
    try {
      created = await api.post<MyReport>('/me/reports', payload)
    } catch (e) {
      errorKey.value = mapErrorKey(e)
      return
    }
    createdReportId.value = created.id
    createdReport.value = created

    const failedItems = await uploadEvidence(created.id, items.value.slice())
    items.value = failedItems
    if (failedItems.length > 0) {
      errorKey.value = 'reports.errors.evidencePartial'
      toast.error(t('reports.errors.evidencePartial', { n: failedItems.length }))
      return
    }
    completeSubmission(created)
  } finally {
    submitting.value = false
  }
}

/** 举报单已建、仅附件失败时：只重传附件，不重复建单、不重传已成功项。 */
async function retryEvidence(): Promise<void> {
  if (!createdReportId.value || !createdReport.value || items.value.length === 0 || submitting.value) {
    return
  }
  submitting.value = true
  errorKey.value = ''
  try {
    const failedItems = await uploadEvidence(createdReportId.value, items.value.slice())
    items.value = failedItems
    if (failedItems.length > 0) {
      errorKey.value = 'reports.errors.evidencePartial'
      toast.error(t('reports.errors.evidencePartial', { n: failedItems.length }))
      return
    }
    completeSubmission(createdReport.value)
  } finally {
    submitting.value = false
  }
}

function startNewReport(): void {
  targetPlayerName.value = ''
  category.value = 'cheat'
  description.value = ''
  items.value = []
  targetTouched.value = false
  descriptionTouched.value = false
  errorKey.value = ''
  createdReportId.value = null
  createdReport.value = null
  uploadedEvidenceCount.value = 0
  receipt.value = null
  activeFlow.value = 'target'
  flowMenuKey.value += 1
  void nextTick(() => dropRef.value?.clear())
}

function viewMine(): void {
  void router.push('/me/reports')
}
</script>

<template>
  <main class="report-ui report-create">
    <div class="report-shell report-shell--narrow">
      <header class="report-create__head">
        <div>
          <p class="report-eyebrow">{{ t('reports.create.eyebrow') }}</p>
          <SplitText
            class-name="report-create__title"
            tag="h1"
            :text="t('reports.create.title')"
            text-align="left"
            :duration="0.52"
            :delay="18"
            stagger-from="start"
          />
          <p class="report-create__lead">{{ t('reports.create.subtitle') }}</p>
        </div>
      </header>

      <ReportSuccessReceipt
        v-if="receipt"
        :receipt="receipt"
        @view-mine="viewMine"
        @again="startNewReport"
      />

      <AnimatedContent
        v-else
        class-name="report-create__layout"
        trigger="mount"
        :distance="16"
        :duration="0.44"
        :scale="0.988"
        :blur="4"
        :once="true"
      >
        <form
          id="report-create-form"
          class="report-create__form report-panel"
          novalidate
          @submit.prevent="submitReport"
        >
          <fieldset class="report-create__fields" :disabled="formLocked">
            <section
              id="report-section-target"
              class="report-create__section"
              aria-labelledby="report-target-heading"
              @focusin="onFlowFocus('target')"
            >
              <div class="report-create__section-head">
                <h2 id="report-target-heading" class="report-create__section-title">
                  {{ t('reports.create.sections.target') }}
                </h2>
              </div>

              <label class="report-field" for="report-target">
                <span class="report-label">{{ t('reports.create.target') }}</span>
                <input
                  id="report-target"
                  v-model="targetPlayerName"
                  class="report-input"
                  :class="{ 'report-input--invalid': targetTouched && targetErrorKey }"
                  type="text"
                  maxlength="16"
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                  :placeholder="t('reports.create.targetPlaceholder')"
                  :aria-invalid="targetTouched && !!targetErrorKey"
                  :aria-describedby="
                    targetTouched && targetErrorKey ? 'report-target-error' : 'report-target-hint'
                  "
                  @blur="targetTouched = true"
                />
                <span v-if="targetTouched && targetErrorKey" id="report-target-error" class="report-error" role="alert">
                  {{ t(targetErrorKey) }}
                </span>
                <span v-else id="report-target-hint" class="report-hint">{{ t('reports.create.targetHint') }}</span>
              </label>

              <fieldset class="report-category-fieldset">
                <legend class="report-label">{{ t('reports.create.category') }}</legend>
                <div class="report-category-grid">
                  <label
                    v-for="option in CATEGORY_OPTIONS"
                    :key="option.value"
                    class="report-category"
                    :class="{ 'is-selected': category === option.value }"
                  >
                    <input
                      v-model="category"
                      class="report-sr-only"
                      type="radio"
                      name="report-category"
                      :value="option.value"
                    />
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                      <path
                        :d="option.icon"
                        stroke="currentColor"
                        stroke-width="1.7"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                    <span>{{ t(`reports.category.${option.value}`) }}</span>
                  </label>
                </div>
              </fieldset>
            </section>

            <section
              id="report-section-incident"
              class="report-create__section"
              aria-labelledby="report-desc-heading"
              @focusin="onFlowFocus('incident')"
            >
              <div class="report-create__section-head">
                <h2 id="report-desc-heading" class="report-create__section-title">
                  {{ t('reports.create.sections.incident') }}
                </h2>
              </div>
              <label class="report-field" for="report-description">
                <span class="report-field-row">
                  <span class="report-label">{{ t('reports.create.description') }}</span>
                  <span class="report-counter report-mono" :class="{ 'is-near-limit': descriptionLength > 1900 }">
                    {{ descriptionLength }} / 2000
                  </span>
                </span>
                <textarea
                  id="report-description"
                  v-model="description"
                  class="report-input"
                  :class="{ 'report-input--invalid': descriptionTouched && descriptionErrorKey }"
                  rows="7"
                  maxlength="2000"
                  :placeholder="t('reports.create.descriptionPlaceholder')"
                  :aria-invalid="descriptionTouched && !!descriptionErrorKey"
                  :aria-describedby="
                    descriptionTouched && descriptionErrorKey
                      ? 'report-description-error'
                      : 'report-description-hint'
                  "
                  @blur="descriptionTouched = true"
                />
                <span
                  v-if="descriptionTouched && descriptionErrorKey"
                  id="report-description-error"
                  class="report-error"
                  role="alert"
                >
                  {{ t(descriptionErrorKey) }}
                </span>
                <span v-else id="report-description-hint" class="report-hint">{{ t('reports.create.descriptionHint') }}</span>
              </label>
            </section>

            <section
              id="report-section-evidence"
              class="report-create__section"
              tabindex="-1"
              aria-labelledby="report-evidence-heading"
              @focusin="onFlowFocus('evidence')"
            >
              <div class="report-create__section-head">
                <h2 id="report-evidence-heading" class="report-create__section-title">
                  {{ t('reports.create.sections.evidence') }}
                </h2>
              </div>

              <div class="report-field">
                <span class="report-label">{{ t('reports.create.evidence') }}</span>
                <EvidenceDrop
                  ref="dropRef"
                  :max="3"
                  :disabled="formLocked"
                  @update:items="setItems"
                />
                <span class="report-hint">{{ t('reports.create.evidenceHint') }}</span>
                <p class="report-hint">{{ t('reports.create.evidenceProcessNote') }}</p>
              </div>
            </section>
          </fieldset>

          <p class="report-create__privacy report-hint">{{ t('reports.create.privacy') }}</p>

          <p v-if="createdReportId && items.length > 0" class="report-notice report-notice--warn" role="status" aria-live="polite">
            {{ t('reports.errors.evidencePartial', { n: items.length }) }}
          </p>
          <p v-else-if="errorText" class="report-notice report-notice--danger" role="alert">
            {{ errorText }}
          </p>

          <footer class="report-create__actions">
            <div class="report-create__actions-copy">
              <p class="report-create__progress report-mono">
                {{ t('reports.create.progress', { done: requiredCompleted, total: 3 }) }}
              </p>
              <p class="report-hint">{{ t('reports.create.submitHint') }}</p>
            </div>
            <button
              v-if="createdReportId && items.length > 0"
              type="button"
              class="report-btn report-btn--primary report-create__submit"
              :disabled="submitting"
              data-test="report-submit"
              @click="retryEvidence"
            >
              {{ submitting ? t('reports.create.submitting') : t('reports.create.retryEvidence') }}
            </button>
            <button
              v-else
              type="button"
              class="report-btn report-btn--primary report-create__submit"
              :disabled="submitting || !canSubmit"
              data-test="report-submit"
              @click="submitReport"
            >
              {{ submitting ? t('reports.create.submitting') : t('reports.create.submit') }}
            </button>
          </footer>
        </form>

        <ReportFlowGuide
          :active="activeFlow"
          :menu-key="flowMenuKey"
          :target-name="targetPlayerName.trim()"
          :category-label="categoryLabel"
          :evidence-count="items.length"
          @select="navigateFlow"
        />
      </AnimatedContent>
    </div>
  </main>
</template>

<style>
@import '@/components/reports/report-ui.css';
</style>

<style scoped>
.report-create {
  padding-top: calc(64px + 22px);
}

.report-create__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin: 4px 0 20px;
}

.report-create__title {
  margin: 7px 0 0;
  color: var(--report-ink);
  font-size: 32px;
  font-weight: 640;
  letter-spacing: -0.045em;
  line-height: 1.18;
}

.report-create__lead {
  max-width: 64ch;
  margin: 9px 0 0;
  color: var(--report-muted);
  font-size: 14px;
  line-height: 1.7;
}

.report-create__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 24px;
  align-items: start;
}

.report-create__form {
  padding: 2px 24px 16px;
  min-width: 0;
}

.report-create__fields {
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.report-create__section {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px 0;
  border-bottom: 1px solid var(--report-line);
  scroll-margin-top: 88px;
}

.report-create__section:last-of-type {
  border-bottom: 0;
}

/* 证据分支作为流程跳转落点被程序聚焦，仅是滚动/读屏锚点，不画输入框式的焦点环。 */
.report-create__section:focus {
  outline: none;
}

.report-create__section-head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.report-create__section-title {
  margin: 0;
  color: var(--report-ink);
  font-size: 17px;
  font-weight: 620;
  letter-spacing: -0.015em;
}

.report-category-fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.report-category-fieldset legend {
  margin-bottom: 7px;
  padding: 0;
}

.report-category-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.report-category {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 44px;
  padding: 8px 11px;
  border: 1px solid var(--report-line);
  border-radius: var(--report-radius-sm);
  background: var(--report-surface-soft);
  color: var(--report-ink);
  cursor: pointer;
  transition:
    border-color 150ms ease,
    background-color 150ms ease,
    box-shadow 150ms ease;
}

.report-category:hover {
  border-color: var(--report-line-strong);
}

.report-category.is-selected {
  border-color: var(--report-accent);
  background: var(--report-accent-soft);
  box-shadow: inset 0 0 0 1px var(--report-accent);
}

.report-category:has(input:focus-visible) {
  outline: 2px solid var(--focus-ring-color, var(--report-accent));
  outline-offset: 2px;
}

.report-category svg {
  flex: 0 0 auto;
  color: var(--report-muted);
}

.report-category.is-selected svg {
  color: var(--report-accent-ink);
}

.report-category span {
  font-size: 13px;
  font-weight: 550;
  line-height: 1.35;
}

.report-category:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}

.report-counter {
  color: var(--report-muted);
  font-size: 11px;
}

.report-counter.is-near-limit {
  color: var(--report-warn);
}

.report-create__privacy {
  margin: 0;
  padding-top: 3px;
}

.report-create__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--report-line);
}

.report-create__actions-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.report-create__progress {
  margin: 0;
  color: var(--report-ink);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.report-create__submit {
  flex: 0 0 auto;
  min-width: 132px;
  min-height: 44px;
}

@media (max-width: 980px) {
  .report-create__layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
}

@media (max-width: 768px) {
  .report-create {
    padding-top: calc(56px + 16px);
  }

  .report-create__head {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 16px;
  }

  .report-create__title {
    font-size: 28px;
  }

  .report-create__form {
    padding: 0 16px 12px;
  }

  .report-create__section {
    padding: 17px 0;
  }
}

@media (max-width: 520px) {
  .report-category-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .report-create__actions {
    align-items: stretch;
    flex-direction: column;
    gap: 10px;
  }

  .report-create__submit {
    width: 100%;
    min-width: 0;
  }
}
</style>
