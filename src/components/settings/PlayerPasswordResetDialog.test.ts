/**
 * 玩家登录密码重置弹窗（`PlayerPasswordResetDialog.vue`）行为测试。
 *
 * 沿用 `ChangePassword.test.ts` 的体系：createPinia + `vi.spyOn(store, …)` + CodeSlots
 * 的键盘录入；轮询与倒计时用 fake timers。断言落在**行为**上：阶段切换、凭据清理、
 * 轮询生命周期、错误分支与内存流程指针，而不是只验证方法被调用。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import PlayerPasswordResetDialog from './PlayerPasswordResetDialog.vue'
import zh from '@/i18n/locales/zh'
import {
  pruneStoredPlayerPasswordResets,
  readStoredPlayerPasswordReset,
  writeStoredPlayerPasswordReset,
} from '@/lib/player-password-reset'
import { useAuthStore, type LinkedAccount } from '@/stores/auth'
import { useNexusStore } from '@/stores/nexus'
import { useToastStore } from '@/stores/toast'
import type { AppError } from '@/types/auth'
import type {
  MinecraftAccount,
  PlayerPasswordResetCompleteInput,
  PlayerPasswordResetConfirmInput,
  PlayerPasswordResetConfirmResult,
  PlayerPasswordResetDispatchResult,
  PlayerPasswordResetOtpResult,
  PlayerPasswordResetStatus,
  PlayerPasswordResetStatusView,
} from '@/types/nexus'

const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })

const NOW = 1_790_000_000_000
const RESET_ID = 'mcp_reset_1'
const OTP_CODE = '123456'
const SITE_PASSWORD = 'SitePass#2026'
const NEW_PASSWORD = 'GameNewPass#2026'
const TICKET = 'ticket-0123456789abcdefghijklmnopqrstuvwxyz-ABCDEF'

const ACCOUNT: MinecraftAccount = {
  id: 'mc_account_1',
  uuid: '10000000-0000-4000-8000-000000000001',
  name: 'Game001',
  platform: 'java',
  verifiedAt: NOW,
  createdAt: NOW,
  isMain: true,
  premiumStatus: 'cracked',
}

const CREDENTIAL_ACCOUNTS: LinkedAccount[] = [
  { id: 'acc_1', providerId: 'credential', accountId: 'cred_1' },
]
const OAUTH_ACCOUNTS: LinkedAccount[] = [{ id: 'acc_2', providerId: 'github', accountId: 'gh_1' }]

const OTP_RESULT: PlayerPasswordResetOtpResult = {
  resetId: RESET_ID,
  expiresIn: 600,
  maskedEmail: 'ab****@qq.com',
}

function confirmResult(): PlayerPasswordResetConfirmResult {
  return { ticket: TICKET, expiresAt: NOW + 600_000, expiresIn: 600 }
}

function completeResult(): PlayerPasswordResetDispatchResult {
  return {
    resetId: RESET_ID,
    status: 'dispatching',
    retryIntervalSeconds: 15,
    expiresAt: NOW + 900_000,
  }
}

function statusView(
  status: PlayerPasswordResetStatus,
  overrides: Partial<PlayerPasswordResetStatusView> = {},
): PlayerPasswordResetStatusView {
  return {
    resetId: RESET_ID,
    minecraftAccountId: ACCOUNT.id,
    playerName: ACCOUNT.name,
    status,
    expiresAt: null,
    retryIntervalSeconds: status === 'dispatching' ? 15 : null,
    failureCode: null,
    completedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  }
}

function appError(code: string, details?: Record<string, unknown>): AppError {
  return details ? { code, details } : { code }
}

function rejectWith(code: string, details?: Record<string, unknown>) {
  return async () => {
    throw appError(code, details)
  }
}

interface MountOptions {
  account?: MinecraftAccount
  otp?: (id: string) => Promise<PlayerPasswordResetOtpResult>
  confirm?: (
    id: string,
    input: PlayerPasswordResetConfirmInput,
  ) => Promise<PlayerPasswordResetConfirmResult>
  complete?: (
    id: string,
    input: PlayerPasswordResetCompleteInput,
  ) => Promise<PlayerPasswordResetDispatchResult>
  status?: (resetId: string) => Promise<PlayerPasswordResetStatusView>
  linked?: () => Promise<LinkedAccount[]>
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

const mounted: VueWrapper[] = []

function mountDialog(options: MountOptions = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const nexus = useNexusStore()
  const auth = useAuthStore()
  vi.spyOn(nexus, 'requestPlayerPasswordResetOtp').mockImplementation(
    options.otp ?? (async () => OTP_RESULT),
  )
  vi.spyOn(nexus, 'confirmPlayerPasswordReset').mockImplementation(
    options.confirm ?? (async () => confirmResult()),
  )
  vi.spyOn(nexus, 'completePlayerPasswordReset').mockImplementation(
    options.complete ?? (async () => completeResult()),
  )
  vi.spyOn(nexus, 'fetchPlayerPasswordResetStatus').mockImplementation(
    options.status ?? (async () => statusView('dispatching', { expiresAt: NOW + 900_000 })),
  )
  vi.spyOn(nexus, 'fetchMyMinecraft').mockImplementation(async () => [options.account ?? ACCOUNT])
  vi.spyOn(auth, 'fetchLinkedAccounts').mockImplementation(
    options.linked ?? (async () => CREDENTIAL_ACCOUNTS),
  )
  const wrapper = mount(PlayerPasswordResetDialog, {
    props: { account: options.account ?? ACCOUNT },
    global: { plugins: [pinia, i18n], stubs: { RouterLink: true } },
  })
  mounted.push(wrapper)
  return { wrapper, nexus, auth, toast: useToastStore() }
}

// ---------- DOM 辅助（弹窗 Teleport 到 body） ----------
function $(selector: string): HTMLElement {
  const el = document.body.querySelector<HTMLElement>(selector)
  if (!el) throw new Error(`未找到元素：${selector}`)
  return el
}

function exists(selector: string): boolean {
  return document.body.querySelector(selector) !== null
}

function input(selector: string): HTMLInputElement {
  return $(selector) as HTMLInputElement
}

function findButton(label: string): HTMLButtonElement | null {
  return (
    Array.from(document.body.querySelectorAll('button')).find(
      (el) => (el.textContent ?? '').trim() === label,
    ) ?? null
  )
}

function button(label: string): HTMLButtonElement {
  const el = findButton(label)
  if (!el) throw new Error(`未找到按钮：${label}`)
  return el
}

function bodyText(): string {
  return document.body.textContent ?? ''
}

function setValue(selector: string, value: string): void {
  const el = input(selector)
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

function submit(): void {
  $('form.mpr-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

async function typeOtp(code = OTP_CODE): Promise<void> {
  const el = input('.cs-input')
  for (const ch of code) {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true }))
  }
}

function otpDigits(): string {
  return Array.from(document.body.querySelectorAll('.cs-slot-digit'))
    .map((el) => el.textContent ?? '')
    .join('')
}

function storageDump(): string {
  const entries: string[] = []
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i)
    if (key) entries.push(`${key}=${localStorage.getItem(key) ?? ''}`)
  }
  return entries.join('|')
}

function readStored() {
  return readStoredPlayerPasswordReset(ACCOUNT.id)
}

function setVisibility(state: 'hidden' | 'visible'): void {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

function setOnline(online: boolean): void {
  Object.defineProperty(window.navigator, 'onLine', { value: online, configurable: true })
  window.dispatchEvent(new Event(online ? 'online' : 'offline'))
}

/** 让出微任务 + Vue 渲染（fake timers 下不能用基于 setTimeout 的 flushPromises） */
async function settle(rounds = 40): Promise<void> {
  for (let i = 0; i < rounds; i += 1) await Promise.resolve()
  await nextTick()
  for (let i = 0; i < 10; i += 1) await Promise.resolve()
}

async function advance(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms)
  await settle()
}

// ---------- 流程捷径 ----------
const LABEL = zh.minecraft.passwordReset

async function sendOtp(): Promise<void> {
  button(LABEL.idle.send).click()
  await settle()
}

async function toPasswordStage(): Promise<void> {
  await sendOtp()
  await typeOtp()
  setValue('#mpr-site-password', SITE_PASSWORD)
  submit()
  await settle()
}

async function fillNewPassword(password = NEW_PASSWORD): Promise<void> {
  setValue('#mpr-new-password', password)
  setValue('#mpr-confirm-password', password)
}

async function toDispatchingStage(): Promise<void> {
  await toPasswordStage()
  await fillNewPassword()
  submit()
  await settle()
}

beforeEach(() => {
  localStorage.clear()
  pruneStoredPlayerPasswordResets([])
  vi.useFakeTimers({
    now: NOW,
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  })
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    try {
      wrapper.unmount()
    } catch {
      /* 已卸载 */
    }
  }
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
  pruneStoredPlayerPasswordResets([])
})

describe('PlayerPasswordResetDialog：正常流程', () => {
  it('初始说明：只改游戏密码 / 不改网站密码 / 不退出网站；不落盘、不发任何请求', async () => {
    const { nexus, auth } = mountDialog()
    await settle()

    const items = Array.from(document.body.querySelectorAll('.mpr-intro li')).map((el) =>
      (el.textContent ?? '').trim(),
    )
    expect(items).toEqual([LABEL.intro.scope, LABEL.intro.site, LABEL.intro.session])
    expect(button(LABEL.idle.send).disabled).toBe(false)
    expect(exists('.cs-input')).toBe(false)
    expect(localStorage.length).toBe(0)
    expect(vi.mocked(nexus.requestPlayerPasswordResetOtp)).not.toHaveBeenCalled()
    expect(vi.mocked(nexus.fetchPlayerPasswordResetStatus)).not.toHaveBeenCalled()
    expect(vi.mocked(auth.fetchLinkedAccounts)).not.toHaveBeenCalled()
  })

  it('发码成功：进入验证码步骤、提示打码邮箱、仅记录内存流程指针并 toast', async () => {
    const { nexus, toast } = mountDialog()
    await settle()
    await sendOtp()

    expect(vi.mocked(nexus.requestPlayerPasswordResetOtp)).toHaveBeenCalledWith(ACCOUNT.id)
    expect(exists('.cs-input')).toBe(true)
    expect(bodyText()).toContain(OTP_RESULT.maskedEmail)
    expect(readStored()).toEqual({ accountId: ACCOUNT.id, resetId: RESET_ID })
    expect(localStorage.length).toBe(0)
    expect(toast.items[toast.items.length - 1]?.title).toBe(LABEL.toast.otpSent)
  })

  it('确认成功：提交 resetId + 6 位验证码 + 网站密码，进入新密码表单', async () => {
    const { nexus } = mountDialog()
    await toPasswordStage()

    expect(vi.mocked(nexus.confirmPlayerPasswordReset)).toHaveBeenCalledWith(ACCOUNT.id, {
      resetId: RESET_ID,
      otp: OTP_CODE,
      sitePassword: SITE_PASSWORD,
    })
    expect(exists('#mpr-new-password')).toBe(true)
    expect(exists('#mpr-confirm-password')).toBe(true)
    expect(exists('.cs-input')).toBe(false)
    expect(bodyText()).toContain(LABEL.password.heading)
  })

  it('提交成功（202）：带 ticket 与新密码调用 complete，清空凭据进入下发', async () => {
    const { nexus } = mountDialog()
    await toDispatchingStage()

    expect(vi.mocked(nexus.completePlayerPasswordReset)).toHaveBeenCalledWith(ACCOUNT.id, {
      resetId: RESET_ID,
      ticket: TICKET,
      newPassword: NEW_PASSWORD,
    })
    expect(exists('#mpr-new-password')).toBe(false)
    expect(exists('.mpr-progress')).toBe(true)
    expect(storageDump()).not.toContain(TICKET)
    expect(storageDump()).not.toContain(NEW_PASSWORD)
  })

  it('下发中：受理后立即查一次状态，之后每 5 秒轮询一次（单一轮询链）', async () => {
    const { nexus } = mountDialog()
    await toDispatchingStage()

    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)
    expect(status).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 3; i += 1) await advance(5_000)
    expect(status).toHaveBeenCalledTimes(4)
    expect(status).toHaveBeenLastCalledWith(RESET_ID)
  })

  it('成功终态：展示成功文案、停止轮询、清空凭据', async () => {
    let calls = 0
    const { nexus, toast } = mountDialog({
      status: async () => {
        calls += 1
        return calls === 1
          ? statusView('dispatching', { expiresAt: NOW + 900_000 })
          : statusView('succeeded', { completedAt: NOW })
      },
    })
    await toDispatchingStage()
    await advance(5_000)

    expect($('.mpr-result').dataset.status).toBe('succeeded')
    expect(bodyText()).toContain(LABEL.result.succeeded)
    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)
    const before = status.mock.calls.length
    await advance(30_000)
    expect(status.mock.calls.length).toBe(before)
    expect(toast.items[toast.items.length - 1]?.title).toBe(LABEL.toast.succeeded)
  })

  it('失败终态：展示失败标题与 failureCode 文案，停止轮询，可重新发起', async () => {
    let calls = 0
    const { nexus } = mountDialog({
      status: async () => {
        calls += 1
        return calls === 1
          ? statusView('dispatching', { expiresAt: NOW + 900_000 })
          : statusView('failed', { failureCode: 'apply_failed', completedAt: NOW })
      },
    })
    await toDispatchingStage()
    await advance(5_000)

    expect($('.mpr-result').dataset.status).toBe('failed')
    expect(bodyText()).toContain(LABEL.result.failed)
    expect(bodyText()).toContain(LABEL.failure.apply_failed)
    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)
    const before = status.mock.calls.length
    await advance(30_000)
    expect(status.mock.calls.length).toBe(before)
    expect(findButton(LABEL.result.restart)).not.toBeNull()
  })

  it('重新发码：成功后采用新 resetId、清空已输入验证码并进入 60 秒冷却', async () => {
    let calls = 0
    const { nexus } = mountDialog({
      otp: async () => {
        calls += 1
        return { ...OTP_RESULT, resetId: `mcp_reset_${calls}` }
      },
    })
    await sendOtp()
    await typeOtp()

    const resend = button(LABEL.confirm.resendIn.replace('{seconds}', '60'))
    expect(resend.disabled).toBe(true)
    await advance(60_000)
    button(LABEL.confirm.resend).click()
    await settle()

    expect(vi.mocked(nexus.requestPlayerPasswordResetOtp)).toHaveBeenCalledTimes(2)
    expect(readStored()?.resetId).toBe('mcp_reset_2')

    // 旧验证码已作废：重新录入的 6 位就是完整验证码（不是追加在旧码后面）
    await typeOtp('654321')
    setValue('#mpr-site-password', SITE_PASSWORD)
    submit()
    await settle()
    expect(vi.mocked(nexus.confirmPlayerPasswordReset)).toHaveBeenCalledWith(ACCOUNT.id, {
      resetId: 'mcp_reset_2',
      otp: '654321',
      sitePassword: SITE_PASSWORD,
    })
  })

  it('防重复提交：请求进行中再次提交不会重复调用接口', async () => {
    const fresh = mountDialog()
    await settle()
    button(LABEL.idle.send).click()
    button(LABEL.idle.send).click()
    await settle()
    expect(vi.mocked(fresh.nexus.requestPlayerPasswordResetOtp)).toHaveBeenCalledTimes(1)
    fresh.wrapper.unmount()

    const { nexus } = mountDialog()
    await toPasswordStage()
    await fillNewPassword()

    submit()
    submit()
    await settle()
    expect(vi.mocked(nexus.completePlayerPasswordReset)).toHaveBeenCalledTimes(1)
  })
})

describe('PlayerPasswordResetDialog：登录方式识别', () => {
  it('纯 OAuth：识别到无 credential 时不显示网站密码框，确认请求省略 sitePassword', async () => {
    const { nexus } = mountDialog({ linked: async () => OAUTH_ACCOUNTS })
    await sendOtp()

    expect(exists('#mpr-site-password')).toBe(false)
    expect(bodyText()).toContain(LABEL.confirm.oauthHint)
    await typeOtp()
    submit()
    await settle()

    expect(vi.mocked(nexus.confirmPlayerPasswordReset)).toHaveBeenCalledWith(ACCOUNT.id, {
      resetId: RESET_ID,
      otp: OTP_CODE,
    })
    expect(exists('#mpr-new-password')).toBe(true)
  })

  it('识别失败：不能当作纯 OAuth，禁止提交并提供重新识别', async () => {
    let attempts = 0
    const { nexus, auth } = mountDialog({
      linked: async () => {
        attempts += 1
        if (attempts === 1) throw appError('NETWORK_ERROR')
        return CREDENTIAL_ACCOUNTS
      },
    })
    await sendOtp()

    expect(bodyText()).toContain(LABEL.confirm.detectFailed)
    expect(button(LABEL.confirm.submit).disabled).toBe(true)
    await typeOtp()
    submit()
    await settle()
    expect(vi.mocked(nexus.confirmPlayerPasswordReset)).not.toHaveBeenCalled()

    button(LABEL.confirm.redetect).click()
    await settle()
    expect(vi.mocked(auth.fetchLinkedAccounts)).toHaveBeenCalledTimes(2)
    expect(exists('#mpr-site-password')).toBe(true)
    expect(button(LABEL.confirm.submit).disabled).toBe(false)
  })
})

describe('PlayerPasswordResetDialog：本地校验', () => {
  it('验证码步骤：位数不足或未填网站密码时不发请求', async () => {
    const { nexus } = mountDialog()
    await sendOtp()

    await typeOtp('123')
    setValue('#mpr-site-password', SITE_PASSWORD)
    submit()
    await settle()
    expect(bodyText()).toContain(LABEL.confirm.otpRequired)

    await typeOtp()
    setValue('#mpr-site-password', '')
    submit()
    await settle()
    expect(bodyText()).toContain(LABEL.confirm.sitePasswordRequired)
    expect(vi.mocked(nexus.confirmPlayerPasswordReset)).not.toHaveBeenCalled()
  })

  it('新密码步骤：长度不足 / 超长 / 两次不一致都不发请求', async () => {
    const { nexus } = mountDialog()
    await toPasswordStage()

    await fillNewPassword('short')
    submit()
    await settle()
    expect(bodyText()).toContain(LABEL.password.tooShort)

    await fillNewPassword('x'.repeat(129))
    submit()
    await settle()
    expect(bodyText()).toContain(LABEL.password.tooLong)

    setValue('#mpr-new-password', NEW_PASSWORD)
    setValue('#mpr-confirm-password', `${NEW_PASSWORD}x`)
    submit()
    await settle()
    expect(bodyText()).toContain(LABEL.password.mismatch)

    expect(vi.mocked(nexus.completePlayerPasswordReset)).not.toHaveBeenCalled()
  })
})

describe('PlayerPasswordResetDialog：错误分支', () => {
  it('验证码错误：显示剩余次数，保留已输入验证码与流程', async () => {
    const { nexus } = mountDialog({
      confirm: rejectWith('PLAYER_PASSWORD_RESET_OTP_INVALID', { remainingAttempts: 3 }),
    })
    await sendOtp()
    await typeOtp()
    setValue('#mpr-site-password', SITE_PASSWORD)
    submit()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.otpInvalidRemaining.replace('{n}', '3'))
    expect(exists('.cs-input')).toBe(true)
    expect(otpDigits()).toBe(OTP_CODE)
    expect(readStored()?.resetId).toBe(RESET_ID)
    expect(vi.mocked(nexus.confirmPlayerPasswordReset)).toHaveBeenCalledTimes(1)
  })

  it('网站密码错误：保留验证码并显示网站密码输入框', async () => {
    mountDialog({ confirm: rejectWith('INVALID_PASSWORD') })
    await sendOtp()
    await typeOtp()
    setValue('#mpr-site-password', 'wrong-password')
    submit()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.invalidPassword)
    expect(otpDigits()).toBe(OTP_CODE)
    expect(exists('#mpr-site-password')).toBe(true)
    expect(exists('#mpr-new-password')).toBe(false)
  })

  it('网站密码错误（此前识别为纯 OAuth）：仍显示网站密码输入框', async () => {
    mountDialog({ linked: async () => OAUTH_ACCOUNTS, confirm: rejectWith('INVALID_PASSWORD') })
    await sendOtp()
    expect(exists('#mpr-site-password')).toBe(false)
    await typeOtp()
    submit()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.invalidPassword)
    expect(exists('#mpr-site-password')).toBe(true)
    expect(otpDigits()).toBe(OTP_CODE)
  })

  it('验证码错误次数耗尽：清掉流程指针回到第一步', async () => {
    const { nexus } = mountDialog({
      confirm: rejectWith('PLAYER_PASSWORD_RESET_OTP_TOO_MANY_ATTEMPTS'),
    })
    await sendOtp()
    await typeOtp()
    setValue('#mpr-site-password', SITE_PASSWORD)
    submit()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.otpTooManyAttempts)
    expect(exists('.cs-input')).toBe(false)
    expect(findButton(LABEL.idle.send)).not.toBeNull()
    expect(readStored()).toBeNull()
    expect(vi.mocked(nexus.confirmPlayerPasswordReset)).toHaveBeenCalledTimes(1)
  })

  it('流程过期：清掉流程指针回到第一步', async () => {
    mountDialog({ confirm: rejectWith('PLAYER_PASSWORD_RESET_EXPIRED') })
    await sendOtp()
    await typeOtp()
    setValue('#mpr-site-password', SITE_PASSWORD)
    submit()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.expired)
    expect(exists('.cs-input')).toBe(false)
    expect(readStored()).toBeNull()
  })

  it('弱密码：保留表单与 ticket，可修改后再次提交', async () => {
    let attempts = 0
    const { nexus } = mountDialog({
      complete: async () => {
        attempts += 1
        if (attempts === 1) throw appError('PASSWORD_WEAK')
        return completeResult()
      },
    })
    await toPasswordStage()
    await fillNewPassword('weakpass1234')
    submit()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.passwordWeak)
    expect(exists('#mpr-new-password')).toBe(true)
    expect(input('#mpr-new-password').value).toBe('weakpass1234')

    await fillNewPassword()
    submit()
    await settle()
    const complete = vi.mocked(nexus.completePlayerPasswordReset)
    expect(complete).toHaveBeenCalledTimes(2)
    expect(complete.mock.calls[1]?.[1].ticket).toBe(TICKET)
    expect(exists('.mpr-progress')).toBe(true)
  })

  it('503 下发通道不可用：ticket 未消费，保留表单可重试', async () => {
    let attempts = 0
    const { nexus } = mountDialog({
      complete: async () => {
        attempts += 1
        if (attempts === 1) throw appError('PLAYER_PASSWORD_RESET_UNAVAILABLE')
        return completeResult()
      },
    })
    await toPasswordStage()
    await fillNewPassword()
    submit()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.unavailable)
    expect(exists('#mpr-new-password')).toBe(true)
    expect(input('#mpr-new-password').disabled).toBe(false)

    submit()
    await settle()
    const complete = vi.mocked(nexus.completePlayerPasswordReset)
    expect(complete).toHaveBeenCalledTimes(2)
    expect(complete.mock.calls[0]?.[1].ticket).toBe(TICKET)
    expect(complete.mock.calls[1]?.[1].ticket).toBe(TICKET)
    expect(exists('.mpr-progress')).toBe(true)
  })

  it('提交 409 冲突：先查状态同步阶段，不重复提交、不换密码', async () => {
    const { nexus } = mountDialog({
      complete: rejectWith('PLAYER_PASSWORD_RESET_CONFLICT'),
      status: async () => statusView('dispatching', { expiresAt: NOW + 900_000 }),
    })
    await toPasswordStage()
    await fillNewPassword()
    submit()
    await settle()

    expect(vi.mocked(nexus.completePlayerPasswordReset)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(nexus.fetchPlayerPasswordResetStatus)).toHaveBeenCalledWith(RESET_ID)
    expect(exists('.mpr-progress')).toBe(true)
    expect(exists('#mpr-new-password')).toBe(false)
  })

  it('确认 409 冲突：按真实状态同步（已被新验证码替换）', async () => {
    const { nexus } = mountDialog({
      confirm: rejectWith('PLAYER_PASSWORD_RESET_CONFLICT'),
      status: async () => statusView('cancelled', { failureCode: 'superseded', completedAt: NOW }),
    })
    await sendOtp()
    await typeOtp()
    setValue('#mpr-site-password', SITE_PASSWORD)
    submit()
    await settle()

    expect(vi.mocked(nexus.confirmPlayerPasswordReset)).toHaveBeenCalledTimes(1)
    expect($('.mpr-result').dataset.status).toBe('cancelled')
    expect(bodyText()).toContain(LABEL.failure.superseded)
  })

  it('429 限流：按 details.resetAt 禁用操作，倒计时结束后恢复', async () => {
    const { nexus } = mountDialog({
      otp: rejectWith('RATE_LIMITED', { resetAt: NOW + 60_000 }),
    })
    await settle()
    button(LABEL.idle.send).click()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.rateLimitedUntil.split('{time}')[0]?.trim() ?? '')
    expect(button(LABEL.idle.send).disabled).toBe(true)
    await advance(30_000)
    expect(button(LABEL.idle.send).disabled).toBe(true)
    await advance(31_000)
    expect(button(LABEL.idle.send).disabled).toBe(false)
    expect(vi.mocked(nexus.requestPlayerPasswordResetOtp)).toHaveBeenCalledTimes(1)
  })

  it('正版拒绝：回到第一步提示不支持，并刷新账号列表', async () => {
    const { nexus } = mountDialog({ otp: rejectWith('MINECRAFT_PLAYER_PREMIUM') })
    await settle()
    button(LABEL.idle.send).click()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.premium)
    expect(findButton(LABEL.idle.send)).not.toBeNull()
    expect(vi.mocked(nexus.fetchMyMinecraft)).toHaveBeenCalledWith(true)
    expect(readStored()).toBeNull()
  })

  it('正版状态未确认（pending）：提示等待游戏服确认并刷新列表', async () => {
    const { nexus } = mountDialog({
      otp: rejectWith('MINECRAFT_PREMIUM_UNKNOWN', { premiumStatus: 'pending' }),
    })
    await settle()
    button(LABEL.idle.send).click()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.premiumPending)
    expect(vi.mocked(nexus.fetchMyMinecraft)).toHaveBeenCalledWith(true)
  })

  it('正版状态未确认（unknown）：提示需要游戏服确认', async () => {
    mountDialog({ otp: rejectWith('MINECRAFT_PREMIUM_UNKNOWN', { premiumStatus: 'unknown' }) })
    await settle()
    button(LABEL.idle.send).click()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.premiumUnknown)
  })

  it('邮箱未验证：给出前往账号与安全的引导', async () => {
    mountDialog({ otp: rejectWith('EMAIL_NOT_VERIFIED') })
    await settle()
    button(LABEL.idle.send).click()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.emailNotVerified)
    expect(exists('.mpr-link')).toBe(true)
  })

  it('邮箱不完整：给出前往账号与安全的引导', async () => {
    mountDialog({ otp: rejectWith('EMAIL_INVALID') })
    await settle()
    button(LABEL.idle.send).click()
    await settle()

    expect(bodyText()).toContain(LABEL.errors.emailInvalid)
    expect(exists('.mpr-link')).toBe(true)
  })

  it('状态查询 404（解绑 / 删号级联删除）：清理本地记录、刷新账号列表', async () => {
    writeStoredPlayerPasswordReset(ACCOUNT.id, RESET_ID)
    const { nexus } = mountDialog({ status: rejectWith('PLAYER_PASSWORD_RESET_NOT_FOUND') })
    await settle()

    expect(bodyText()).toContain(LABEL.errors.statusNotFound)
    expect(readStored()).toBeNull()
    expect(vi.mocked(nexus.fetchMyMinecraft)).toHaveBeenCalledWith(true)
    expect(findButton(LABEL.idle.send)).not.toBeNull()
  })

  it('下发中状态查询 404：停止轮询并回到第一步', async () => {
    let calls = 0
    const { nexus } = mountDialog({
      status: async () => {
        calls += 1
        if (calls === 1) return statusView('dispatching', { expiresAt: NOW + 900_000 })
        throw appError('PLAYER_PASSWORD_RESET_NOT_FOUND')
      },
    })
    await toDispatchingStage()
    await advance(5_000)

    expect(bodyText()).toContain(LABEL.errors.statusNotFound)
    expect(readStored()).toBeNull()
    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)
    const before = status.mock.calls.length
    await advance(30_000)
    expect(status.mock.calls.length).toBe(before)
  })

  it('正版账号（展示层）：不提供发码入口', async () => {
    mountDialog({ account: { ...ACCOUNT, premiumStatus: 'premium' } })
    await settle()

    expect(bodyText()).toContain(LABEL.idle.premiumBlocked)
    expect(findButton(LABEL.idle.send)).toBeNull()
  })
})

describe('PlayerPasswordResetDialog：failureCode 映射', () => {
  type FailureKey = Exclude<keyof typeof LABEL.failure, 'unknown'>
  const CASES: Array<[PlayerPasswordResetStatus, FailureKey]> = [
    ['failed', 'plugin_error'],
    ['failed', 'apply_failed'],
    ['failed', 'invalid_request'],
    ['failed', 'key_unavailable'],
    ['cancelled', 'account_changed'],
    ['cancelled', 'premium_recheck'],
    ['cancelled', 'otp_too_many_attempts'],
    ['cancelled', 'ticket_expired'],
    ['cancelled', 'superseded'],
    ['cancelled', 'migrated'],
    ['cancelled', 'unbound'],
    ['cancelled', 'account_deleted'],
  ]

  it.each(CASES)('终态 %s + failureCode %s：展示对应原因并可重新发起', async (status, code) => {
    writeStoredPlayerPasswordReset(ACCOUNT.id, RESET_ID)
    mountDialog({
      status: async () => statusView(status, { failureCode: code, completedAt: NOW }),
    })
    await settle()

    expect($('.mpr-result').dataset.status).toBe(status)
    expect(bodyText()).toContain(LABEL.failure[code])
    expect(findButton(LABEL.result.restart)).not.toBeNull()
  })

  it('未知 failureCode：走通用失败提示，不展示原始错误文本', async () => {
    writeStoredPlayerPasswordReset(ACCOUNT.id, RESET_ID)
    mountDialog({
      status: async () =>
        statusView('failed', { failureCode: 'brand_new_reason', completedAt: NOW }),
    })
    await settle()

    expect(bodyText()).toContain(LABEL.failure.unknown)
    expect(bodyText()).not.toContain('brand_new_reason')
  })
})

describe('PlayerPasswordResetDialog：刷新恢复与 ticket 生命周期', () => {
  it('code_sent：凭内存流程指针查真实状态，恢复验证码界面', async () => {
    writeStoredPlayerPasswordReset(ACCOUNT.id, RESET_ID)
    const { nexus } = mountDialog({
      status: async () => statusView('code_sent', { expiresAt: NOW + 300_000 }),
    })
    await settle()

    expect(vi.mocked(nexus.fetchPlayerPasswordResetStatus)).toHaveBeenCalledWith(RESET_ID)
    expect(exists('.cs-input')).toBe(true)
    expect(bodyText()).toContain(LABEL.confirm.heading)
    expect(bodyText()).toContain(LABEL.confirm.otpExpires.replace('{seconds}', '300'))
    expect(exists('#mpr-site-password')).toBe(true)
  })

  it('confirmed 但 ticket 已丢失：如实展示，不伪造凭据、不进新密码表单', async () => {
    writeStoredPlayerPasswordReset(ACCOUNT.id, RESET_ID)
    mountDialog({ status: async () => statusView('confirmed', { expiresAt: NOW + 120_000 }) })
    await settle()

    expect(bodyText()).toContain(LABEL.ticketLost.heading)
    expect(exists('#mpr-new-password')).toBe(false)
    expect(findButton(LABEL.ticketLost.restart)?.disabled).toBe(true)
    expect(storageDump()).not.toContain(TICKET)
  })

  it('重新申请遇 409：重新查询状态并如实说明后端尚未释放流程', async () => {
    writeStoredPlayerPasswordReset(ACCOUNT.id, RESET_ID)
    const { nexus } = mountDialog({
      otp: rejectWith('PLAYER_PASSWORD_RESET_CONFLICT'),
      status: async () => statusView('expired', { expiresAt: NOW - 1_000, completedAt: null }),
    })
    await settle()

    button(LABEL.result.restart).click()
    await settle()

    expect(vi.mocked(nexus.requestPlayerPasswordResetOtp)).toHaveBeenCalledTimes(1)
    expect(
      vi.mocked(nexus.fetchPlayerPasswordResetStatus).mock.calls.length,
    ).toBeGreaterThanOrEqual(2)
    expect(bodyText()).toContain(LABEL.errors.conflictBlocked)
  })

  it('dispatching：页面刷新后恢复轮询', async () => {
    writeStoredPlayerPasswordReset(ACCOUNT.id, RESET_ID)
    const { nexus } = mountDialog({
      status: async () => statusView('dispatching', { expiresAt: NOW + 900_000 }),
    })
    await settle()

    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)
    expect(exists('.mpr-progress')).toBe(true)
    expect(status).toHaveBeenCalledTimes(1)
    await advance(5_000)
    expect(status).toHaveBeenCalledTimes(2)
  })

  it('ticket 到期：凭据立即作废并按真实状态同步', async () => {
    const { nexus } = mountDialog({
      status: async () => statusView('expired', { expiresAt: NOW, completedAt: null }),
    })
    await toPasswordStage()
    expect(exists('#mpr-new-password')).toBe(true)

    await advance(601_000)
    expect(vi.mocked(nexus.fetchPlayerPasswordResetStatus)).toHaveBeenCalledWith(RESET_ID)
    expect(exists('#mpr-new-password')).toBe(false)
    expect($('.mpr-result').dataset.status).toBe('expired')
    expect(storageDump()).not.toContain(TICKET)
  })
})

describe('PlayerPasswordResetDialog：complete 响应不确定', () => {
  it('网络异常：先查状态；仍 confirmed 时锁定密码，只允许同一密码重试一次', async () => {
    let completeCalls = 0
    const { nexus } = mountDialog({
      complete: async () => {
        completeCalls += 1
        throw appError('NETWORK_ERROR')
      },
      status: async () => statusView('confirmed', { expiresAt: NOW + 600_000 }),
    })
    await toPasswordStage()
    await fillNewPassword()
    submit()
    await settle()

    expect(completeCalls).toBe(1)
    expect(vi.mocked(nexus.fetchPlayerPasswordResetStatus)).toHaveBeenCalledWith(RESET_ID)
    expect(exists('#mpr-new-password')).toBe(true)
    expect(input('#mpr-new-password').disabled).toBe(true)
    expect(bodyText()).toContain(LABEL.password.locked)

    button(LABEL.password.retrySame).click()
    await settle()
    const complete = vi.mocked(nexus.completePlayerPasswordReset)
    expect(complete).toHaveBeenCalledTimes(2)
    expect(complete.mock.calls[1]?.[1].newPassword).toBe(NEW_PASSWORD)
    expect(complete.mock.calls[1]?.[1].ticket).toBe(TICKET)

    expect(bodyText()).toContain(LABEL.password.retryExhausted)
    expect(findButton(LABEL.password.retrySame)).toBeNull()
  })

  it('500：同样先查状态，不重复提交', async () => {
    const { nexus } = mountDialog({
      complete: rejectWith('INTERNAL_SERVER_ERROR'),
      status: async () => statusView('confirmed', { expiresAt: NOW + 600_000 }),
    })
    await toPasswordStage()
    await fillNewPassword()
    submit()
    await settle()

    expect(vi.mocked(nexus.completePlayerPasswordReset)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(nexus.fetchPlayerPasswordResetStatus)).toHaveBeenCalledWith(RESET_ID)
    expect(input('#mpr-new-password').disabled).toBe(true)
  })

  it('响应丢失但后端已受理（dispatching）：恢复轮询，不重复提交', async () => {
    const { nexus } = mountDialog({
      complete: rejectWith('NETWORK_ERROR'),
      status: async () => statusView('dispatching', { expiresAt: NOW + 900_000 }),
    })
    await toPasswordStage()
    await fillNewPassword()
    submit()
    await settle()

    expect(vi.mocked(nexus.completePlayerPasswordReset)).toHaveBeenCalledTimes(1)
    expect(exists('.mpr-progress')).toBe(true)
    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)
    const before = status.mock.calls.length
    await advance(5_000)
    expect(status.mock.calls.length).toBe(before + 1)
  })

  it('响应丢失且已成功：展示成功终态，不重复提交', async () => {
    const { nexus } = mountDialog({
      complete: rejectWith('NETWORK_ERROR'),
      status: async () => statusView('succeeded', { completedAt: NOW }),
    })
    await toPasswordStage()
    await fillNewPassword()
    submit()
    await settle()

    expect(vi.mocked(nexus.completePlayerPasswordReset)).toHaveBeenCalledTimes(1)
    expect($('.mpr-result').dataset.status).toBe('succeeded')
  })

  it('状态也查不到：只提示重新查询，不重提、不换密码', async () => {
    const { nexus } = mountDialog({
      complete: rejectWith('NETWORK_ERROR'),
      status: rejectWith('NETWORK_ERROR'),
    })
    await toPasswordStage()
    await fillNewPassword()
    submit()
    await settle()

    expect(vi.mocked(nexus.completePlayerPasswordReset)).toHaveBeenCalledTimes(1)
    expect(bodyText()).toContain(LABEL.errors.uncertain)
    expect(input('#mpr-new-password').disabled).toBe(true)
    expect(findButton(LABEL.password.requery)).not.toBeNull()
  })
})

describe('PlayerPasswordResetDialog：轮询生命周期', () => {
  it('页面不可见时暂停轮询，重新可见后立即查询', async () => {
    const { nexus } = mountDialog({
      status: async () => statusView('dispatching', { expiresAt: NOW + 900_000 }),
    })
    await toDispatchingStage()
    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)
    const initial = status.mock.calls.length

    setVisibility('hidden')
    await advance(30_000)
    expect(status.mock.calls.length).toBe(initial)

    setVisibility('visible')
    await settle()
    expect(status.mock.calls.length).toBe(initial + 1)

    await advance(5_000)
    expect(status.mock.calls.length).toBe(initial + 2)
  })

  it('网络中断时暂停轮询，恢复后立即查询', async () => {
    const { nexus } = mountDialog({
      status: async () => statusView('dispatching', { expiresAt: NOW + 900_000 }),
    })
    await toDispatchingStage()
    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)
    const initial = status.mock.calls.length

    setOnline(false)
    await advance(30_000)
    expect(status.mock.calls.length).toBe(initial)

    setOnline(true)
    await settle()
    expect(status.mock.calls.length).toBe(initial + 1)
  })

  it('轮询请求未返回时不会并发再发', async () => {
    const pending = deferred<PlayerPasswordResetStatusView>()
    const { nexus } = mountDialog({ status: () => pending.promise })
    await toDispatchingStage()
    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)
    expect(status).toHaveBeenCalledTimes(1)

    await advance(15_000)
    expect(status).toHaveBeenCalledTimes(1)

    pending.resolve(statusView('dispatching', { expiresAt: NOW + 900_000 }))
    await settle()
    await advance(5_000)
    expect(status).toHaveBeenCalledTimes(2)
  })

  it('状态查询 429：按 resetAt 延后轮询，不当作业务失败', async () => {
    let calls = 0
    const { nexus } = mountDialog({
      status: async () => {
        calls += 1
        if (calls === 2) throw appError('RATE_LIMITED', { resetAt: NOW + 30_000 })
        return statusView('dispatching', { expiresAt: NOW + 900_000 })
      },
    })
    await toDispatchingStage()
    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)
    expect(status).toHaveBeenCalledTimes(1)

    await advance(5_000)
    expect(status).toHaveBeenCalledTimes(2)
    await advance(24_000)
    expect(status).toHaveBeenCalledTimes(2)
    await advance(2_000)
    expect(status).toHaveBeenCalledTimes(3)
    expect(exists('.mpr-progress')).toBe(true)
  })

  it('网络异常时保留轮询能力（不当作业务失败）', async () => {
    let calls = 0
    const { nexus } = mountDialog({
      status: async () => {
        calls += 1
        if (calls === 2) throw appError('NETWORK_ERROR')
        return statusView('dispatching', { expiresAt: NOW + 900_000 })
      },
    })
    await toDispatchingStage()
    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)

    await advance(5_000)
    expect(status).toHaveBeenCalledTimes(2)
    expect(exists('.mpr-progress')).toBe(true)
    await advance(5_000)
    expect(status).toHaveBeenCalledTimes(3)
  })

  it('组件销毁：停止轮询、移除事件监听并恢复焦点', async () => {
    const trigger = document.createElement('button')
    trigger.textContent = 'trigger'
    document.body.appendChild(trigger)
    trigger.focus()

    const { wrapper, nexus } = mountDialog({
      status: async () => statusView('dispatching', { expiresAt: NOW + 900_000 }),
    })
    await toDispatchingStage()
    const status = vi.mocked(nexus.fetchPlayerPasswordResetStatus)
    const before = status.mock.calls.length

    wrapper.unmount()
    await advance(30_000)

    expect(status.mock.calls.length).toBe(before)
    expect(document.body.querySelector('.mpr-dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    expect(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      document.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new Event('online'))
    }).not.toThrow()
  })
})

describe('PlayerPasswordResetDialog：关闭与凭据保护', () => {
  it('关闭保护：内存里还有 ticket 时关闭需二次确认，确认关闭后不落盘凭据', async () => {
    const { wrapper } = mountDialog()
    await toPasswordStage()

    $('.mpr-close').click()
    await settle()
    expect(bodyText()).toContain(LABEL.closeGuard.guardTitle)
    expect(exists('#mpr-new-password')).toBe(false)

    button(LABEL.closeGuard.stay).click()
    await settle()
    expect(exists('#mpr-new-password')).toBe(true)
    expect(wrapper.emitted('close')).toBeUndefined()

    $('.mpr-close').click()
    await settle()
    button(LABEL.closeGuard.leave).click()
    await settle()
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(storageDump()).not.toContain(TICKET)
  })

  it('Esc：第一步直接关闭；密码步骤先弹关闭确认，再按 Esc 收起确认', async () => {
    const idle = mountDialog()
    await settle()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await settle()
    expect(idle.wrapper.emitted('close')).toHaveLength(1)
    idle.wrapper.unmount()

    const guarded = mountDialog()
    await toPasswordStage()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await settle()
    expect(bodyText()).toContain(LABEL.closeGuard.guardTitle)
    expect(guarded.wrapper.emitted('close')).toBeUndefined()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await settle()
    expect(exists('#mpr-new-password')).toBe(true)
    expect(guarded.wrapper.emitted('close')).toBeUndefined()
  })

  it('成功结果：可重新发起；点「完成」关闭并清掉内存流程指针，再打开回到第一步', async () => {
    writeStoredPlayerPasswordReset(ACCOUNT.id, RESET_ID)
    const first = mountDialog({
      status: async () => statusView('succeeded', { completedAt: NOW }),
    })
    await settle()

    expect($('.mpr-result').dataset.status).toBe('succeeded')
    expect(findButton(LABEL.result.restart)).not.toBeNull()

    button(LABEL.result.done).click()
    await settle()
    expect(first.wrapper.emitted('close')).toHaveLength(1)
    expect(readStored()).toBeNull()
    first.wrapper.unmount()

    const second = mountDialog({ status: rejectWith('UNEXPECTED_STATUS_QUERY') })
    await settle()
    expect(exists('.mpr-intro')).toBe(true)
    expect(exists('.mpr-result')).toBe(false)
    expect(vi.mocked(second.nexus.fetchPlayerPasswordResetStatus)).not.toHaveBeenCalled()
  })

  it('全流程后 localStorage 为空，流程指针只在内存且没有验证码、ticket 与任何密码', async () => {
    mountDialog({ status: async () => statusView('succeeded', { completedAt: NOW }) })
    await toDispatchingStage()
    await advance(5_000)

    const dump = storageDump()
    expect(readStored()?.resetId).toBe(RESET_ID)
    expect(dump).not.toContain(RESET_ID)
    expect(dump).not.toContain(OTP_CODE)
    expect(dump).not.toContain(TICKET)
    expect(dump).not.toContain(SITE_PASSWORD)
    expect(dump).not.toContain(NEW_PASSWORD)
    expect(localStorage.length).toBe(0)
  })
})
