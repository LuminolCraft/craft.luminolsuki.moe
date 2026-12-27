/**
 * 账号安全页「设备会话」交互测试（真实 auth/toast store + api spy，不触网）。
 *
 * 覆盖：初始加载/失败/401、单设备撤销的成功/已失效（新后端 alreadyRevoked 与旧后端 404）/
 * 真实失败重试、撤销当前设备、退出所有设备、请求中禁用其他按钮与重入防护、
 * 回到页面/窗口聚焦静默刷新及卸载后解绑监听。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import AccountSecurity from './AccountSecurity.vue'
import zh from '@/i18n/locales/zh'
import { api } from '@/lib/api'
import { AUTH_SYNC_KEY, useAuthStore } from '@/stores/auth'
import { useNotificationsStore } from '@/stores/notifications'
import { useToastStore, type ToastItem } from '@/stores/toast'
import type { AppError, SessionInfo, User } from '@/types/auth'

const { replaceMock, createMock } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  createMock: vi.fn(),
}))

vi.mock('vue-router', () => ({ useRouter: () => ({ replace: replaceMock }) }))
vi.mock('@/composables/useGsap', () => ({
  useGsap: () => ({ create: createMock, reduceMotion: () => true }),
}))

const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })

const USER = {
  id: 'user-test-1',
  username: 'tester',
  email: 'tester@example.test',
  emailVerified: true,
  avatarKey: null,
  birthday: null,
  birthdaySelfEdited: false,
} as User

const CURRENT: SessionInfo = {
  id: 'sess-current',
  kind: 'ephemeral',
  createdAt: 1_700_000_000_000,
  lastUsedAt: 1_700_000_100_000,
  current: true,
  userAgent: 'Chrome/120 Windows',
}

const OLD: SessionInfo = {
  id: 'sess-old',
  kind: 'persistent',
  createdAt: 1_700_000_000_000,
  current: false,
  userAgent: 'Firefox/120 Linux',
}

const OTHER: SessionInfo = {
  id: 'sess-other',
  kind: 'ephemeral',
  createdAt: 1_700_000_000_000,
  current: false,
  userAgent: 'Safari/17 Mac OS X',
}

const appError = (code: string): AppError => ({ code, message: code })

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

let getSpy: ReturnType<typeof vi.spyOn>
let deleteSpy: ReturnType<typeof vi.spyOn>
let wrapper: VueWrapper | null = null
let toast: ReturnType<typeof useToastStore>

const zhSecurity = zh.auth.security

beforeEach(() => {
  localStorage.clear()
  createMock.mockReset()
  replaceMock.mockReset()
  getSpy = vi.spyOn(api, 'get')
  deleteSpy = vi.spyOn(api, 'delete')
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  // 恢复可能被测试改为 hidden 的 document.visibilityState（删除自有属性即回到原型 getter）
  Reflect.deleteProperty(document, 'visibilityState')
  vi.restoreAllMocks()
  try {
    useToastStore().clear()
  } catch {
    /* 无活动 pinia 时忽略 */
  }
  localStorage.clear()
})

/** 建立已登录态（默认带当前设备 + 两台其他设备） */
function signedIn(sessions: SessionInfo[] = [CURRENT, OLD, OTHER]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.me = USER
  auth.sessions = sessions.map((s) => ({ ...s }))
  useNotificationsStore().disconnect()
  toast = useToastStore()
  return { pinia, auth }
}

async function mountPage(pinia: ReturnType<typeof createPinia>) {
  wrapper = mount(AccountSecurity, {
    global: {
      plugins: [pinia, i18n],
      stubs: { LinkedAccounts: true, ChangePassword: true, DangerZone: true },
    },
  })
  await flushPromises()
  return wrapper
}

/** 页面内全部单设备撤销按钮，顺序：当前设备、其他设备按列表顺序 */
function revokeButtons() {
  if (!wrapper) throw new Error('页面尚未挂载')
  return wrapper.findAll('.session-revoke')
}

function toastTitles() {
  return toast.items.map((i) => i.title)
}

/** 断言至少有一条 toast 后取第一条（lib 配置含 noUncheckedIndexedAccess） */
function firstToast(): ToastItem {
  const item = toast.items[0]
  if (!item) throw new Error('没有 toast')
  return item
}

/** 第 index 个单设备撤销按钮（顺序同 revokeButtons） */
function revokeButton(index: number) {
  const btn = revokeButtons()[index]
  if (!btn) throw new Error(`没有第 ${index + 1} 个撤销按钮`)
  return btn
}

describe('AccountSecurity —— 初始加载设备列表', () => {
  it('加载成功：显示当前设备与其他设备、按钮可用', async () => {
    const { pinia } = signedIn()
    getSpy.mockResolvedValueOnce([CURRENT, OLD, OTHER])

    const page = await mountPage(pinia)

    expect(getSpy).toHaveBeenCalledWith('/me/sessions')
    expect(page.find('.security-loading').exists()).toBe(false)
    expect(page.findAll('.security-section-title').map((n) => n.text())).toEqual([
      zh.auth.security.currentDevice,
      zh.auth.security.otherDevices,
    ])
    expect(revokeButtons()).toHaveLength(3)
    expect(revokeButtons().every((b) => b.attributes('disabled') === undefined)).toBe(true)
    const allBtn = page.find('.security-revoke-all')
    expect(allBtn.text()).toBe(zhSecurity.revokeAll)
    expect(allBtn.attributes('disabled')).toBeUndefined()
    expect(toast.items).toHaveLength(0)
    expect(replaceMock).not.toHaveBeenCalled()
  })

  it('加载网络失败：专用加载失败提示（不是操作失败），保留登录态与原列表，不跳转', async () => {
    const { pinia, auth } = signedIn([CURRENT, OLD])
    getSpy.mockRejectedValueOnce(appError('NETWORK_ERROR'))

    const page = await mountPage(pinia)

    expect(page.find('.security-loading').exists()).toBe(false)
    expect(toast.items).toHaveLength(1)
    expect(firstToast()).toMatchObject({ variant: 'error', title: zhSecurity.loadFailed })
    expect(firstToast().title).not.toBe(zhSecurity.revokeFailed)
    expect(auth.me).toEqual(USER)
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-old'])
    expect(revokeButtons()).toHaveLength(2)
    expect(replaceMock).not.toHaveBeenCalled()
  })

  it('加载 401：清态并跳登录页，不弹操作失败提示', async () => {
    const { pinia, auth } = signedIn()
    getSpy.mockRejectedValueOnce(appError('AUTH_SESSION_EXPIRED'))

    const page = await mountPage(pinia)

    expect(page.find('.security-loading').exists()).toBe(false)
    expect(auth.me).toBeNull()
    expect(auth.sessions).toEqual([])
    expect(replaceMock).toHaveBeenCalledWith('/login')
    expect(toast.items).toHaveLength(0)
  })
})

describe('AccountSecurity —— 撤销单个设备', () => {
  it('撤销其他设备成功：请求中本行显示退出中且禁用其他按钮；成功后专用提示、行移除、按钮恢复', async () => {
    const { pinia, auth } = signedIn()
    getSpy.mockResolvedValueOnce([CURRENT, OLD, OTHER])
    const page = await mountPage(pinia)
    const pending = deferred<{ ok: boolean; alreadyRevoked: boolean }>()
    deleteSpy.mockReturnValueOnce(pending.promise)
    getSpy.mockResolvedValueOnce([CURRENT, OTHER])

    await revokeButton(1).trigger('click')

    expect(deleteSpy).toHaveBeenCalledTimes(1)
    expect(deleteSpy).toHaveBeenCalledWith('/me/sessions/sess-old')
    // 本行：文案切为「退出中…」且禁用；其他两行与全撤按钮禁用但文案不变
    expect(revokeButtons()).toHaveLength(3)
    expect(revokeButton(1).text()).toBe(zhSecurity.revoking)
    expect(revokeButton(1).attributes('disabled')).toBeDefined()
    expect(revokeButton(0).attributes('disabled')).toBeDefined()
    expect(revokeButton(0).text()).toBe(zhSecurity.revoke)
    expect(revokeButton(2).attributes('disabled')).toBeDefined()
    expect(revokeButton(2).text()).toBe(zhSecurity.revoke)
    const allBtn = page.find('.security-revoke-all')
    expect(allBtn.attributes('disabled')).toBeDefined()
    expect(allBtn.text()).toBe(zhSecurity.revokeAll)
    // 在途期间重复点击其他按钮/全撤：不会发出第二个请求
    await revokeButton(2).trigger('click')
    await allBtn.trigger('click')
    expect(deleteSpy).toHaveBeenCalledTimes(1)

    pending.resolve({ ok: true, alreadyRevoked: false })
    await flushPromises()

    expect(toastTitles()).toEqual([zhSecurity.revokeSuccess])
    expect(firstToast().variant).toBe('success')
    expect(toastTitles()).not.toContain(zhSecurity.revokeFailed)
    expect(revokeButtons()).toHaveLength(2)
    expect(page.text()).not.toContain('Firefox · Linux')
    expect(revokeButtons().every((b) => b.attributes('disabled') === undefined)).toBe(true)
    expect(page.find('.security-revoke-all').attributes('disabled')).toBeUndefined()
    expect(auth.me).toEqual(USER)
    expect(replaceMock).not.toHaveBeenCalled()
    // 初始加载 1 次 + 撤销成功后权威刷新 1 次
    expect(getSpy).toHaveBeenCalledTimes(2)
  })

  it('新后端返回 alreadyRevoked:true：专用「已失效」提示，不移除仍处于登录态', async () => {
    const { pinia, auth } = signedIn()
    getSpy.mockResolvedValueOnce([CURRENT, OLD, OTHER])
    const page = await mountPage(pinia)
    deleteSpy.mockResolvedValueOnce({ ok: true, alreadyRevoked: true })
    getSpy.mockResolvedValueOnce([CURRENT, OTHER])

    await revokeButton(1).trigger('click')
    await flushPromises()

    expect(toastTitles()).toEqual([zhSecurity.alreadyRevoked])
    expect(firstToast().variant).toBe('success')
    expect(toastTitles()).not.toContain(zhSecurity.revokeSuccess)
    expect(toastTitles()).not.toContain(zhSecurity.revokeFailed)
    expect(page.text()).not.toContain('Firefox · Linux')
    expect(auth.me).toEqual(USER)
  })

  it('旧后端返回 404 NOT_FOUND：同样按已失效处理并移行', async () => {
    const { pinia, auth } = signedIn()
    getSpy.mockResolvedValueOnce([CURRENT, OLD, OTHER])
    const page = await mountPage(pinia)
    deleteSpy.mockRejectedValueOnce(appError('NOT_FOUND'))
    getSpy.mockResolvedValueOnce([CURRENT, OTHER])

    await revokeButton(1).trigger('click')
    await flushPromises()

    expect(toastTitles()).toEqual([zhSecurity.alreadyRevoked])
    expect(page.text()).not.toContain('Firefox · Linux')
    expect(auth.me).toEqual(USER)
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-other'])
  })

  it.each([
    ['403 FORBIDDEN', appError('FORBIDDEN')],
    ['500 INTERNAL_SERVER_ERROR', appError('INTERNAL_SERVER_ERROR')],
    ['网络错误', appError('NETWORK_ERROR')],
  ])('真实失败 %s：保留行与登录态、弹操作失败、按钮恢复且可重试成功', async (_label, err) => {
    const { pinia, auth } = signedIn()
    getSpy.mockResolvedValueOnce([CURRENT, OLD, OTHER])
    const page = await mountPage(pinia)
    deleteSpy.mockRejectedValueOnce(err)

    await revokeButton(1).trigger('click')
    await flushPromises()

    expect(toast.items).toHaveLength(1)
    expect(firstToast()).toMatchObject({ variant: 'error', title: zhSecurity.revokeFailed })
    expect(revokeButtons()).toHaveLength(3)
    expect(page.text()).toContain('Firefox · Linux')
    expect(auth.me).toEqual(USER)
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-old', 'sess-other'])
    expect(localStorage.getItem(AUTH_SYNC_KEY)).toBeNull()
    expect(replaceMock).not.toHaveBeenCalled()
    // 失败不触发后台刷新
    expect(getSpy).toHaveBeenCalledTimes(1)
    expect(revokeButtons().every((b) => b.attributes('disabled') === undefined)).toBe(true)

    // 网络恢复后再次点击同一行可成功
    toast.clear()
    deleteSpy.mockResolvedValueOnce({ ok: true, alreadyRevoked: false })
    getSpy.mockResolvedValueOnce([CURRENT, OTHER])
    await revokeButton(1).trigger('click')
    await flushPromises()
    expect(deleteSpy).toHaveBeenCalledTimes(2)
    expect(toastTitles()).toEqual([zhSecurity.revokeSuccess])
    expect(revokeButtons()).toHaveLength(2)
  })

  it('撤销当前设备成功：成功提示并回登录页，不弹失败、不再后台刷新列表', async () => {
    const { pinia, auth } = signedIn()
    getSpy.mockResolvedValueOnce([CURRENT, OLD, OTHER])
    const page = await mountPage(pinia)
    deleteSpy.mockResolvedValueOnce({ ok: true, alreadyRevoked: false })

    await revokeButton(0).trigger('click')
    await flushPromises()

    expect(deleteSpy).toHaveBeenCalledWith('/me/sessions/sess-current')
    expect(toast.items).toHaveLength(1)
    expect(firstToast()).toMatchObject({ variant: 'success', title: zhSecurity.revokeSuccess })
    expect(replaceMock).toHaveBeenCalledTimes(1)
    expect(replaceMock).toHaveBeenCalledWith('/login')
    expect(auth.me).toBeNull()
    expect(auth.sessions).toEqual([])
    expect(getSpy).toHaveBeenCalledTimes(1)
  })

  it('撤销时登录态已失效（401）：只跳登录页，不误报失败', async () => {
    const { pinia, auth } = signedIn()
    getSpy.mockResolvedValueOnce([CURRENT, OLD, OTHER])
    await mountPage(pinia)
    deleteSpy.mockRejectedValueOnce(appError('AUTH_SESSION_EXPIRED'))

    await revokeButton(1).trigger('click')
    await flushPromises()

    expect(auth.me).toBeNull()
    expect(toast.items).toHaveLength(0)
    expect(replaceMock).toHaveBeenCalledWith('/login')
  })
})

describe('AccountSecurity —— 退出所有设备', () => {
  it('成功：请求中本按钮显示退出中且所有单设备按钮禁用；成功后专用提示并回登录页', async () => {
    const { pinia, auth } = signedIn()
    getSpy.mockResolvedValueOnce([CURRENT, OLD, OTHER])
    const page = await mountPage(pinia)
    const pending = deferred<{ ok: boolean }>()
    deleteSpy.mockReturnValueOnce(pending.promise)

    const allBtn = page.find('.security-revoke-all')
    await allBtn.trigger('click')

    expect(deleteSpy).toHaveBeenCalledTimes(1)
    expect(deleteSpy).toHaveBeenCalledWith('/me/sessions')
    expect(allBtn.attributes('disabled')).toBeDefined()
    expect(allBtn.text()).toBe(zhSecurity.revoking)
    const during = revokeButtons()
    expect(during).toHaveLength(3)
    // 全撤进行中：所有行仅禁用，不改文案
    for (const b of during) {
      expect(b.attributes('disabled')).toBeDefined()
      expect(b.text()).toBe(zhSecurity.revoke)
    }
    await revokeButton(1).trigger('click')
    expect(deleteSpy).toHaveBeenCalledTimes(1)

    pending.resolve({ ok: true })
    await flushPromises()

    expect(toastTitles()).toEqual([zhSecurity.revokeAllSuccess])
    expect(firstToast().variant).toBe('success')
    expect(replaceMock).toHaveBeenCalledWith('/login')
    expect(auth.me).toBeNull()
    expect(auth.sessions).toEqual([])
  })

  it.each([
    ['403 FORBIDDEN', appError('FORBIDDEN')],
    ['网络错误', appError('NETWORK_ERROR')],
  ])('真实失败 %s：保留列表与登录态、弹操作失败、按钮恢复可用', async (_label, err) => {
    const { pinia, auth } = signedIn()
    getSpy.mockResolvedValueOnce([CURRENT, OLD, OTHER])
    const page = await mountPage(pinia)
    deleteSpy.mockRejectedValueOnce(err)

    await page.find('.security-revoke-all').trigger('click')
    await flushPromises()

    expect(toast.items).toHaveLength(1)
    expect(firstToast()).toMatchObject({ variant: 'error', title: zhSecurity.revokeFailed })
    expect(auth.me).toEqual(USER)
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-old', 'sess-other'])
    expect(revokeButtons()).toHaveLength(3)
    expect(revokeButtons().every((b) => b.attributes('disabled') === undefined)).toBe(true)
    const allBtn = page.find('.security-revoke-all')
    expect(allBtn.attributes('disabled')).toBeUndefined()
    expect(allBtn.text()).toBe(zhSecurity.revokeAll)
    expect(replaceMock).not.toHaveBeenCalled()
  })

  it('401：清态后只跳登录页，不弹失败提示', async () => {
    const { pinia, auth } = signedIn()
    getSpy.mockResolvedValueOnce([CURRENT, OLD, OTHER])
    const page = await mountPage(pinia)
    deleteSpy.mockRejectedValueOnce(appError('AUTH_SESSION_EXPIRED'))

    await page.find('.security-revoke-all').trigger('click')
    await flushPromises()

    expect(auth.me).toBeNull()
    expect(auth.sessions).toEqual([])
    expect(toast.items).toHaveLength(0)
    expect(replaceMock).toHaveBeenCalledWith('/login')
  })
})

describe('AccountSecurity —— 回到页面/窗口聚焦静默刷新', () => {
  it('窗口聚焦刷新列表：其他设备上已撤销的会话消失，静默无提示', async () => {
    const { pinia, auth } = signedIn([CURRENT, OLD])
    getSpy.mockResolvedValueOnce([CURRENT, OLD])
    const page = await mountPage(pinia)
    getSpy.mockClear()

    getSpy.mockResolvedValueOnce([CURRENT])
    window.dispatchEvent(new Event('focus'))
    await flushPromises()

    expect(getSpy).toHaveBeenCalledTimes(1)
    expect(getSpy).toHaveBeenCalledWith('/me/sessions')
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current'])
    expect(revokeButtons()).toHaveLength(1)
    expect(page.text()).not.toContain('Firefox · Linux')
    expect(toast.items).toHaveLength(0)
  })

  it('仅页面重新可见时刷新；hidden 时不请求', async () => {
    const { pinia } = signedIn([CURRENT, OLD])
    getSpy.mockResolvedValueOnce([CURRENT, OLD])
    await mountPage(pinia)
    getSpy.mockClear()

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(getSpy).not.toHaveBeenCalled()

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    getSpy.mockResolvedValueOnce([CURRENT, OTHER])
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()

    expect(getSpy).toHaveBeenCalledTimes(1)
    expect(getSpy).toHaveBeenCalledWith('/me/sessions')
    expect(wrapper?.text()).not.toContain('Firefox · Linux')
    expect(wrapper?.text()).toContain('Safari · macOS')
    expect(toast.items).toHaveLength(0)
  })

  it('后台刷新网络失败：不新增错误提示，保留列表与登录态', async () => {
    const { pinia, auth } = signedIn([CURRENT, OLD])
    getSpy.mockResolvedValueOnce([CURRENT, OLD])
    await mountPage(pinia)
    getSpy.mockClear()

    getSpy.mockRejectedValueOnce(appError('NETWORK_ERROR'))
    window.dispatchEvent(new Event('focus'))
    await flushPromises()

    expect(getSpy).toHaveBeenCalledTimes(1)
    expect(toast.items).toHaveLength(0)
    expect(auth.me).toEqual(USER)
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-old'])
    expect(replaceMock).not.toHaveBeenCalled()

    // 静默刷新锁已释放：下一次聚焦可正常刷新
    getSpy.mockResolvedValueOnce([CURRENT])
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    expect(getSpy).toHaveBeenCalledTimes(2)
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current'])
    expect(toast.items).toHaveLength(0)
  })

  it('后台刷新返回 401：清态并跳登录页，不弹操作失败提示', async () => {
    const { pinia, auth } = signedIn([CURRENT, OLD])
    getSpy.mockResolvedValueOnce([CURRENT, OLD])
    await mountPage(pinia)
    getSpy.mockClear()

    getSpy.mockRejectedValueOnce(appError('AUTH_SESSION_REVOKED'))
    window.dispatchEvent(new Event('focus'))
    await flushPromises()

    expect(auth.me).toBeNull()
    expect(auth.sessions).toEqual([])
    expect(replaceMock).toHaveBeenCalledWith('/login')
    expect(toast.items).toHaveLength(0)
  })

  it('组件卸载后解绑 focus 与 visibilitychange 监听，不再发请求', async () => {
    const { pinia } = signedIn([CURRENT, OLD])
    getSpy.mockResolvedValueOnce([CURRENT, OLD])
    await mountPage(pinia)

    wrapper?.unmount()
    wrapper = null
    getSpy.mockClear()

    window.dispatchEvent(new Event('focus'))
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(getSpy).not.toHaveBeenCalled()
  })
})
