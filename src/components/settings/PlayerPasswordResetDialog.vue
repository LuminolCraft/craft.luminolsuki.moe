<template>
  <Teleport to="body">
    <div class="mpr-overlay" @click.self="requestClose">
      <div
        ref="dialogRef"
        class="mpr-dialog"
        role="dialog"
        aria-modal="true"
        :aria-label="t('minecraft.passwordReset.title')"
        tabindex="-1"
      >
        <div class="mpr-header">
          <span class="mpr-header-text">
            <span class="mpr-title">{{ t('minecraft.passwordReset.title') }}</span>
            <span class="mpr-player">{{
              t('minecraft.passwordReset.player', { name: account.name })
            }}</span>
          </span>
          <button
            type="button"
            class="mpr-close"
            :aria-label="t('minecraft.passwordReset.close')"
            @click="requestClose"
          >
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path
                d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.75.75 0 1 1 1.06 1.06L9.06 8l3.22 3.22a.75.75 0 1 1-1.06 1.06L8 9.06l-3.22 3.22a.75.75 0 0 1-1.06-1.06L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z"
              />
            </svg>
          </button>
        </div>

        <div class="mpr-body">
          <!-- 关闭确认：内存里还握着 ticket 时，关闭会丢失继续设置新密码的凭据 -->
          <div v-if="closeGuardOpen" class="mpr-guard">
            <p class="mpr-guard-title">
              {{ t('minecraft.passwordReset.closeGuard.guardTitle') }}
            </p>
            <p class="mpr-desc">{{ t('minecraft.passwordReset.closeGuard.guardDesc') }}</p>
            <div class="mpr-actions">
              <button type="button" class="mpr-btn" @click="closeGuardOpen = false">
                {{ t('minecraft.passwordReset.closeGuard.stay') }}
              </button>
              <button type="button" class="mpr-btn mpr-btn-danger" @click="forceClose">
                {{ t('minecraft.passwordReset.closeGuard.leave') }}
              </button>
            </div>
          </div>

          <template v-else>
            <!-- idle：功能说明 + 发码入口 -->
            <template v-if="stage === 'idle'">
              <ul class="mpr-intro">
                <li>{{ t('minecraft.passwordReset.intro.scope') }}</li>
                <li>{{ t('minecraft.passwordReset.intro.site') }}</li>
                <li>{{ t('minecraft.passwordReset.intro.session') }}</li>
              </ul>
              <p v-if="isPremium" class="mpr-note">
                {{ t('minecraft.passwordReset.idle.premiumBlocked') }}
              </p>
              <div v-else class="mpr-actions">
                <button
                  type="button"
                  class="mpr-btn mpr-btn-primary"
                  :disabled="requestingOtp || rateLimited || cooldownRemain > 0"
                  @click="requestOtp"
                >
                  {{
                    requestingOtp
                      ? t('minecraft.passwordReset.idle.sending')
                      : t('minecraft.passwordReset.idle.send')
                  }}
                </button>
                <button
                  v-if="resetId"
                  type="button"
                  class="mpr-btn"
                  :disabled="syncing || requestingOtp"
                  @click="requery"
                >
                  {{
                    syncing
                      ? t('minecraft.passwordReset.password.requerying')
                      : t('minecraft.passwordReset.result.requery')
                  }}
                </button>
              </div>
            </template>

            <!-- confirm：邮箱验证码 +（有网站密码时）当前网站登录密码 -->
            <form
              v-else-if="stage === 'confirm'"
              class="mpr-form"
              novalidate
              @submit.prevent="confirm"
            >
              <p class="mpr-step">{{ t('minecraft.passwordReset.confirm.heading') }}</p>
              <p class="mpr-desc">
                {{
                  maskedEmail
                    ? t('minecraft.passwordReset.confirm.sentTo', { email: maskedEmail })
                    : t('minecraft.passwordReset.confirm.sentGeneric')
                }}
              </p>

              <div class="mpr-otp" :class="{ 'is-error': otpError }">
                <span class="mpr-label">{{ t('minecraft.passwordReset.confirm.otpLabel') }}</span>
                <CodeSlots
                  :length="OTP_LENGTH"
                  :value="otp"
                  :slot-size="46"
                  :gap="8"
                  :radius="10"
                  ink-color="var(--text-color)"
                  slot-color="color-mix(in srgb, var(--text-color) 7%, transparent)"
                  accent-color="var(--primary-color)"
                  digit-color="#ffffff"
                  danger-color="var(--error-color, #e5484d)"
                  :aria-label="t('minecraft.passwordReset.confirm.otpLabel')"
                  :disabled="confirming || requestingOtp"
                  auto-focus
                  @change="onOtpChange"
                />
                <p class="mpr-hint">{{ t('minecraft.passwordReset.confirm.otpHint') }}</p>
                <p v-if="otpExpired" class="mpr-hint mpr-hint-warn">
                  {{ t('minecraft.passwordReset.confirm.otpExpired') }}
                </p>
                <p v-else-if="otpExpiresAt > 0" class="mpr-hint">
                  {{ t('minecraft.passwordReset.confirm.otpExpires', { seconds: otpRemain }) }}
                </p>
              </div>

              <div v-if="credentialState === 'credential'" class="mpr-field">
                <PasswordField
                  id="mpr-site-password"
                  v-model="sitePassword"
                  :label="t('minecraft.passwordReset.confirm.sitePasswordLabel')"
                  autocomplete="current-password"
                  :disabled="confirming || requestingOtp"
                  :revealable="false"
                />
                <p class="mpr-hint">
                  {{ t('minecraft.passwordReset.confirm.sitePasswordHint') }}
                </p>
              </div>
              <p v-else-if="credentialState === 'oauth'" class="mpr-hint">
                {{ t('minecraft.passwordReset.confirm.oauthHint') }}
              </p>
              <p v-else-if="credentialState === 'checking'" class="mpr-hint">
                {{ t('minecraft.passwordReset.confirm.detecting') }}
              </p>
              <div v-else class="mpr-detect">
                <p class="mpr-hint mpr-hint-warn">
                  {{ t('minecraft.passwordReset.confirm.detectFailed') }}
                </p>
                <button type="button" class="mpr-btn" @click="detectCredential">
                  {{ t('minecraft.passwordReset.confirm.redetect') }}
                </button>
              </div>

              <div class="mpr-actions">
                <button type="submit" class="mpr-btn mpr-btn-primary" :disabled="!canConfirm">
                  {{
                    confirming
                      ? t('minecraft.passwordReset.confirm.submitting')
                      : t('minecraft.passwordReset.confirm.submit')
                  }}
                </button>
                <button
                  type="button"
                  class="mpr-btn"
                  :disabled="requestingOtp || confirming || rateLimited || cooldownRemain > 0"
                  @click="requestOtp"
                >
                  {{
                    requestingOtp
                      ? t('minecraft.passwordReset.idle.sending')
                      : cooldownRemain > 0
                        ? t('minecraft.passwordReset.confirm.resendIn', { seconds: cooldownRemain })
                        : t('minecraft.passwordReset.confirm.resend')
                  }}
                </button>
              </div>
            </form>

            <!-- password：后端 confirmed 且内存仍持有 ticket 才能设置新密码 -->
            <form
              v-else-if="stage === 'password'"
              class="mpr-form"
              novalidate
              @submit.prevent="complete"
            >
              <p class="mpr-step">{{ t('minecraft.passwordReset.password.heading') }}</p>
              <p v-if="ticketRemain > 0" class="mpr-hint">
                {{ t('minecraft.passwordReset.password.ticketExpires', { seconds: ticketRemain }) }}
              </p>
              <p v-if="passwordLocked" class="mpr-note">
                {{ t('minecraft.passwordReset.password.locked') }}
              </p>
              <p v-if="retryExhausted" class="mpr-note">
                {{ t('minecraft.passwordReset.password.retryExhausted') }}
              </p>

              <div class="mpr-field">
                <PasswordField
                  id="mpr-new-password"
                  v-model="newPassword"
                  :label="t('minecraft.passwordReset.password.newLabel')"
                  autocomplete="new-password"
                  :disabled="submitting || passwordLocked"
                />
                <p class="mpr-hint">{{ t('minecraft.passwordReset.password.newHint') }}</p>
              </div>
              <PasswordField
                id="mpr-confirm-password"
                v-model="confirmPassword"
                :label="t('minecraft.passwordReset.password.confirmLabel')"
                autocomplete="new-password"
                :disabled="submitting || passwordLocked"
              />

              <div class="mpr-actions">
                <button
                  v-if="!retryExhausted"
                  type="submit"
                  class="mpr-btn mpr-btn-primary"
                  :disabled="submitting || rateLimited"
                >
                  {{
                    submitting
                      ? t('minecraft.passwordReset.password.submitting')
                      : passwordLocked
                        ? t('minecraft.passwordReset.password.retrySame')
                        : t('minecraft.passwordReset.password.submit')
                  }}
                </button>
                <button
                  v-if="passwordLocked"
                  type="button"
                  class="mpr-btn"
                  :disabled="syncing || submitting"
                  @click="requery"
                >
                  {{
                    syncing
                      ? t('minecraft.passwordReset.password.requerying')
                      : t('minecraft.passwordReset.password.requery')
                  }}
                </button>
              </div>
            </form>

            <!-- dispatching：后端已受理，轮询真实状态 -->
            <div v-else-if="stage === 'dispatching'" class="mpr-status">
              <p class="mpr-step">{{ t('minecraft.passwordReset.dispatching.heading') }}</p>
              <p class="mpr-desc">{{ t('minecraft.passwordReset.dispatching.desc') }}</p>
              <div class="mpr-progress" aria-hidden="true"><span class="mpr-progress-bar" /></div>
              <p v-if="dispatchRemain > 0" class="mpr-hint">
                {{ t('minecraft.passwordReset.dispatching.expires', { seconds: dispatchRemain }) }}
              </p>
            </div>

            <!-- result：终态（succeeded / failed / expired / cancelled） -->
            <div v-else-if="stage === 'result'" class="mpr-status">
              <p class="mpr-result" :data-status="status?.status" role="status">
                {{ resultTitle }}
              </p>
              <p v-if="status?.status === 'succeeded'" class="mpr-desc">
                {{ t('minecraft.passwordReset.result.succeededDesc') }}
              </p>
              <p v-else-if="failureText" class="mpr-desc">{{ failureText }}</p>
              <div class="mpr-actions">
                <button
                  v-if="status?.status === 'succeeded'"
                  type="button"
                  class="mpr-btn mpr-btn-primary"
                  @click="requestClose"
                >
                  {{ t('minecraft.passwordReset.result.done') }}
                </button>
                <!-- 终态也允许重新发起（含成功后再重置）；关闭结果后本地流程指针会被清掉 -->
                <button
                  type="button"
                  class="mpr-btn"
                  :class="{ 'mpr-btn-primary': status?.status !== 'succeeded' }"
                  :disabled="requestingOtp || rateLimited || cooldownRemain > 0"
                  @click="requestOtp"
                >
                  {{
                    requestingOtp
                      ? t('minecraft.passwordReset.idle.sending')
                      : t('minecraft.passwordReset.result.restart')
                  }}
                </button>
                <button
                  v-if="status?.status !== 'succeeded'"
                  type="button"
                  class="mpr-btn"
                  :disabled="syncing || requestingOtp"
                  @click="requery"
                >
                  {{
                    syncing
                      ? t('minecraft.passwordReset.password.requerying')
                      : t('minecraft.passwordReset.result.requery')
                  }}
                </button>
              </div>
            </div>

            <!-- ticketLost：后端 confirmed，但 ticket 只在内存、已随刷新 / 关闭丢失 -->
            <div v-else class="mpr-status">
              <p class="mpr-step">{{ t('minecraft.passwordReset.ticketLost.heading') }}</p>
              <p class="mpr-desc">{{ t('minecraft.passwordReset.ticketLost.desc') }}</p>
              <p v-if="ticketRemain > 0" class="mpr-hint">
                {{ t('minecraft.passwordReset.ticketLost.expires', { seconds: ticketRemain }) }}
              </p>
              <p v-else class="mpr-hint mpr-hint-warn">
                {{ t('minecraft.passwordReset.ticketLost.expired') }}
              </p>
              <p v-if="blockedByBackend" class="mpr-note">
                {{ t('minecraft.passwordReset.ticketLost.blocked') }}
              </p>
              <div class="mpr-actions">
                <button
                  type="button"
                  class="mpr-btn mpr-btn-primary"
                  :disabled="requestingOtp || rateLimited || cooldownRemain > 0 || ticketRemain > 0"
                  @click="requestOtp"
                >
                  {{
                    requestingOtp
                      ? t('minecraft.passwordReset.idle.sending')
                      : t('minecraft.passwordReset.ticketLost.restart')
                  }}
                </button>
                <button
                  type="button"
                  class="mpr-btn"
                  :disabled="syncing || requestingOtp"
                  @click="requery"
                >
                  {{
                    syncing
                      ? t('minecraft.passwordReset.password.requerying')
                      : t('minecraft.passwordReset.ticketLost.requery')
                  }}
                </button>
              </div>
            </div>
          </template>

          <p v-if="errorMsg" class="mpr-error" role="alert">{{ errorMsg }}</p>
          <RouterLink
            v-if="errorLink === 'security'"
            class="mpr-link"
            to="/settings/security"
            @click="emit('close')"
          >
            {{ t('minecraft.passwordReset.securityLink') }}
          </RouterLink>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CodeSlots from '@/components/bits/CodeSlots.vue'
import PasswordField from '@/components/account/PasswordField.vue'
import { errorToResetAt, isAppError } from '@/lib/api'
import {
  clearStoredPlayerPasswordReset,
  isTerminalStatus,
  readStoredPlayerPasswordReset,
  writeStoredPlayerPasswordReset,
} from '@/lib/player-password-reset'
import { UNAUTH_CODES, useAuthStore } from '@/stores/auth'
import { useNexusStore } from '@/stores/nexus'
import { useToastStore } from '@/stores/toast'
import type { AppError } from '@/types/auth'
import type { MinecraftAccount, PlayerPasswordResetStatusView } from '@/types/nexus'

/**
 * Minecraft 玩家登录密码重置弹窗（玩家登录密码，不是网站密码）。
 *
 * 职责边界：UI 只做交互与局部流程；接口全走 nexus store 的四个薄方法；阶段由后端
 * 状态接口与成功响应驱动。OTP / ticket / 网站密码 / 新密码只在组件内存里，
 * 绝不写 localStorage / sessionStorage / Pinia / URL / console。
 *
 * 阶段：idle → confirm → password → dispatching → result；ticketLost 是
 * 「后端 confirmed 但内存 ticket 已丢失」的只读呈现态，不伪造凭据。
 */
const props = defineProps<{ account: MinecraftAccount }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const nexus = useNexusStore()
const auth = useAuthStore()
const toast = useToastStore()

type Stage = 'idle' | 'confirm' | 'password' | 'dispatching' | 'result' | 'ticketLost'
/** 登录方式识别：请求失败 ≠ 纯 OAuth，未知时禁止提交确认 */
type CredentialState = 'checking' | 'credential' | 'oauth' | 'unknown'

const OTP_LENGTH = 6
const OTP_RE = /^\d{6}$/
const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 128
/** 本地发码冷却：与服务端按用户 60 秒冷却同步禁用按钮（不替代服务端限流） */
const RESEND_COOLDOWN_MS = 60_000
/** 前端轮询节奏（与后端每 15 秒向游戏服重发无关） */
const POLL_INTERVAL_MS = 5_000
/** 状态查询被 429 时最多延后 60 秒 */
const POLL_RATE_LIMIT_MAX_MS = 60_000

/** 文档 §8.4 的全部 failureCode；未知码走通用文案 */
const FAILURE_CODES: ReadonlySet<string> = new Set([
  'plugin_error',
  'apply_failed',
  'invalid_request',
  'key_unavailable',
  'account_changed',
  'premium_recheck',
  'otp_too_many_attempts',
  'ticket_expired',
  'superseded',
  'migrated',
  'unbound',
  'account_deleted',
])

// ---------- 流程状态（resetId 可落盘；凭据只留内存） ----------
const stage = ref<Stage>('idle')
const resetId = ref('')
const status = ref<PlayerPasswordResetStatusView | null>(null)
const maskedEmail = ref('')
const otpExpiresAt = ref(0)
const ticketExpiresAt = ref(0)
const dispatchExpiresAt = ref(0)
const blockedByBackend = ref(false)

const otp = ref('')
const otpError = ref(false)
const sitePassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
/** 一次性 ticket：只在这里活到 complete 提交，不落盘、不进 store */
const ticket = ref('')

const credentialState = ref<CredentialState>('checking')
const requestingOtp = ref(false)
const confirming = ref(false)
const submitting = ref(false)
const syncing = ref(false)
const refreshingList = ref(false)

/** 提交结果不确定：锁定密码输入，只允许查询状态或用同一密码重试 */
const passwordLocked = ref(false)
const uncertain = ref(false)
const lockedRetryUsed = ref(false)
const retryExhausted = ref(false)

const cooldownUntil = ref(0)
const rateLimitUntil = ref(0)
const now = ref(Date.now())
const errorMsg = ref('')
const errorLink = ref<'security' | null>(null)
const closeGuardOpen = ref(false)

const dialogRef = ref<HTMLElement | null>(null)
let previouslyFocused: HTMLElement | null = null

// ---------- 派生 ----------
const isPremium = computed(() => props.account.premiumStatus === 'premium')
const rateLimited = computed(() => now.value < rateLimitUntil.value)
const cooldownRemain = computed(() =>
  Math.max(0, Math.ceil((cooldownUntil.value - now.value) / 1000)),
)
const otpRemain = computed(() => Math.max(0, Math.ceil((otpExpiresAt.value - now.value) / 1000)))
const ticketRemain = computed(() =>
  Math.max(0, Math.ceil((ticketExpiresAt.value - now.value) / 1000)),
)
const dispatchRemain = computed(() =>
  Math.max(0, Math.ceil((dispatchExpiresAt.value - now.value) / 1000)),
)
const otpExpired = computed(
  () => stage.value === 'confirm' && otpExpiresAt.value > 0 && otpRemain.value <= 0,
)

const canConfirm = computed(() => {
  if (confirming.value || requestingOtp.value || rateLimited.value) return false
  // 识别中 / 识别失败：不能提交不完整的确认请求
  return credentialState.value !== 'checking' && credentialState.value !== 'unknown'
})

const resultTitle = computed(() => {
  switch (status.value?.status) {
    case 'succeeded':
      return t('minecraft.passwordReset.result.succeeded')
    case 'failed':
      return t('minecraft.passwordReset.result.failed')
    case 'expired':
      return t('minecraft.passwordReset.result.expired')
    case 'cancelled':
      return t('minecraft.passwordReset.result.cancelled')
    default:
      return ''
  }
})

const failureText = computed(() => {
  const code = status.value?.failureCode
  if (!code) return ''
  return FAILURE_CODES.has(code)
    ? t(`minecraft.passwordReset.failure.${code}`)
    : t('minecraft.passwordReset.failure.unknown')
})

// ---------- 凭据与流程清理 ----------
function clearCredentials() {
  ticket.value = ''
  otp.value = ''
  otpError.value = false
  sitePassword.value = ''
  newPassword.value = ''
  confirmPassword.value = ''
}

function unlockPassword() {
  passwordLocked.value = false
  uncertain.value = false
  lockedRetryUsed.value = false
  retryExhausted.value = false
}

function clearFlowPointer() {
  resetId.value = ''
  status.value = null
  maskedEmail.value = ''
  otpExpiresAt.value = 0
  ticketExpiresAt.value = 0
  dispatchExpiresAt.value = 0
  blockedByBackend.value = false
  clearStoredPlayerPasswordReset(props.account.id)
}

/** 回到第一步：清凭据、清流程指针、停轮询 */
function resetFlowToIdle(message: string) {
  stopPolling()
  bumpGeneration()
  clearCredentials()
  clearFlowPointer()
  unlockPassword()
  closeGuardOpen.value = false
  stage.value = 'idle'
  errorMsg.value = message
  errorLink.value = null
}

// ---------- 错误文案（只依赖 code 与文档明确列出的 details） ----------
function detailsNumber(error: AppError, key: string): number | null {
  const raw = error.details?.[key]
  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

function detailsString(error: AppError, key: string): string | null {
  const raw = error.details?.[key]
  return typeof raw === 'string' ? raw : null
}

function messageFor(error: unknown): string {
  const base = 'minecraft.passwordReset.errors'
  if (!isAppError(error)) return t(`${base}.generic`)
  switch (error.code) {
    case 'RATE_LIMITED': {
      const resetAt = errorToResetAt(error)
      return resetAt
        ? t(`${base}.rateLimitedUntil`, { time: new Date(resetAt).toLocaleString() })
        : t(`${base}.rateLimited`)
    }
    case 'PLAYER_PASSWORD_RESET_OTP_INVALID': {
      const remaining = detailsNumber(error, 'remainingAttempts')
      return remaining === null
        ? t(`${base}.otpInvalid`)
        : t(`${base}.otpInvalidRemaining`, { n: remaining })
    }
    case 'INVALID_PASSWORD':
      return t(`${base}.invalidPassword`)
    case 'PLAYER_PASSWORD_RESET_OTP_TOO_MANY_ATTEMPTS':
      return t(`${base}.otpTooManyAttempts`)
    case 'PLAYER_PASSWORD_RESET_EXPIRED':
      return t(`${base}.expired`)
    case 'PASSWORD_WEAK':
      return t(`${base}.passwordWeak`)
    case 'PLAYER_PASSWORD_RESET_UNAVAILABLE':
      return t(`${base}.unavailable`)
    case 'PLAYER_PASSWORD_RESET_CONFLICT':
      return t(`${base}.conflict`)
    case 'MINECRAFT_PLAYER_PREMIUM':
      return t(`${base}.premium`)
    case 'MINECRAFT_PREMIUM_UNKNOWN':
      return detailsString(error, 'premiumStatus') === 'pending'
        ? t(`${base}.premiumPending`)
        : t(`${base}.premiumUnknown`)
    case 'PLAYER_PASSWORD_RESET_NOT_FOUND':
      return t(`${base}.notFound`)
    case 'EMAIL_NOT_VERIFIED':
      return t(`${base}.emailNotVerified`)
    case 'EMAIL_INVALID':
      return t(`${base}.emailInvalid`)
    case 'VALIDATION_ERROR':
      return t(`${base}.validation`)
    case 'MINECRAFT_PLATFORM_UNSUPPORTED':
      return t(`${base}.platformUnsupported`)
    case 'NETWORK_ERROR':
      return t(`${base}.network`)
    default:
      return UNAUTH_CODES.has(error.code) ? t(`${base}.session`) : t(`${base}.generic`)
  }
}

function applyRateLimit(error: unknown) {
  const resetAt = isAppError(error) ? errorToResetAt(error) : null
  if (resetAt !== null) rateLimitUntil.value = Math.max(rateLimitUntil.value, resetAt)
}

/** 账号列表是共享真相源（视图读 store）：资格变化 / 流程不存在时刷新 */
async function refreshAccounts() {
  if (refreshingList.value) return
  refreshingList.value = true
  try {
    await nexus.fetchMyMinecraft(true)
  } catch {
    /* 列表刷新失败不阻断当前提示 */
  } finally {
    refreshingList.value = false
  }
}

// ---------- 登录方式识别（复用 list-accounts，不自行判断账号类型） ----------
let credentialPromise: Promise<void> | null = null

function detectCredential(): Promise<void> {
  if (credentialPromise) return credentialPromise
  credentialState.value = 'checking'
  credentialPromise = (async () => {
    try {
      const list = await auth.fetchLinkedAccounts()
      credentialState.value = list.some((item) => item.providerId === 'credential')
        ? 'credential'
        : 'oauth'
    } catch {
      // 识别失败不能当成纯 OAuth：保持未知并提供重新识别
      credentialState.value = 'unknown'
    } finally {
      credentialPromise = null
    }
  })()
  return credentialPromise
}

// ---------- 轮询（单一定时器 + in-flight 守卫 + 代次号丢弃过期结果） ----------
let generation = 0
let pollActive = false
let pollPaused = false
let pollInFlight = false
let pollTimer: ReturnType<typeof setTimeout> | null = null

function bumpGeneration() {
  generation += 1
}

function clearPollTimer() {
  if (pollTimer !== null) {
    clearTimeout(pollTimer)
    pollTimer = null
  }
}

function stopPolling() {
  if (!pollActive && pollTimer === null) return
  pollActive = false
  pollPaused = false
  clearPollTimer()
  bumpGeneration()
}

function scheduleNextPoll(delayMs: number) {
  clearPollTimer()
  if (!pollActive || pollPaused) return
  pollTimer = setTimeout(() => {
    pollTimer = null
    void pollOnce()
  }, delayMs)
}

/** 不允许重复启动：已在轮询时直接返回 */
function startPolling(immediate: boolean) {
  if (pollActive) return
  pollActive = true
  pollPaused = false
  if (immediate) void pollOnce()
  else scheduleNextPoll(POLL_INTERVAL_MS)
}

function pausePolling() {
  if (!pollActive || pollPaused) return
  pollPaused = true
  clearPollTimer()
}

function resumePolling() {
  if (!pollActive || !pollPaused) return
  pollPaused = false
  void pollOnce()
}

async function pollOnce() {
  if (!pollActive || pollPaused || pollInFlight) return
  const id = resetId.value
  if (!id) {
    stopPolling()
    return
  }
  pollInFlight = true
  const captured = generation
  let nextDelay = POLL_INTERVAL_MS
  try {
    const view = await nexus.fetchPlayerPasswordResetStatus(id)
    if (!pollActive || captured !== generation || id !== resetId.value) return
    if (stage.value === 'dispatching') errorMsg.value = ''
    applyStatus(view)
  } catch (error) {
    if (!pollActive || captured !== generation || id !== resetId.value) return
    if (isAppError(error) && error.code === 'PLAYER_PASSWORD_RESET_NOT_FOUND') {
      handleStatusError(error)
      return
    }
    if (isAppError(error) && error.code === 'RATE_LIMITED') {
      // 429：按 details.resetAt 延后查询（上限 60 秒），不是业务失败
      const resetAt = errorToResetAt(error)
      nextDelay =
        resetAt === null
          ? POLL_RATE_LIMIT_MAX_MS
          : Math.min(Math.max(resetAt - Date.now(), POLL_INTERVAL_MS), POLL_RATE_LIMIT_MAX_MS)
    } else {
      // 网络中断 / 5xx / 401：不当作业务失败，保留轮询能力
      errorMsg.value = messageFor(error)
    }
  } finally {
    pollInFlight = false
  }
  scheduleNextPoll(nextDelay)
}

// ---------- 状态同步 ----------
function enterDispatching(expiresAt: number | null, immediate: boolean) {
  clearCredentials()
  unlockPassword()
  blockedByBackend.value = false
  dispatchExpiresAt.value = expiresAt ?? 0
  stage.value = 'dispatching'
  startPolling(immediate)
}

/** 以真实后端状态驱动阶段；终态立即停轮询并清空凭据 */
function applyStatus(view: PlayerPasswordResetStatusView) {
  if (view.minecraftAccountId !== props.account.id) {
    resetFlowToIdle(t('minecraft.passwordReset.errors.statusNotFound'))
    return
  }
  status.value = view
  if (view.status === 'code_sent') {
    stopPolling()
    clearCredentials()
    unlockPassword()
    blockedByBackend.value = false
    otpExpiresAt.value = view.expiresAt ?? 0
    stage.value = 'confirm'
    void detectCredential()
    return
  }
  if (view.status === 'confirmed') {
    stopPolling()
    ticketExpiresAt.value = view.expiresAt ?? 0
    if (ticket.value) {
      // 内存里仍有 ticket 才能继续设置新密码
      stage.value = 'password'
    } else {
      clearCredentials()
      unlockPassword()
      stage.value = 'ticketLost'
    }
    return
  }
  if (view.status === 'dispatching') {
    enterDispatching(view.expiresAt, false)
    return
  }
  const wasResult = stage.value === 'result'
  stopPolling()
  clearCredentials()
  unlockPassword()
  stage.value = 'result'
  if (view.status === 'succeeded' && !wasResult) {
    toast.success(
      t('minecraft.passwordReset.toast.succeeded'),
      t('minecraft.passwordReset.toast.succeededDesc'),
    )
  }
}

function handleStatusError(error: unknown) {
  if (isAppError(error) && error.code === 'PLAYER_PASSWORD_RESET_NOT_FOUND') {
    // 不存在 / 已解绑 / 账号删除（级联删除行）：清本地记录并刷新账号列表
    resetFlowToIdle(t('minecraft.passwordReset.errors.statusNotFound'))
    void refreshAccounts()
    return
  }
  applyRateLimit(error)
  errorMsg.value = messageFor(error)
}

/** 409 之后重新查询：如实区分「已下发 / 终态 / 仍被占用」 */
function applyConflictMessage(view: PlayerPasswordResetStatusView) {
  if (view.status === 'dispatching') return
  if (isTerminalStatus(view.status)) {
    // completedAt 为空 = 状态接口按有效期推导出的 expired，D1 尚未落终态
    const held = view.completedAt === null
    blockedByBackend.value = held
    errorMsg.value = held
      ? t('minecraft.passwordReset.errors.conflictBlocked')
      : t('minecraft.passwordReset.errors.conflictActive')
    return
  }
  blockedByBackend.value = view.status === 'confirmed'
  errorMsg.value = t('minecraft.passwordReset.errors.conflictActive')
}

async function syncStatus(
  options: { afterConflict?: boolean; silent?: boolean } = {},
): Promise<boolean> {
  const id = resetId.value
  if (!id || syncing.value) return false
  syncing.value = true
  if (!options.silent) {
    errorMsg.value = ''
    errorLink.value = null
  }
  const captured = generation
  try {
    const view = await nexus.fetchPlayerPasswordResetStatus(id)
    if (captured !== generation || id !== resetId.value) return false
    applyStatus(view)
    if (options.afterConflict) applyConflictMessage(view)
    return true
  } catch (error) {
    if (captured !== generation || id !== resetId.value) return false
    handleStatusError(error)
    return false
  } finally {
    syncing.value = false
  }
}

function requery() {
  void syncStatus()
}

// ---------- 第一步：发码 ----------
async function handleOtpError(error: unknown) {
  if (!isAppError(error)) {
    errorMsg.value = messageFor(error)
    return
  }
  switch (error.code) {
    case 'RATE_LIMITED':
      applyRateLimit(error)
      errorMsg.value = messageFor(error)
      return
    case 'PLAYER_PASSWORD_RESET_CONFLICT':
      // 已有 confirmed / dispatching 流程或并发冲突：不自动清掉进行中的流程
      if (resetId.value) {
        await syncStatus({ afterConflict: true })
        return
      }
      errorMsg.value = t('minecraft.passwordReset.errors.conflictActive')
      return
    case 'PLAYER_PASSWORD_RESET_NOT_FOUND':
    case 'MINECRAFT_PLAYER_PREMIUM':
    case 'MINECRAFT_PREMIUM_UNKNOWN':
      resetFlowToIdle(messageFor(error))
      await refreshAccounts()
      return
    case 'EMAIL_NOT_VERIFIED':
    case 'EMAIL_INVALID':
      errorMsg.value = messageFor(error)
      errorLink.value = 'security'
      return
    default:
      errorMsg.value = messageFor(error)
  }
}

async function requestOtp() {
  if (requestingOtp.value || rateLimited.value || now.value < cooldownUntil.value) return
  errorMsg.value = ''
  errorLink.value = null
  requestingOtp.value = true
  try {
    const result = await nexus.requestPlayerPasswordResetOtp(props.account.id)
    // 新流程：旧 code_sent 已被后端 superseded，ticket 属于旧流程，必须重新确认
    stopPolling()
    bumpGeneration()
    clearCredentials()
    unlockPassword()
    blockedByBackend.value = false
    resetId.value = result.resetId
    status.value = null
    writeStoredPlayerPasswordReset(props.account.id, result.resetId)
    maskedEmail.value = result.maskedEmail
    otpExpiresAt.value = Date.now() + result.expiresIn * 1000
    cooldownUntil.value = Date.now() + RESEND_COOLDOWN_MS
    stage.value = 'confirm'
    toast.success(
      t('minecraft.passwordReset.toast.otpSent'),
      t('minecraft.passwordReset.toast.otpSentDesc', { email: result.maskedEmail }),
    )
    void detectCredential()
  } catch (error) {
    await handleOtpError(error)
  } finally {
    requestingOtp.value = false
  }
}

// ---------- 第二步：验证码 + 网站密码二次确认 ----------
async function handleConfirmError(error: unknown) {
  if (!isAppError(error)) {
    errorMsg.value = messageFor(error)
    return
  }
  switch (error.code) {
    case 'PLAYER_PASSWORD_RESET_OTP_INVALID':
      // 保留流程与已输入的验证码（不重置 resetId、不收起码区），只提示剩余次数
      otpError.value = true
      errorMsg.value = messageFor(error)
      return
    case 'INVALID_PASSWORD':
      // 网站密码错误不消费 OTP：保留验证码，显示网站密码框
      credentialState.value = 'credential'
      errorMsg.value = messageFor(error)
      return
    case 'RATE_LIMITED':
      applyRateLimit(error)
      errorMsg.value = messageFor(error)
      return
    case 'PLAYER_PASSWORD_RESET_OTP_TOO_MANY_ATTEMPTS':
    case 'PLAYER_PASSWORD_RESET_EXPIRED':
      resetFlowToIdle(messageFor(error))
      return
    case 'PLAYER_PASSWORD_RESET_NOT_FOUND':
    case 'MINECRAFT_PLAYER_PREMIUM':
    case 'MINECRAFT_PREMIUM_UNKNOWN':
      resetFlowToIdle(messageFor(error))
      await refreshAccounts()
      return
    case 'PLAYER_PASSWORD_RESET_CONFLICT':
      // OTP 已使用 / 状态已变 / 归属变化：先查真实状态再同步阶段
      await syncStatus({ afterConflict: true })
      return
    case 'EMAIL_NOT_VERIFIED':
    case 'EMAIL_INVALID':
      errorMsg.value = messageFor(error)
      errorLink.value = 'security'
      return
    default:
      errorMsg.value = messageFor(error)
  }
}

function onOtpChange(code: string) {
  otp.value = code
  otpError.value = false
}

async function confirm() {
  if (confirming.value || requestingOtp.value || stage.value !== 'confirm' || !resetId.value) return
  if (!canConfirm.value) return
  errorMsg.value = ''
  errorLink.value = null
  // 本地先做基础格式校验（确认端点限流在业务校验之前扣减，不能白烧额度）
  if (!OTP_RE.test(otp.value)) {
    errorMsg.value = t('minecraft.passwordReset.confirm.otpRequired')
    return
  }
  const needsSitePassword = credentialState.value === 'credential'
  if (needsSitePassword && sitePassword.value.length === 0) {
    errorMsg.value = t('minecraft.passwordReset.confirm.sitePasswordRequired')
    return
  }
  confirming.value = true
  try {
    const result = await nexus.confirmPlayerPasswordReset(props.account.id, {
      resetId: resetId.value,
      otp: otp.value,
      ...(needsSitePassword ? { sitePassword: sitePassword.value } : {}),
    })
    // ticket 只在内存里活到 complete；OTP 已消费、网站密码用完即弃
    ticket.value = result.ticket
    ticketExpiresAt.value = result.expiresAt
    otp.value = ''
    otpError.value = false
    sitePassword.value = ''
    unlockPassword()
    stage.value = 'password'
  } catch (error) {
    await handleConfirmError(error)
  } finally {
    confirming.value = false
  }
}

// ---------- 第三步：提交新密码并进入下发 ----------
/**
 * complete 的响应不确定（409 / 500 / 网络异常 / 未知错误）：不得假设后端未执行、
 * 不得换另一个密码重试 —— 先用 resetId 查真实状态。
 */
async function resolveUncertain() {
  uncertain.value = true
  passwordLocked.value = true
  const ok = await syncStatus({ silent: true })
  if (stage.value !== 'password') return
  if (!ok) {
    errorMsg.value = t('minecraft.passwordReset.errors.uncertain')
    return
  }
  // 仍是 confirmed：同 resetId 可能已绑定当前密码指纹 → 只允许同一密码重试一次
  retryExhausted.value = lockedRetryUsed.value
  errorMsg.value = retryExhausted.value
    ? t('minecraft.passwordReset.password.retryExhausted')
    : t('minecraft.passwordReset.password.locked')
}

async function handleCompleteError(error: unknown) {
  if (!isAppError(error)) {
    await resolveUncertain()
    return
  }
  switch (error.code) {
    case 'PASSWORD_WEAK':
    case 'VALIDATION_ERROR':
      // 强度 / 格式检查在 DO 准备之前：ticket 未消费，可继续修改密码
      unlockPassword()
      errorMsg.value = messageFor(error)
      return
    case 'RATE_LIMITED':
      // 限流在读流程之前扣减：请求没有触碰流程
      applyRateLimit(error)
      unlockPassword()
      errorMsg.value = messageFor(error)
      return
    case 'PLAYER_PASSWORD_RESET_UNAVAILABLE':
      // 503：未消费 ticket、D1 仍 confirmed，可在 ticket 过期前重试（保持当前锁定状态）
      errorMsg.value = messageFor(error)
      return
    case 'PLAYER_PASSWORD_RESET_EXPIRED':
      resetFlowToIdle(messageFor(error))
      return
    case 'PLAYER_PASSWORD_RESET_NOT_FOUND':
    case 'MINECRAFT_PLAYER_PREMIUM':
    case 'MINECRAFT_PREMIUM_UNKNOWN':
      resetFlowToIdle(messageFor(error))
      await refreshAccounts()
      return
    default:
      if (UNAUTH_CODES.has(error.code)) {
        // 守卫在业务之前拒绝：请求没有执行
        unlockPassword()
        errorMsg.value = messageFor(error)
        return
      }
      // 409 CONFLICT / 500 / 其他：先查状态，绝不换密码重试
      await resolveUncertain()
  }
}

async function complete() {
  if (submitting.value || rateLimited.value || stage.value !== 'password') return
  if (!ticket.value || !resetId.value) return
  errorMsg.value = ''
  errorLink.value = null
  if (!passwordLocked.value) {
    // 前端只管长度与一致性；强度由后端最终验证
    if (newPassword.value.length < MIN_PASSWORD_LENGTH) {
      errorMsg.value = t('minecraft.passwordReset.password.tooShort')
      return
    }
    if (newPassword.value.length > MAX_PASSWORD_LENGTH) {
      errorMsg.value = t('minecraft.passwordReset.password.tooLong')
      return
    }
    if (newPassword.value !== confirmPassword.value) {
      errorMsg.value = t('minecraft.passwordReset.password.mismatch')
      return
    }
  } else {
    // 锁定后的重试只能用同一密码
    lockedRetryUsed.value = true
  }
  submitting.value = true
  try {
    const result = await nexus.completePlayerPasswordReset(props.account.id, {
      resetId: resetId.value,
      ticket: ticket.value,
      newPassword: newPassword.value,
    })
    // 202：只表示已受理并开始下发 → 清空 ticket 与密码，进入轮询
    clearCredentials()
    unlockPassword()
    blockedByBackend.value = false
    dispatchExpiresAt.value = result.expiresAt
    stage.value = 'dispatching'
    startPolling(true)
  } catch (error) {
    await handleCompleteError(error)
  } finally {
    submitting.value = false
  }
}

// ---------- 关闭、键盘与焦点 ----------
function requestClose() {
  if (stage.value === 'password' && ticket.value) {
    // 凭据保护：关闭会丢失继续设置的 ticket
    closeGuardOpen.value = true
    return
  }
  if (stage.value === 'result') {
    // 终态结果已确认：清掉本地流程指针，下次打开从第一步开始（仍可重新发起新流程）
    resetId.value = ''
    status.value = null
    blockedByBackend.value = false
    clearStoredPlayerPasswordReset(props.account.id)
  }
  emit('close')
}

function forceClose() {
  clearCredentials()
  unlockPassword()
  closeGuardOpen.value = false
  emit('close')
}

function focusableElements(): HTMLElement[] {
  const root = dialogRef.value
  if (!root) return []
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  )
}

function trapFocus(event: KeyboardEvent) {
  const items = focusableElements()
  const root = dialogRef.value
  const first = items[0]
  const last = items[items.length - 1]
  if (!root || !first || !last) {
    event.preventDefault()
    root?.focus()
    return
  }
  const active = document.activeElement
  const inside = active instanceof HTMLElement && root.contains(active)
  if (event.shiftKey) {
    if (!inside || active === first) {
      event.preventDefault()
      last.focus()
    }
    return
  }
  if (!inside || active === last) {
    event.preventDefault()
    first.focus()
  }
}

function onWindowKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    if (closeGuardOpen.value) {
      closeGuardOpen.value = false
      return
    }
    requestClose()
    return
  }
  if (event.key === 'Tab') trapFocus(event)
}

function onVisibilityChange() {
  if (document.visibilityState === 'hidden') pausePolling()
  else resumePolling()
}

function onOffline() {
  pausePolling()
}

function onOnline() {
  resumePolling()
}

// ---------- 倒计时（单一定时器） ----------
let tickTimer: ReturnType<typeof setInterval> | null = null
let expiring = false

/** ticket 到期：凭据立即作废，按真实状态重新同步（不伪造、不隐藏错误） */
async function onTicketExpired() {
  clearCredentials()
  unlockPassword()
  const ok = await syncStatus({ silent: true })
  if (!ok && stage.value === 'password') {
    resetFlowToIdle(t('minecraft.passwordReset.errors.expired'))
  }
}

function checkExpiries() {
  if (expiring || ticketExpiresAt.value <= 0 || now.value < ticketExpiresAt.value) return
  if (stage.value !== 'password' && stage.value !== 'ticketLost') return
  expiring = true
  const task = stage.value === 'password' ? onTicketExpired() : syncStatus({ silent: true })
  void task.finally(() => {
    expiring = false
  })
}

onMounted(async () => {
  previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
  window.addEventListener('keydown', onWindowKeydown)
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('online', onOnline)
  window.addEventListener('offline', onOffline)
  tickTimer = setInterval(() => {
    now.value = Date.now()
    checkExpiries()
  }, 1000)

  // 恢复：同步读本地流程指针并**立刻**发起状态查询（用户操作不可能插到它前面）；
  // 之后若用户发起新流程，requestOtp 会推进代次号，在途的恢复结果即被丢弃。
  const stored = readStoredPlayerPasswordReset(props.account.id)
  let restore: Promise<boolean> | null = null
  if (stored) {
    resetId.value = stored.resetId
    restore = syncStatus()
  }

  await nextTick()
  dialogRef.value?.focus()
  if (restore) await restore
})

onUnmounted(() => {
  stopPolling()
  if (tickTimer !== null) {
    clearInterval(tickTimer)
    tickTimer = null
  }
  window.removeEventListener('keydown', onWindowKeydown)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  window.removeEventListener('online', onOnline)
  window.removeEventListener('offline', onOffline)
  // 凭据不离开组件内存；关闭后把焦点还给触发元素
  clearCredentials()
  previouslyFocused?.focus()
  previouslyFocused = null
})
</script>

<style scoped>
/* 弹窗壳沿用 mc-dialog 的实际实现（Teleport to body + role=dialog + aria-modal），
   独立 mpr- 前缀，不改动 MinecraftView 现有样式。 */
.mpr-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background: rgba(0, 0, 0, 0.55);
  overflow-y: auto;
}

.mpr-dialog {
  width: 100%;
  max-width: 28rem;
  background: var(--background-color);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  overflow: hidden;
}

.mpr-dialog:focus {
  outline: none;
}

.mpr-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.85rem 1.1rem;
  border-bottom: 1px solid var(--border-color);
}

.mpr-header-text {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
}

.mpr-title {
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--text-color);
}

.mpr-player {
  font-size: 0.78rem;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mpr-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--text-secondary);
  cursor: pointer;
}
.mpr-close:hover {
  color: var(--text-color);
}
.mpr-close svg {
  width: 16px;
  height: 16px;
}

.mpr-body {
  padding: 1.25rem 1.1rem 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.mpr-form,
.mpr-status,
.mpr-guard {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.mpr-step {
  margin: 0;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-secondary);
}

.mpr-desc {
  margin: 0;
  font-size: 0.85rem;
  line-height: 1.6;
  color: var(--text-secondary);
}

.mpr-intro {
  margin: 0;
  padding: 0 0 0 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  font-size: 0.85rem;
  line-height: 1.6;
  color: var(--text-secondary);
}

.mpr-field,
.mpr-otp,
.mpr-detect {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.mpr-label {
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--text-color);
}

.mpr-hint {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.6;
  color: var(--text-secondary);
}

.mpr-hint-warn {
  color: var(--error-color, #e5484d);
}

/* 验证码错误：保留已输入的数字，只把格子染红（CodeSlots 自带 error 态会清空输入） */
.mpr-otp.is-error :deep(.cs-slot) {
  background: color-mix(in srgb, var(--error-color, #e5484d) 18%, transparent);
}

.mpr-note {
  margin: 0;
  padding: 0.75rem 0.9rem;
  border: 1px solid color-mix(in srgb, #d4a72c 45%, transparent);
  background: color-mix(in srgb, #d4a72c 10%, transparent);
  border-radius: 8px;
  font-size: 0.85rem;
  line-height: 1.55;
  color: var(--text-color);
}

.mpr-guard-title {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--text-color);
}

.mpr-result {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--text-color);
}
.mpr-result[data-status='succeeded'] {
  color: var(--primary-color);
}
.mpr-result[data-status='failed'],
.mpr-result[data-status='expired'],
.mpr-result[data-status='cancelled'] {
  color: var(--error-color, #e5484d);
}

.mpr-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.mpr-btn {
  padding: 0.5rem 0.95rem;
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-color);
  font-family: inherit;
  font-size: 0.86rem;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease;
}
.mpr-btn:hover:not(:disabled) {
  background: color-mix(in srgb, var(--text-secondary) 8%, transparent);
}
.mpr-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.mpr-btn-primary {
  background: var(--primary-color);
  border-color: var(--primary-color);
  color: #fff;
}
.mpr-btn-primary:hover:not(:disabled) {
  background: var(--primary-color);
  opacity: 0.92;
}
.mpr-btn-danger {
  background: var(--error-color, #e5484d);
  border-color: var(--error-color, #e5484d);
  color: #fff;
}
.mpr-btn-danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--error-color, #e5484d) 88%, #000);
}

.mpr-close:focus-visible,
.mpr-btn:focus-visible,
.mpr-link:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--vercel-focus-blue));
  outline-offset: 2px;
}

.mpr-error {
  margin: 0;
  padding: 0.75rem 0.9rem;
  border-left: 2px solid var(--error-color, #e5484d);
  background: color-mix(in srgb, var(--error-color, #e5484d) 6%, transparent);
  font-size: 0.85rem;
  line-height: 1.6;
  color: var(--error-color, #e5484d);
}

.mpr-link {
  align-self: flex-start;
  font-size: 0.85rem;
  color: var(--primary-color);
  text-decoration: none;
}
.mpr-link:hover {
  text-decoration: underline;
}

/* ---------- 下发中进度条（纯装饰，状态以文案与轮询为准） ---------- */
.mpr-progress {
  position: relative;
  height: 3px;
  border-radius: 99px;
  background: color-mix(in srgb, var(--text-secondary) 18%, transparent);
  overflow: hidden;
}
.mpr-progress-bar {
  position: absolute;
  inset: 0 auto 0 0;
  width: 40%;
  border-radius: inherit;
  background: var(--primary-color);
  animation: mpr-progress-slide 1.6s ease-in-out infinite;
}

@keyframes mpr-progress-slide {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(250%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .mpr-progress-bar {
    animation: none;
    width: 100%;
    opacity: 0.4;
  }
}

@media (max-width: 896px) {
  .mpr-overlay {
    padding: 6vh 0.9rem 2rem;
    /* flex 居中 + overflow-y:auto 会裁掉高于视口的弹层顶部且滚不回去 */
    align-items: flex-start;
  }
  .mpr-actions {
    flex-direction: column-reverse;
  }
  .mpr-actions .mpr-btn {
    width: 100%;
  }
}
</style>
