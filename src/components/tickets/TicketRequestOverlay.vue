<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePreferredReducedMotion } from '@vueuse/core'
import { lenisInstances } from '@/utils/lenisInstances'
import BranchedMenu, { type BranchedMenuItem } from '@/components/bits/BranchedMenu.vue'
import AnimatedContent from '@/components/bits/AnimatedContent.vue'
import {
  Layers01Icon,
  Notification03Icon,
  PaintBoardIcon,
  Rocket01Icon,
  Settings02Icon,
  TextFontIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconArray } from '@hugeicons/vue'
import TicketAttachmentPicker from './TicketAttachmentPicker.vue'
import {
  TICKET_MODULES,
  type TicketAttachmentView,
  type TicketModule,
} from '@/lib/tickets'

interface OriginPoint {
  x: number
  y: number
}

export interface TicketRequestPayload {
  module: TicketModule
  subject: string
  content: string
  attachmentIds?: string[]
}

const props = withDefaults(
  defineProps<{
    open: boolean
    origin?: OriginPoint | null
    submitting?: boolean
    submitError?: string | null
    createdTicketId?: string | null
  }>(),
  { origin: null, submitting: false, submitError: null, createdTicketId: null },
)
const { t } = useI18n()

const emit = defineEmits<{
  close: []
  submit: [payload: TicketRequestPayload]
  done: [ticketId: string]
}>()

const SERVICE_ICONS: Record<TicketModule, IconArray> = {
  vanilla: Layers01Icon as IconArray,
  lobby: Rocket01Icon as IconArray,
  synthesis: Settings02Icon as IconArray,
  website: PaintBoardIcon as IconArray,
}
const flowMenuItems = computed<BranchedMenuItem[]>(() => [
  {
    label: t('ticketCenter.request.flowRoot'),
    children: [
      { value: 'context', label: t('ticketCenter.request.contextStep'), icon: TextFontIcon as IconArray },
      { value: 'service', label: t('ticketCenter.request.serviceStep'), icon: Layers01Icon as IconArray },
      { value: 'review', label: t('ticketCenter.request.reviewStep'), icon: Notification03Icon as IconArray },
    ],
  },
])
const rootRef = useTemplateRef<HTMLDivElement>('overlayRoot')
const closeButton = useTemplateRef<HTMLButtonElement>('closeButton')
const attachmentPicker = useTemplateRef<InstanceType<typeof TicketAttachmentPicker>>('attachmentPicker')
const reducedMotion = usePreferredReducedMotion()

const mounted = ref(false)
const shown = ref(false)
const closing = ref(false)
const originX = ref(0)
const originY = ref(0)
const step = ref<1 | 2 | 3>(1)
const subject = ref('')
const content = ref('')
const formModule = ref<TicketModule | null>(null)
const attachments = ref<TicketAttachmentView[]>([])
const pickerBusy = ref(false)
const errors = ref<{ subject?: string; content?: string; module?: string; attachments?: string }>({})
const flowMenuKey = ref(0)
const discardConfirm = ref(false)
const submitted = computed(() => Boolean(props.createdTicketId))
const stepHeading = computed(() => t(step.value === 1 ? 'ticketCenter.request.contextTitle' : step.value === 2 ? 'ticketCenter.request.serviceTitle' : 'ticketCenter.request.reviewTitle'))
const stepCode = computed(() => `0${step.value} / 03`)
const stepCaption = computed(() => t(step.value === 1 ? 'ticketCenter.request.contextCaption' : step.value === 2 ? 'ticketCenter.request.serviceCaption' : 'ticketCenter.request.reviewCaption'))
const selectedModule = computed(() => formModule.value)
const isDirty = computed(() =>
  Boolean(subject.value.trim() || content.value.trim() || formModule.value || attachments.value.length || pickerBusy.value),
)
const flowActive = computed(() => (step.value === 1 ? 'context' : step.value === 2 ? 'service' : 'review'))

let previousOverflow = ''
let hideTimer = 0

function lockScroll(lock: boolean): void {
  if (lock) {
    previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    lenisInstances.forEach((instance) => instance.stop())
    return
  }
  document.documentElement.style.overflow = previousOverflow
  lenisInstances.forEach((instance) => instance.start())
}

function resetDraft(): void {
  step.value = 1
  subject.value = ''
  content.value = ''
  formModule.value = null
  attachments.value = []
  pickerBusy.value = false
  errors.value = {}
  discardConfirm.value = false
}

async function openPage(): Promise<void> {
  window.clearTimeout(hideTimer)
  closing.value = false
  resetDraft()
  const source = props.origin ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  mounted.value = true
  // 完整表单立即挂载，由 Vue Bits AnimatedContent 在首帧执行短促的聚焦入场。
  shown.value = true
  lockScroll(true)
  document.addEventListener('keydown', onKeydown)
  await nextTick()
  const card = rootRef.value
  if (!card) return
  const bounds = card.getBoundingClientRect()
  originX.value = Math.min(Math.max(source.x - bounds.left, 0), bounds.width)
  originY.value = Math.min(Math.max(source.y - bounds.top, 0), bounds.height)
  closeButton.value?.focus()
}

function finishClose(shouldEmit: boolean): void {
  if (!mounted.value || closing.value) return
  closing.value = true
  shown.value = false
  discardConfirm.value = false
  document.removeEventListener('keydown', onKeydown)
  const delay = reducedMotion.value === 'reduce' ? 0 : 150
  hideTimer = window.setTimeout(() => {
    mounted.value = false
    closing.value = false
    lockScroll(false)
    if (shouldEmit) emit('close')
  }, delay)
}

function requestClose(): void {
  if (props.submitting) return
  if (submitted.value) {
    if (props.createdTicketId) emit('done', props.createdTicketId)
    return
  }
  if (isDirty.value) {
    discardConfirm.value = true
    nextTick(() => rootRef.value?.querySelector<HTMLButtonElement>('.ticket-request-overlay__keep-editing')?.focus())
    return
  }
  finishClose(true)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    if (props.submitting) return
    if (discardConfirm.value) {
      discardConfirm.value = false
      closeButton.value?.focus()
    } else {
      requestClose()
    }
    return
  }
  if (event.key !== 'Tab' || !rootRef.value) return
  const scope = discardConfirm.value
    ? rootRef.value.querySelector<HTMLElement>('.ticket-request-overlay__discard')
    : rootRef.value
  const focusable = Array.from(
    scope?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? [],
  ).filter((element) => element.offsetParent !== null)
  if (!focusable.length) return
  const first = focusable[0]!
  const last = focusable[focusable.length - 1]!
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

function focusCurrentStep(): void {
  nextTick(() => rootRef.value?.querySelector<HTMLElement>('[data-step-heading]')?.focus())
}

function goToStep(target: 1 | 2 | 3): void {
  if (target > step.value || submitted.value || props.submitting) return
  step.value = target
  errors.value = {}
  focusCurrentStep()
}

function navigateFlow(value: string): void {
  if (submitted.value || props.submitting) return
  const target = value === 'context' ? 1 : value === 'service' ? 2 : value === 'review' ? 3 : 0
  if (!target) return

  errors.value = {}
  if (target > 1 && (!subject.value.trim() || !content.value.trim())) {
    step.value = 1
    if (!subject.value.trim()) errors.value.subject = t('ticketCenter.request.subjectShort')
    if (!content.value.trim()) errors.value.content = t('ticketCenter.request.descriptionShort')
    // BranchedMenu 本身也维护活动叶子，强制重挂后让活动标记回到真实进度。
    flowMenuKey.value += 1
    focusCurrentStep()
    return
  }
  if (target === 3 && !formModule.value) {
    step.value = 2
    errors.value.module = t('ticketCenter.request.moduleMissing')
    flowMenuKey.value += 1
    focusCurrentStep()
    return
  }
  step.value = target as 1 | 2 | 3
  focusCurrentStep()
}

function selectService(value: string): void {
  const module = TICKET_MODULES.find((item) => item === value)
  if (!module) return
  formModule.value = module
  errors.value.module = undefined
}

function continueFlow(): void {
  if (props.submitting || submitted.value) return
  errors.value = {}
  if (step.value === 1) {
    if (!subject.value.trim() || subject.value.trim().length > 120) {
      errors.value.subject = t('ticketCenter.request.subjectRequired')
    }
    if (!content.value.trim() || content.value.trim().length > 4000) {
      errors.value.content = t('ticketCenter.request.descriptionRequired')
    }
    if (errors.value.subject || errors.value.content) return
    step.value = 2
    focusCurrentStep()
    return
  }
  if (step.value === 2) {
    if (!formModule.value) {
      errors.value.module = t('ticketCenter.request.moduleRequired')
      return
    }
    step.value = 3
    focusCurrentStep()
    return
  }
  submitRequest()
}

function submitRequest(): void {
  if (!formModule.value || props.submitting || submitted.value) return
  if (pickerBusy.value) {
    errors.value.attachments = t('ticketCenter.attachments.waitForUploads')
    return
  }
  errors.value.attachments = undefined
  const attachmentIds = attachments.value.map((attachment) => attachment.id)
  emit('submit', {
    module: formModule.value,
    subject: subject.value.trim(),
    content: content.value.trim(),
    ...(attachmentIds.length ? { attachmentIds } : {}),
  })
}

function discardAndClose(): void {
  attachmentPicker.value?.discardAll()
  attachments.value = []
  finishClose(true)
}

watch(
  () => props.open,
  (open) => {
    if (open) void openPage()
    else if (mounted.value) finishClose(false)
  },
  { immediate: true },
)

watch(
  () => props.createdTicketId,
  (id) => {
    if (!id) return
    attachments.value = []
    discardConfirm.value = false
  },
)

onBeforeUnmount(() => {
  window.clearTimeout(hideTimer)
  document.removeEventListener('keydown', onKeydown)
  if (mounted.value) lockScroll(false)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="mounted"
      class="ticket-request-overlay-shell"
      :class="{ 'is-open': shown }"
      @click.self="requestClose"
    >
      <AnimatedContent
        class="ticket-request-overlay__anim"
        trigger="mount"
        :once="true"
        :distance="26"
        :duration="0.48"
        :delay="0.035"
        :scale="0.968"
        :blur="10"
        ease="power3.out"
      >
        <div
          ref="overlayRoot"
          class="ticket-request-overlay"
          :class="{ 'is-open': shown }"
          :style="{ '--origin-x': `${originX}px`, '--origin-y': `${originY}px` }"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-request-overlay-title"
        >
          <header class="ticket-request-overlay__bar">
        <div class="ticket-request-overlay__brand">
          <span class="ticket-request-overlay__brand-mark" aria-hidden="true">N.</span>
          <span><strong>LUMINOLCRAFT</strong><small>{{ t('ticketCenter.request.brandSubline') }}</small></span>
        </div>
        <button ref="closeButton" class="ticket-request-overlay__close" type="button" :aria-label="t('ticketCenter.request.close')" @click="requestClose">
          <span>ESC</span>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>
        </button>
        </header>

      <main class="ticket-request-overlay__body">
        <section class="ticket-request-overlay__workspace">
          <div class="ticket-request-overlay__intro">
            <p class="ticket-request-overlay__kicker">{{ stepCode }} <span>·</span> {{ stepCaption }} <span>·</span> NEXUS TICKETS</p>
            <h1 id="ticket-request-overlay-title" class="ticket-request-overlay__title">
              {{ submitted ? t('ticketCenter.request.sentTitle') : stepHeading }}
            </h1>
            <p v-if="!submitted" class="ticket-request-overlay__lead">
              {{ t(step === 1 ? 'ticketCenter.request.contextLead' : step === 2 ? 'ticketCenter.request.serviceLead' : 'ticketCenter.request.reviewLead') }}
            </p>
            <p v-else class="ticket-request-overlay__lead">{{ t('ticketCenter.request.sentLead') }}</p>
          </div>

          <div class="ticket-request-overlay__panel">
            <Transition name="request-step" mode="out-in" @after-enter="focusCurrentStep">
              <form v-if="!submitted" :key="step" class="ticket-request-overlay__step" @submit.prevent="continueFlow">
                <h2 class="ticket-request-overlay__sr-only" tabindex="-1" data-step-heading>{{ stepHeading }}</h2>

                <template v-if="step === 1">
                  <label class="ticket-request-overlay__field">
                    <span>{{ t('ticketCenter.request.subject') }} <i>{{ t('ticketCenter.request.required') }}</i></span>
                    <input v-model="subject" maxlength="120" autocomplete="off" :placeholder="t('ticketCenter.request.subjectPlaceholder')" />
                    <small :class="{ 'is-error': errors.subject }" :role="errors.subject ? 'alert' : undefined">{{ errors.subject ?? `${subject.trim().length} / 120` }}</small>
                  </label>
                  <label class="ticket-request-overlay__field">
                    <span>{{ t('ticketCenter.request.description') }} <i>{{ t('ticketCenter.request.required') }}</i></span>
                    <textarea v-model="content" rows="4" maxlength="4000" :placeholder="t('ticketCenter.request.descriptionPlaceholder')" />
                    <small :class="{ 'is-error': errors.content }" :role="errors.content ? 'alert' : undefined">{{ errors.content ?? `${content.trim().length} / 4000` }}</small>
                  </label>
                  <div class="ticket-request-overlay__hint">
                    <span aria-hidden="true">⌁</span>
                    {{ t('ticketCenter.request.contextHint') }}
                  </div>
                </template>

                <template v-else-if="step === 2">
                  <fieldset class="ticket-request-overlay__service-directory">
                    <legend>{{ t('ticketCenter.request.directoryTitle') }} <span>{{ t('ticketCenter.request.directoryHint') }}</span></legend>
                    <div class="ticket-request-overlay__service-list">
                      <label
                        v-for="(module, index) in TICKET_MODULES"
                        :key="module"
                        class="ticket-request-overlay__service-option"
                        :class="{ 'is-selected': formModule === module }"
                        :style="{ '--service-index': index }"
                      >
                        <input
                          v-model="formModule"
                          class="ticket-request-overlay__service-input"
                          type="radio"
                          name="ticket-request-service"
                          :value="module"
                          @change="selectService(module)"
                        />
                        <span class="ticket-request-overlay__service-order">{{ String(index + 1).padStart(2, '0') }}</span>
                        <HugeiconsIcon :icon="SERVICE_ICONS[module]" :size="18" :stroke-width="1.7" aria-hidden="true" />
                        <span class="ticket-request-overlay__service-copy"><strong>{{ t(`ticketCenter.module.${module}`) }}</strong><small>{{ t('ticketCenter.request.serviceTarget') }}</small></span>
                        <span class="ticket-request-overlay__service-check" aria-hidden="true"><i></i></span>
                      </label>
                    </div>
                  </fieldset>
                  <p v-if="errors.module" class="ticket-request-overlay__error" role="alert">{{ errors.module }}</p>
                </template>

                <template v-else>
                  <div class="ticket-request-overlay__review">
                    <div class="ticket-request-overlay__review-row"><span>{{ t('ticketCenter.request.reviewSubject') }}</span><strong>{{ subject }}</strong></div>
                    <div class="ticket-request-overlay__review-row"><span>{{ t('ticketCenter.request.reviewService') }}</span><strong>{{ selectedModule ? t(`ticketCenter.module.${selectedModule}`) : t('ticketCenter.request.noService') }}</strong></div>
                    <div class="ticket-request-overlay__review-content"><span>{{ t('ticketCenter.request.reviewDescription') }}</span><p>{{ content }}</p></div>
                    <div class="ticket-request-overlay__attachments">
                      <span class="ticket-request-overlay__attachments-label">{{ t('ticketCenter.attachments.title') }}</span>
                      <TicketAttachmentPicker
                        ref="attachmentPicker"
                        v-model="attachments"
                        :disabled="submitting"
                        @update:busy="pickerBusy = $event"
                      />
                      <p v-if="errors.attachments" class="ticket-request-overlay__error" role="alert">{{ errors.attachments }}</p>
                    </div>
                    <p class="ticket-request-overlay__privacy-note"><span aria-hidden="true">◌</span> {{ t('ticketCenter.request.privacy') }}</p>
                  </div>
                </template>

                <p v-if="submitError" class="ticket-request-overlay__submit-error" role="alert">{{ submitError }}</p>

                <footer class="ticket-request-overlay__actions">
                  <button v-if="step > 1" class="ticket-request-overlay__back" type="button" @click="goToStep(step === 3 ? 2 : 1)">
                    <span aria-hidden="true">←</span> {{ t('ticketCenter.request.back') }}
                  </button>
                  <span v-else class="ticket-request-overlay__step-foot">{{ t('ticketCenter.request.contextFoot') }}</span>
                  <span v-if="step === 2" class="ticket-request-overlay__auto-next"><i aria-hidden="true"></i> {{ t('ticketCenter.request.serviceFoot') }}</span>
                  <button v-if="step < 3" class="ticket-request-overlay__next" type="submit">
                    {{ t('ticketCenter.request.next') }}
                    <span aria-hidden="true">→</span>
                  </button>
                  <button v-else class="ticket-request-overlay__next" type="submit" :disabled="submitting || pickerBusy">
                    <span v-if="submitting" class="ticket-request-overlay__spinner" aria-hidden="true"></span>
                    {{ submitting ? t('ticketCenter.request.sending') : t('ticketCenter.request.send') }}
                    <span v-if="!submitting" aria-hidden="true">↗</span>
                  </button>
                </footer>
              </form>

              <section v-else key="success" class="ticket-request-overlay__success" aria-live="polite">
                <div class="ticket-request-overlay__success-mark" aria-hidden="true">
                  <svg viewBox="0 0 56 56"><circle cx="28" cy="28" r="24" /><path d="m17 28 7 7 15-16" /></svg>
                </div>
                <p class="ticket-request-overlay__step-code">{{ t('ticketCenter.request.successCode') }}</p>
                <h2 class="ticket-request-overlay__step-heading">{{ t('ticketCenter.request.sentTitle') }}</h2>
                <p>{{ t('ticketCenter.request.sentLead') }}</p>
                <button class="ticket-request-overlay__next" type="button" @click="emit('done', props.createdTicketId ?? '')">{{ t('ticketCenter.request.returnTickets') }} <span>↗</span></button>
              </section>
            </Transition>
          </div>
        </section>

          <aside class="ticket-request-overlay__guide" :aria-label="t('ticketCenter.request.flowTitle')">
            <div class="ticket-request-overlay__guide-head">
              <p class="ticket-request-overlay__step-code">{{ t('ticketCenter.request.flowCode') }}</p>
              <span class="ticket-request-overlay__guide-scope">{{ t('ticketCenter.request.privateScope') }}</span>
            </div>
            <h2>{{ t('ticketCenter.request.flowTitle') }}</h2>
            <p class="ticket-request-overlay__guide-copy">{{ t('ticketCenter.request.flowDescription') }}</p>
            <BranchedMenu
              :key="flowMenuKey"
              :items="flowMenuItems"
              :default-open="0"
              :default-active="flowActive"
              :active="flowActive"
              color="var(--text-color)"
              accent-color="var(--primary-color)"
              line-color="color-mix(in srgb, var(--text-color) 22%, var(--background-color))"
              :width="420"
              :row-height="46"
              :indent="50"
              :trunk="14"
              :radius="10"
              :line-width="1.4"
              :font-size="14"
              :draw-duration="480"
              :fold-duration="320"
              class="ticket-request-overlay__flow-menu"
              @select="navigateFlow"
            />

            <div class="ticket-request-overlay__guide-summary">
              <p class="ticket-request-overlay__step-code">{{ t('ticketCenter.request.liveSummary') }}</p>
              <div><span>{{ t('ticketCenter.request.reviewSubject') }}</span><strong>{{ subject.trim() || t('ticketCenter.request.subjectPending') }}</strong></div>
              <div><span>{{ t('ticketCenter.request.reviewService') }}</span><strong>{{ selectedModule ? t(`ticketCenter.module.${selectedModule}`) : t('ticketCenter.request.servicePending') }}</strong></div>
            </div>

            <p class="ticket-request-overlay__guide-note"><span aria-hidden="true">◌</span> {{ t('ticketCenter.request.guideNote') }}</p>
          </aside>
      </main>

        <Transition name="request-discard">
          <div v-if="discardConfirm" class="ticket-request-overlay__discard-scrim" @click.self="discardConfirm = false">
            <section class="ticket-request-overlay__discard" role="alertdialog" aria-modal="true" aria-labelledby="discard-title">
              <p class="ticket-request-overlay__step-code">{{ t('ticketCenter.request.unsentCode') }}</p>
              <h2 id="discard-title">{{ t('ticketCenter.request.unsentTitle') }}</h2>
              <p>{{ t('ticketCenter.request.unsentDescription') }}</p>
              <div class="ticket-request-overlay__discard-actions">
                <button class="ticket-request-overlay__keep-editing" type="button" @click="discardConfirm = false">{{ t('ticketCenter.request.keepEditing') }}</button>
                <button type="button" class="ticket-request-overlay__discard-button" @click="discardAndClose">{{ t('ticketCenter.request.discardDraft') }}</button>
              </div>
            </section>
          </div>
        </Transition>
        </div>
      </AnimatedContent>
    </div>
  </Teleport>
</template>

<style scoped>
.ticket-request-overlay-shell {
  position: fixed;
  z-index: 9200;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(15, 13, 20, 0.3);
  opacity: 0;
  backdrop-filter: blur(7px);
  transition: opacity 150ms ease;
}

.ticket-request-overlay-shell.is-open { opacity: 1; animation: request-backdrop-in 180ms ease-out both; }

.ticket-request-overlay__anim { width: min(1360px, 100%); }

.ticket-request-overlay {
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(1360px, calc(100vw - 48px));
  height: min(820px, calc(100dvh - 48px));
  max-height: calc(100dvh - 48px);
  overflow: hidden;
  border: 1px solid var(--border-color, rgba(25, 20, 35, 0.11));
  border-radius: 14px;
  background: var(--background-color, #fafafa);
  color: var(--text-color, #191423);
  box-shadow: 0 30px 100px rgba(8, 7, 12, 0.28);
  opacity: 0;
  transform: translateY(6px) scale(0.992);
  transform-origin: var(--origin-x) var(--origin-y);
  transition: opacity 150ms ease, transform 150ms cubic-bezier(0.22, 1, 0.36, 1);
}

.ticket-request-overlay.is-open {
  opacity: 1;
  transform: none;
}

.ticket-request-overlay__bar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 20px;
  min-height: 68px;
  padding: 12px clamp(24px, 3vw, 40px);
  border-bottom: 1px solid var(--border-color, rgba(25, 20, 35, 0.11));
}

.ticket-request-overlay__brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ticket-request-overlay__brand-mark {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid color-mix(in srgb, var(--primary-color) 45%, var(--border-color));
  border-radius: 9px;
  color: var(--primary-color);
  font-weight: 700;
  letter-spacing: -0.07em;
}

.ticket-request-overlay__brand > span:last-child {
  display: grid;
  gap: 3px;
}

.ticket-request-overlay__brand strong {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.09em;
}

.ticket-request-overlay__brand small,
.ticket-request-overlay__step-code {
  color: var(--primary-color);
  font: 500 10px/1.5 var(--font-mono, var(--font-primary));
  letter-spacing: 0.11em;
}

.ticket-request-overlay__close {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-height: 40px;
  padding: 0 12px;
  border: 1px solid var(--border-color);
  border-radius: 7px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: border-color 160ms ease, color 160ms ease, transform 160ms ease;
}

.ticket-request-overlay__close:hover { transform: translateY(-1px); border-color: var(--primary-color); color: var(--text-color); }
.ticket-request-overlay__close > span { font: 10px var(--font-mono, var(--font-primary)); letter-spacing: .05em; }
.ticket-request-overlay__close svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; }

.ticket-request-overlay__body {
  display: grid;
  grid-template-columns: minmax(0, 1.9fr) minmax(280px, 0.95fr);
  align-items: safe center;
  gap: clamp(48px, 5vw, 72px);
  width: min(100%, 1240px);
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  margin: 0 auto;
  padding: 24px clamp(32px, 4vw, 56px);
}

.ticket-request-overlay__workspace {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0;
}

.ticket-request-overlay__intro { margin-bottom: 16px; }
.ticket-request-overlay__kicker { margin: 0 0 6px; color: var(--primary-color); font: 500 10px var(--font-mono, var(--font-primary)); letter-spacing: .11em; }
.ticket-request-overlay__kicker span { padding-inline: 5px; color: var(--text-secondary); }
.ticket-request-overlay__title { max-width: 14ch; margin: 0; color: var(--text-color); font-size: clamp(30px, 2.25vw, 32px); font-weight: 600; line-height: 1.15; letter-spacing: -.045em; }
.ticket-request-overlay__lead { max-width: 48ch; margin: 8px 0 0; color: var(--text-secondary); font-size: 14px; line-height: 1.6; }

.ticket-request-overlay__panel {
  min-height: 0;
  flex: none;
  border: 1px solid var(--border-color);
  border-radius: 12px;
  background: var(--card-bg, var(--background-color));
}

.ticket-request-overlay__step {
  display: grid;
  gap: 12px;
  padding: 20px;
}

.ticket-request-overlay__step-code { margin: 0 0 8px; }
.ticket-request-overlay__step-heading { margin: 0; color: var(--text-color); font-size: clamp(20px, 1.6vw, 22px); font-weight: 600; line-height: 1.25; letter-spacing: -.035em; }
.ticket-request-overlay__step-heading:focus { outline: none; }
.ticket-request-overlay__sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; margin: 0; padding: 0; border: 0; clip-path: inset(50%); white-space: nowrap; }

.ticket-request-overlay__field { display: grid; gap: 6px; color: var(--text-color); font-size: 14px; font-weight: 500; }
.ticket-request-overlay__field > span { display: flex; align-items: center; gap: 7px; }
.ticket-request-overlay__field i { color: var(--primary-color); font: normal 10px var(--font-mono, var(--font-primary)); letter-spacing: .04em; }
.ticket-request-overlay__field input,
.ticket-request-overlay__field textarea {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: 7px;
  outline: 0;
  background: color-mix(in srgb, var(--background-color) 93%, var(--primary-color));
  color: var(--text-color);
  font: 400 14px/1.55 var(--font-primary);
  transition: border-color 160ms ease, box-shadow 160ms ease, background-color 160ms ease;
}

.ticket-request-overlay__field textarea { min-height: 110px; resize: vertical; }
.ticket-request-overlay__field input:focus,
.ticket-request-overlay__field textarea:focus { border-color: var(--primary-color); box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary-color) 14%, transparent); background: var(--card-bg, var(--background-color)); }
.ticket-request-overlay__field input::placeholder,
.ticket-request-overlay__field textarea::placeholder { color: color-mix(in srgb, var(--text-secondary) 82%, transparent); }
.ticket-request-overlay__field small { min-height: 16px; color: var(--text-secondary); font-size: 12px; }
.ticket-request-overlay__field small.is-error { color: var(--error-color); }

.ticket-request-overlay__hint { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border-left: 2px solid var(--primary-color); background: color-mix(in srgb, var(--primary-color) 6%, transparent); color: var(--text-secondary); font-size: 12px; line-height: 1.55; }
.ticket-request-overlay__hint span { color: var(--primary-color); font-size: 14px; }

.ticket-request-overlay__service-directory { display: grid; gap: 12px; min-width: 0; margin: 0; padding: 0; border: 0; }
.ticket-request-overlay__service-directory legend { margin-bottom: 4px; color: var(--text-color); font-size: 14px; font-weight: 600; }
.ticket-request-overlay__service-directory legend span { margin-left: 9px; color: var(--text-secondary); font-size: 12px; font-weight: 400; }
.ticket-request-overlay__service-list { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 10px; }
.ticket-request-overlay__service-option { position: relative; display: grid; grid-template-columns: 28px 24px minmax(0,1fr) 20px; align-items: center; gap: 10px; min-width: 0; min-height: 72px; padding: 12px; border: 1px solid var(--border-color); border-radius: 8px; background: color-mix(in srgb, var(--card-bg, var(--background-color)) 96%, var(--primary-color)); color: var(--text-color); text-align: left; cursor: pointer; transition: border-color 180ms ease, background-color 180ms ease, transform 180ms ease, box-shadow 180ms ease; animation: service-enter 220ms cubic-bezier(.22,1,.36,1) both; animation-delay: calc(var(--service-index, 0) * 24ms); }
.ticket-request-overlay__service-option:hover { transform: translateY(-2px); border-color: color-mix(in srgb, var(--primary-color) 45%, var(--border-color)); }
.ticket-request-overlay__service-option.is-selected { border-color: var(--primary-color); background: color-mix(in srgb, var(--primary-color) 9%, var(--card-bg, var(--background-color))); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary-color) 16%, transparent); }
.ticket-request-overlay__service-option:has(.ticket-request-overlay__service-input:focus-visible) { outline: 2px solid var(--primary-color); outline-offset: 3px; }
.ticket-request-overlay__service-input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.ticket-request-overlay__service-order { color: var(--primary-color); font: 500 12px var(--font-mono, var(--font-primary)); }
.ticket-request-overlay__service-option > svg { color: var(--primary-color); }
.ticket-request-overlay__service-copy { display: grid; gap: 4px; min-width: 0; }
.ticket-request-overlay__service-copy strong { color: var(--text-color); font-size: 15px; font-weight: 600; }
.ticket-request-overlay__service-copy small { color: var(--text-secondary); font-size: 12px; line-height: 1.45; }
.ticket-request-overlay__service-check { display: grid; place-items: center; justify-self: end; width: 18px; height: 18px; border: 1.5px solid color-mix(in srgb, var(--text-secondary) 55%, transparent); border-radius: 50%; transition: border-color 160ms ease, background-color 160ms ease; }
.ticket-request-overlay__service-check > i { width: 7px; height: 7px; border-radius: 50%; background: transparent; transform: scale(0.4); transition: transform 160ms ease, background-color 160ms ease; }
.ticket-request-overlay__service-option.is-selected .ticket-request-overlay__service-check { border-color: var(--primary-color); background: var(--primary-color); }
.ticket-request-overlay__service-option.is-selected .ticket-request-overlay__service-check > i { background: var(--ticket-on-accent, #fff); transform: scale(1); }
.ticket-request-overlay__error { margin: 0; color: var(--error-color, #b53640); font-size: 12px; line-height: 1.5; }

.ticket-request-overlay__review { display: grid; gap: 12px; }
.ticket-request-overlay__review-row { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 12px; padding-bottom: 10px; border-bottom: 1px solid var(--border-color); }
.ticket-request-overlay__review-row > span,
.ticket-request-overlay__review-content > span { color: var(--text-secondary); font-size: 13px; }
.ticket-request-overlay__review-row strong { min-width: 0; overflow-wrap: anywhere; color: var(--text-color); font-size: 15px; font-weight: 500; line-height: 1.5; }
.ticket-request-overlay__review-content { display: grid; gap: 6px; }
.ticket-request-overlay__review-content p { max-height: 180px; overflow: auto; margin: 0; color: var(--text-color); font-size: 15px; line-height: 1.6; white-space: pre-wrap; }
.ticket-request-overlay__attachments { display: grid; gap: 8px; padding-top: 10px; border-top: 1px solid var(--border-color); }
.ticket-request-overlay__attachments-label { color: var(--text-secondary); font-size: 13px; }
.ticket-request-overlay__submit-error { margin: 0; padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--error-color, #b53640) 35%, transparent); border-radius: 7px; background: color-mix(in srgb, var(--error-color, #b53640) 8%, transparent); color: var(--error-color, #b53640); font-size: 13px; line-height: 1.55; }
.ticket-request-overlay__privacy-note { display: flex; align-items: center; gap: 8px; margin: 2px 0 0; color: var(--text-secondary); font-size: 12px; line-height: 1.5; }
.ticket-request-overlay__privacy-note span { color: var(--primary-color); }

.ticket-request-overlay__actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 0; }
.ticket-request-overlay__step-foot { max-width: 28ch; color: var(--text-secondary); font-size: 12px; line-height: 1.55; }
.ticket-request-overlay__auto-next { display: inline-flex; align-items: center; gap: 8px; color: var(--text-secondary); font-size: 12px; line-height: 1.5; }
.ticket-request-overlay__auto-next > i { width: 6px; height: 6px; flex: 0 0 auto; border-radius: 50%; background: var(--primary-color); }
.ticket-request-overlay__back,
.ticket-request-overlay__next { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 40px; padding: 0 16px; border-radius: 7px; font: 500 14px var(--font-primary); cursor: pointer; transition: transform 160ms ease, color 160ms ease, border-color 160ms ease, background-color 160ms ease; }
.ticket-request-overlay__back { border: 1px solid var(--border-color); background: transparent; color: var(--text-secondary); }
.ticket-request-overlay__back:hover { border-color: var(--primary-color); color: var(--text-color); }
.ticket-request-overlay__next { min-width: 132px; border: 1px solid var(--primary-color); background: var(--primary-color); color: var(--ticket-on-accent, #fff); }
.ticket-request-overlay__next:hover { transform: translateY(-1px); }
.ticket-request-overlay__next:disabled { opacity: .7; cursor: progress; }
.ticket-request-overlay__next > span:last-child { font-size: 14px; }
.ticket-request-overlay__spinner { width: 13px; height: 13px; border: 1.5px solid color-mix(in srgb, currentColor 38%, transparent); border-top-color: currentColor; border-radius: 50%; animation: request-spin .7s linear infinite; }

.ticket-request-overlay__success { display: grid; justify-items: start; gap: 12px; padding: clamp(24px, 3vw, 36px); }
.ticket-request-overlay__success-mark { display: grid; place-items: center; width: 48px; height: 48px; margin-bottom: 3px; border-radius: 50%; background: color-mix(in srgb, var(--success-color, #00a98f) 12%, transparent); color: var(--success-color, #00a98f); animation: request-success-pop .5s cubic-bezier(.22,1,.36,1) both; }
.ticket-request-overlay__success-mark svg { width: 32px; height: 32px; overflow: visible; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.ticket-request-overlay__success-mark circle { stroke-dasharray: 151; stroke-dashoffset: 151; animation: request-draw .7s .08s ease forwards; }
.ticket-request-overlay__success-mark path { stroke-dasharray: 34; stroke-dashoffset: 34; animation: request-draw .35s .42s ease forwards; }
.ticket-request-overlay__success > p:not(.ticket-request-overlay__step-code) { max-width: 42ch; margin: 0 0 7px; color: var(--text-secondary); font-size: 14px; line-height: 1.65; }

.ticket-request-overlay__guide { display: grid; align-content: center; gap: 16px; min-width: 0; align-self: center; padding: 10px 0 10px clamp(22px, 2.4vw, 36px); border: 0; border-left: 1px solid var(--border-color); border-radius: 0; background: transparent; }
.ticket-request-overlay__guide-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.ticket-request-overlay__guide-scope { color: var(--text-secondary); font: 500 11px var(--font-mono, var(--font-primary)); letter-spacing: .08em; }
.ticket-request-overlay__guide h2 { margin: 0; color: var(--text-color); font-size: 24px; font-weight: 600; line-height: 1.25; letter-spacing: -.035em; }
.ticket-request-overlay__guide-copy { margin: -6px 0 0; color: var(--text-secondary); font-size: 13px; line-height: 1.6; }
.ticket-request-overlay__flow-menu { width: 100%; }
.ticket-request-overlay__guide :deep(.bm) { width: 100%; max-width: 100%; }
.ticket-request-overlay__guide-summary { display: grid; gap: 10px; padding: 16px 0 0; border: 0; border-top: 1px solid var(--border-color); border-radius: 0; background: transparent; }
.ticket-request-overlay__guide-summary > p { margin: 0; }
.ticket-request-overlay__guide-summary > div { display: grid; grid-template-columns: 64px minmax(0,1fr); gap: 10px; }
.ticket-request-overlay__guide-summary > div > span { color: var(--text-secondary); font-size: 12px; }
.ticket-request-overlay__guide-summary > div > strong { overflow: hidden; color: var(--text-color); font-size: 14px; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ticket-request-overlay__guide-note { display: flex; align-items: flex-start; gap: 9px; margin: 0; color: var(--text-secondary); font-size: 12px; line-height: 1.5; }
.ticket-request-overlay__guide-note > span { flex: 0 0 auto; color: var(--primary-color); }

.ticket-request-overlay__discard-scrim { position: absolute; z-index: 5; inset: 0; display: grid; place-items: center; padding: 20px; background: color-mix(in srgb, var(--background-color) 52%, transparent); backdrop-filter: blur(7px); }
.ticket-request-overlay__discard { width: min(100%, 420px); padding: 24px; border: 1px solid var(--border-color); border-radius: 10px; background: var(--card-bg, var(--background-color)); box-shadow: 0 22px 65px rgba(0,0,0,.2); }
.ticket-request-overlay__discard h2 { margin: 8px 0; color: var(--text-color); font-size: 20px; line-height: 1.3; letter-spacing: -.03em; }
.ticket-request-overlay__discard > p:not(.ticket-request-overlay__step-code) { margin: 0; color: var(--text-secondary); font-size: 14px; line-height: 1.65; }
.ticket-request-overlay__discard-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
.ticket-request-overlay__keep-editing,
.ticket-request-overlay__discard-button { min-height: 40px; padding: 0 14px; border-radius: 7px; cursor: pointer; font: 500 14px var(--font-primary); }
.ticket-request-overlay__keep-editing { border: 1px solid var(--border-color); background: transparent; color: var(--text-color); }
.ticket-request-overlay__discard-button { border: 1px solid var(--error-color, #b53640); background: var(--error-color, #b53640); color: #fff; }

.request-step-enter-active,
.request-step-leave-active { transition: opacity 180ms ease, transform 180ms ease; }
.request-step-enter-from { opacity: 0; transform: translateX(12px); }
.request-step-leave-to { opacity: 0; transform: translateX(-8px); }
.request-discard-enter-active,
.request-discard-leave-active { transition: opacity 160ms ease; }
.request-discard-enter-from,
.request-discard-leave-to { opacity: 0; }
.request-discard-enter-active .ticket-request-overlay__discard,
.request-discard-leave-active .ticket-request-overlay__discard { transition: opacity 160ms ease, transform 180ms ease; }
.request-discard-enter-from .ticket-request-overlay__discard,
.request-discard-leave-to .ticket-request-overlay__discard { opacity: 0; transform: translateY(8px) scale(.98); }

.ticket-request-overlay button:focus-visible,
.ticket-request-overlay input:focus-visible,
.ticket-request-overlay textarea:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 3px; }

@keyframes request-spin { to { transform: rotate(360deg); } }
@keyframes request-success-pop { from { opacity: 0; transform: scale(.72); } to { opacity: 1; transform: scale(1); } }
@keyframes request-draw { to { stroke-dashoffset: 0; } }
@keyframes service-enter { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
@keyframes request-backdrop-in { from { opacity: 0; } to { opacity: 1; } }

@media (max-width: 900px) {
  .ticket-request-overlay__body { grid-template-columns: minmax(0, 1fr) minmax(250px, .7fr); gap: 24px; padding-inline: 24px; }
  .ticket-request-overlay__guide { padding-left: 24px; }
}

@media (max-width: 768px) {
  .ticket-request-overlay__body { grid-template-columns: minmax(0, 1fr); }
  .ticket-request-overlay__guide { display: none; }
}

@media (max-width: 680px) {
  .ticket-request-overlay-shell { padding: 10px; }
  .ticket-request-overlay { width: calc(100vw - 20px); height: auto; max-height: calc(100dvh - 20px); border-radius: 12px; }
  .ticket-request-overlay__bar { grid-template-columns: minmax(0, 1fr) auto; gap: 10px; min-height: 62px; padding: 10px 14px; }
  .ticket-request-overlay__brand-mark { width: 30px; height: 30px; }
  .ticket-request-overlay__body { display: flex; flex-direction: column; gap: 12px; overflow-y: auto; padding: 16px 14px 24px; }
  .ticket-request-overlay__workspace { flex: none; }
  .ticket-request-overlay__intro { margin-bottom: 12px; }
  .ticket-request-overlay__title { max-width: 16ch; font-size: clamp(26px, 7.5vw, 32px); }
  .ticket-request-overlay__panel { flex: none; }
  .ticket-request-overlay__step { padding: 16px; }
  .ticket-request-overlay__service-list { grid-template-columns: minmax(0, 1fr); }
  .ticket-request-overlay__service-option { grid-template-columns: 24px 24px minmax(0,1fr) 20px; gap: 10px; padding: 12px 10px; }
  .ticket-request-overlay__service-directory legend span { display: block; margin: 4px 0 0; }
  .ticket-request-overlay__review-row { grid-template-columns: 88px minmax(0,1fr); gap: 12px; }
  .ticket-request-overlay__next { min-width: 112px; padding-inline: 16px; margin-left: auto; }
  .ticket-request-overlay__step-foot { max-width: 18ch; }
  .ticket-request-overlay__actions { position: sticky; bottom: 0; z-index: 1; padding-top: 8px; background: var(--card-bg, var(--background-color)); }
}

@media (prefers-reduced-motion: reduce) {
  .ticket-request-overlay-shell { animation-duration: .01ms !important; transition-duration: .01ms !important; }
  .ticket-request-overlay,
  .ticket-request-overlay *,
  .ticket-request-overlay *::before,
  .ticket-request-overlay *::after { scroll-behavior: auto !important; animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
  .ticket-request-overlay { transform: none; }
}
</style>
