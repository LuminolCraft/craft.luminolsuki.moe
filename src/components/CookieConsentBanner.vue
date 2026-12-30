<template>
  <Teleport to="body">
    <div v-if="visible" ref="layerRef" class="cookie-consent-layer">
      <section
        ref="cardRef"
        class="cookie-consent-card"
        role="dialog"
        aria-modal="false"
        aria-labelledby="cookie-consent-message"
      >
        <div class="cookie-consent-icon" aria-hidden="true">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" />
            <path d="M8.5 8.5v.01M16 15.5v.01M12 12v.01M11 17v.01M7 14v.01" />
          </svg>
        </div>

        <p id="cookie-consent-message" class="cookie-consent-message">
          {{ consentMessage }}
        </p>

        <div class="cookie-consent-actions">
          <button
            class="cookie-consent-button cookie-consent-button-secondary"
            type="button"
            :disabled="isChoosing"
            @click="choose('declined')"
          >
            {{ consentDeclineText }}
          </button>
          <button
            class="cookie-consent-button cookie-consent-button-primary"
            type="button"
            :disabled="isChoosing"
            @click="choose('accepted')"
          >
            {{ consentAcceptText }}
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import gsap from 'gsap'
import { useCookieConsent } from '../composables/useCookieConsent'
import { useGsap } from '@/composables/useGsap'

const { t } = useI18n()
const { getConsent, setConsent } = useCookieConsent()

const visible = ref(false)
const isChoosing = ref(false)
const layerRef = ref<HTMLElement | null>(null)
const cardRef = ref<HTMLElement | null>(null)
const { create, reduceMotion } = useGsap({ scope: layerRef })

const consentMessage = computed(() => t('cookieConsent.message'))
const consentAcceptText = computed(() => t('cookieConsent.accept'))
const consentDeclineText = computed(() => t('cookieConsent.decline'))

let timeline: gsap.core.Timeline | null = null

function finish() {
  visible.value = false
  isChoosing.value = false
  timeline = null
}

function choose(state: 'accepted' | 'declined') {
  if (isChoosing.value) return

  setConsent(state)
  isChoosing.value = true

  if (!timeline || reduceMotion()) {
    finish()
    return
  }

  timeline.eventCallback('onReverseComplete', finish)
  timeline.reverse()
}

onMounted(async () => {
  if (getConsent() !== null) return

  visible.value = true
  await nextTick()

  const layer = layerRef.value
  const card = cardRef.value
  if (!layer || !card || reduceMotion()) return

  create((instance) => {
    timeline = instance
      .timeline({ paused: true })
      .fromTo(layer, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: 'power1.out' }, 0)
      .fromTo(
        card,
        { autoAlpha: 0, y: 18, scale: 0.985 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.42, ease: 'power3.out' },
        0,
      )
      .fromTo(
        '.cookie-consent-icon',
        { autoAlpha: 0, scale: 0.82 },
        { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'back.out(1.6)' },
        0.12,
      )
      .fromTo(
        '.cookie-consent-message, .cookie-consent-actions',
        { autoAlpha: 0, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power2.out', stagger: 0.06 },
        0.12,
      )

    timeline.play()
  })
})
</script>

<style scoped>
.cookie-consent-layer {
  position: fixed;
  z-index: 1100;
  inset: auto 0 0;
  display: flex;
  justify-content: center;
  padding: 0 clamp(16px, 3vw, 32px) clamp(16px, 2.5vw, 28px);
  pointer-events: none;
}

.cookie-consent-card {
  position: relative;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
  width: min(100%, 760px);
  padding: 20px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--border-color) 78%, var(--primary-color) 22%);
  border-radius: 16px;
  background: color-mix(in srgb, var(--card-bg) 95%, var(--primary-color) 5%);
  box-shadow: var(--shadow-hover, 0 18px 48px rgba(0, 0, 0, 0.16));
  color: var(--text-color);
  pointer-events: auto;
}

.cookie-consent-card::before {
  position: absolute;
  inset: 0 0 auto;
  height: 2px;
  background: var(--primary-gradient, var(--primary-color));
  content: '';
}

.cookie-consent-icon {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--primary-color) 24%, transparent);
  border-radius: 14px;
  background: color-mix(in srgb, var(--primary-color) 11%, transparent);
  color: var(--primary-color);
}

.cookie-consent-message {
  margin: 0;
  color: var(--text-secondary);
  font-family: var(--font-primary, inherit);
  font-size: 0.9rem;
  line-height: 1.55;
}

.cookie-consent-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cookie-consent-button {
  min-width: 88px;
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 10px;
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    transform 160ms ease,
    background-color 160ms ease,
    border-color 160ms ease,
    box-shadow 160ms ease;
}

.cookie-consent-button:hover:not(:disabled) {
  transform: translateY(-1px);
}

.cookie-consent-button:active:not(:disabled) {
  transform: translateY(0) scale(0.98);
}

.cookie-consent-button:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: 3px;
}

.cookie-consent-button:disabled {
  cursor: default;
}

.cookie-consent-button-secondary {
  border-color: var(--border-color);
  background: transparent;
  color: var(--text-color);
}

.cookie-consent-button-secondary:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--primary-color) 42%, var(--border-color));
  background: color-mix(in srgb, var(--primary-color) 7%, transparent);
}

.cookie-consent-button-primary {
  background: var(--primary-gradient, var(--primary-color));
  box-shadow: 0 3px 10px color-mix(in srgb, var(--primary-color) 22%, transparent);
  color: #fff;
}

.cookie-consent-button-primary:hover:not(:disabled) {
  box-shadow: 0 5px 14px color-mix(in srgb, var(--primary-color) 30%, transparent);
}

@media (max-width: 640px) {
  .cookie-consent-layer {
    padding: 0 16px 16px;
  }

  .cookie-consent-card {
    grid-template-columns: 40px minmax(0, 1fr);
    gap: 12px;
    padding: 18px 16px 16px;
    border-radius: 14px;
  }

  .cookie-consent-icon {
    width: 40px;
    height: 40px;
    border-radius: 12px;
  }

  .cookie-consent-message {
    font-size: 0.84rem;
  }

  .cookie-consent-actions {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .cookie-consent-button {
    min-width: 0;
    width: 100%;
  }
}
</style>
