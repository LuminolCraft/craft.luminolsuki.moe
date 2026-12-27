/**
 * auth store 会话撤销/设备列表行为测试（全部用假数据与 api spy，不触网）。
 *
 * 重点回归：DELETE /me/sessions/:id 对已物理删除的会话返回 404（或新后端的
 * alreadyRevoked:true）时必须幂等成功：移除旧设备行、给出专用结果，不假成功于
 * 403/5xx/网络错误；慢响应/旧 GET 不得把已撤销的行「复活」。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { api } from '@/lib/api'
import { AUTH_SYNC_KEY, useAuthStore } from '@/stores/auth'
import { useAuthorizationStore } from '@/stores/authorization'
import { useNotificationsStore } from '@/stores/notifications'
import type { AppError, SessionInfo, User } from '@/types/auth'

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
  userAgent: 'TestBrowser/1.0',
}

const OLD: SessionInfo = {
  id: 'sess-old',
  kind: 'persistent',
  createdAt: 1_700_000_000_000,
  current: false,
  userAgent: 'TestBrowser/1.0',
}

const OTHER: SessionInfo = {
  id: 'sess-other',
  kind: 'ephemeral',
  createdAt: 1_700_000_000_000,
  current: false,
  userAgent: 'TestBrowser/2.0',
}

const appError = (code: string): AppError => ({ code, message: code })

/** 可手动结算的 Promise（模拟在途网络请求） */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/** 已登录 + 含当前设备与两台其他设备的 store */
function signedInStore(sessions: SessionInfo[] = [CURRENT, OLD, OTHER]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.me = USER
  auth.sessions = sessions.map((s) => ({ ...s }))
  // 会话恢复时若 me 为空会尝试建立 SSE；测试环境无 EventSource，显式断开保持纯内存
  useNotificationsStore().disconnect()
  return auth
}

let getSpy: ReturnType<typeof vi.spyOn>
let deleteSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  localStorage.clear()
  getSpy = vi.spyOn(api, 'get')
  deleteSpy = vi.spyOn(api, 'delete')
})

afterEach(() => {
  vi.restoreAllMocks()
  // 丢弃 scheduleTokenRefresh 可能留下的假定时器；恢复真实计时器
  vi.useRealTimers()
  localStorage.clear()
})

describe('auth.revokeSession —— 单设备撤销', () => {
  it('非当前设备撤销成功（200 alreadyRevoked:false）：移行、广播并后台拉取权威列表', async () => {
    const auth = signedInStore()
    deleteSpy.mockResolvedValueOnce({ ok: true, alreadyRevoked: false })
    getSpy.mockResolvedValueOnce([CURRENT, OTHER])

    await expect(auth.revokeSession('sess-old')).resolves.toEqual({ alreadyRevoked: false })

    expect(deleteSpy).toHaveBeenCalledWith('/me/sessions/sess-old')
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-other'])
    expect(auth.me).toEqual(USER)
    expect(localStorage.getItem(AUTH_SYNC_KEY)).not.toBeNull()
    expect(getSpy).toHaveBeenCalledWith('/me/sessions')
  })

  it('新后端 200 alreadyRevoked:true：同样移行且结果标记为已失效', async () => {
    const auth = signedInStore()
    deleteSpy.mockResolvedValueOnce({ ok: true, alreadyRevoked: true })
    getSpy.mockResolvedValueOnce([CURRENT, OTHER])

    await expect(auth.revokeSession('sess-old')).resolves.toEqual({ alreadyRevoked: true })
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-other'])
    expect(auth.me).toEqual(USER)
  })

  it('兼容旧后端的 404 NOT_FOUND：视为已失效，移行、广播并刷新', async () => {
    const auth = signedInStore()
    deleteSpy.mockRejectedValueOnce(appError('NOT_FOUND'))
    getSpy.mockResolvedValueOnce([CURRENT, OTHER])

    await expect(auth.revokeSession('sess-old')).resolves.toEqual({ alreadyRevoked: true })
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-other'])
    expect(auth.me).toEqual(USER)
    expect(localStorage.getItem(AUTH_SYNC_KEY)).not.toBeNull()
    expect(getSpy).toHaveBeenCalledWith('/me/sessions')
  })

  it.each([
    ['403 FORBIDDEN', appError('FORBIDDEN')],
    ['500 INTERNAL_SERVER_ERROR', appError('INTERNAL_SERVER_ERROR')],
    ['网络错误 NETWORK_ERROR', appError('NETWORK_ERROR')],
    ['普通 Error 恰带 NOT_FOUND 文案', new Error('NOT_FOUND')],
  ])('真实失败 %s：原样上抛，保留列表与登录态，不广播、不刷新', async (_label, err) => {
    const auth = signedInStore()
    deleteSpy.mockRejectedValueOnce(err)

    await expect(auth.revokeSession('sess-old')).rejects.toBe(err)
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-old', 'sess-other'])
    expect(auth.me).toEqual(USER)
    expect(localStorage.getItem(AUTH_SYNC_KEY)).toBeNull()
    expect(getSpy).not.toHaveBeenCalled()
  })

  it('撤销当前设备成功：清空登录态、清空列表并广播，不再后台拉取设备列表', async () => {
    const auth = signedInStore()
    auth.linkedAccounts = [{ id: 'acc-1', providerId: 'credential', accountId: 'user-test-1' }]
    deleteSpy.mockResolvedValueOnce({ ok: true, alreadyRevoked: false })

    await expect(auth.revokeSession('sess-current')).resolves.toEqual({ alreadyRevoked: false })

    expect(auth.me).toBeNull()
    expect(auth.isAuthenticated).toBe(false)
    expect(auth.sessions).toEqual([])
    expect(auth.linkedAccounts).toEqual([])
    expect(localStorage.getItem(AUTH_SYNC_KEY)).not.toBeNull()
    expect(getSpy).not.toHaveBeenCalled()
  })

  it('撤销非当前设备成功但后台刷新网络失败：仍 resolve 已成功结果，已移行不复活', async () => {
    const auth = signedInStore()
    deleteSpy.mockResolvedValueOnce({ ok: true, alreadyRevoked: false })
    getSpy.mockRejectedValueOnce(appError('NETWORK_ERROR'))

    await expect(auth.revokeSession('sess-old')).resolves.toEqual({ alreadyRevoked: false })

    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-other'])
    expect(auth.me).toEqual(USER)
  })

  it('后台刷新返回服务端最新列表（例如另一设备已不在）：以权威列表为准', async () => {
    const auth = signedInStore()
    deleteSpy.mockResolvedValueOnce({ ok: true, alreadyRevoked: false })
    getSpy.mockResolvedValueOnce([CURRENT])

    await expect(auth.revokeSession('sess-old')).resolves.toEqual({ alreadyRevoked: false })
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current'])
  })

  it('在途的旧 GET 晚于撤销返回：不把已撤销的旧设备复活', async () => {
    const auth = signedInStore()
    const staleGet = deferred<SessionInfo[]>()
    // 第一次 GET（旧）：响应尚未返回
    getSpy.mockReturnValueOnce(staleGet.promise)
    const oldFetch = auth.fetchSessions()

    // 撤销旧设备成功；其后台刷新拿到已不含 old 的权威列表
    deleteSpy.mockResolvedValueOnce({ ok: true, alreadyRevoked: false })
    getSpy.mockResolvedValueOnce([CURRENT, OTHER])
    await expect(auth.revokeSession('sess-old')).resolves.toEqual({ alreadyRevoked: false })
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-other'])

    // 旧 GET 才返回（还带着 old）
    staleGet.resolve([CURRENT, OLD, OTHER])
    await oldFetch
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-other'])
  })

  it('撤销成功但后台刷新 401：清理登录态并广播，撤销仍按成功返回', async () => {
    const auth = signedInStore()
    deleteSpy.mockResolvedValueOnce({ ok: true, alreadyRevoked: false })
    getSpy.mockRejectedValueOnce(appError('AUTH_SESSION_EXPIRED'))

    await expect(auth.revokeSession('sess-old')).resolves.toEqual({ alreadyRevoked: false })
    expect(auth.me).toBeNull()
    expect(auth.sessions).toEqual([])
    expect(localStorage.getItem(AUTH_SYNC_KEY)).not.toBeNull()
  })
})

describe('auth.fetchSessions —— 设备列表加载与竞态', () => {
  it('成功写入列表（非数组按空列表处理）', async () => {
    const auth = signedInStore([])
    getSpy.mockResolvedValueOnce([CURRENT, OLD])
    await expect(auth.fetchSessions()).resolves.toEqual([CURRENT, OLD])
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-old'])
  })

  it('网络/5xx 失败：保留已有列表与登录态，原样上抛，不广播', async () => {
    const auth = signedInStore()
    const original = auth.sessions.map((s) => s.id)
    const err = appError('INTERNAL_SERVER_ERROR')
    getSpy.mockRejectedValueOnce(err)

    await expect(auth.fetchSessions()).rejects.toBe(err)
    expect(auth.sessions.map((s) => s.id)).toEqual(original)
    expect(auth.me).toEqual(USER)
    expect(localStorage.getItem(AUTH_SYNC_KEY)).toBeNull()
  })

  it('401 未授权：清空登录态与列表；原先已登录则广播', async () => {
    const auth = signedInStore()
    const err = appError('AUTH_SESSION_REVOKED')
    getSpy.mockRejectedValueOnce(err)

    await expect(auth.fetchSessions()).rejects.toBe(err)
    expect(auth.me).toBeNull()
    expect(auth.sessions).toEqual([])
    expect(localStorage.getItem(AUTH_SYNC_KEY)).not.toBeNull()
  })

  it('未登录时 401：只清态，不广播', async () => {
    const auth = signedInStore([])
    auth.me = null
    getSpy.mockRejectedValueOnce(appError('AUTH_REQUIRED'))

    await expect(auth.fetchSessions()).rejects.toMatchObject({ code: 'AUTH_REQUIRED' })
    expect(auth.me).toBeNull()
    expect(localStorage.getItem(AUTH_SYNC_KEY)).toBeNull()
  })

  it('并发 GET：后发先回时，先发的慢响应被丢弃（只保留最新请求结果）', async () => {
    const auth = signedInStore([])
    const first = deferred<SessionInfo[]>()
    const second = deferred<SessionInfo[]>()
    getSpy.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)

    const p1 = auth.fetchSessions()
    const p2 = auth.fetchSessions()

    second.resolve([CURRENT, OTHER])
    await expect(p2).resolves.toEqual([CURRENT, OTHER])

    // 旧请求晚到：不覆盖更新的结果，且其返回值也是当前 state
    first.resolve([CURRENT, OLD, OTHER])
    await expect(p1).resolves.toEqual([CURRENT, OTHER])
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-other'])
  })
})

describe('auth.revokeAllSessions —— 退出所有设备', () => {
  it('成功：清空登录态/列表/关联账号并广播，使在途旧列表请求失效', async () => {
    const auth = signedInStore()
    auth.linkedAccounts = [{ id: 'acc-1', providerId: 'credential', accountId: 'user-test-1' }]
    const staleGet = deferred<SessionInfo[]>()
    getSpy.mockReturnValueOnce(staleGet.promise)
    const oldFetch = auth.fetchSessions()

    deleteSpy.mockResolvedValueOnce({ ok: true })

    await auth.revokeAllSessions()
    expect(deleteSpy).toHaveBeenCalledWith('/me/sessions')
    expect(auth.me).toBeNull()
    expect(auth.sessions).toEqual([])
    expect(auth.linkedAccounts).toEqual([])
    expect(localStorage.getItem(AUTH_SYNC_KEY)).not.toBeNull()

    staleGet.resolve([CURRENT, OLD])
    await oldFetch
    expect(auth.sessions).toEqual([])
    expect(auth.me).toBeNull()
  })

  it.each([
    ['403 FORBIDDEN', appError('FORBIDDEN')],
    ['500 INTERNAL_SERVER_ERROR', appError('INTERNAL_SERVER_ERROR')],
    ['网络错误', appError('NETWORK_ERROR')],
  ])('真实失败 %s：保留登录态与列表，原样上抛，不广播', async (_label, err) => {
    const auth = signedInStore()
    deleteSpy.mockRejectedValueOnce(err)

    await expect(auth.revokeAllSessions()).rejects.toBe(err)
    expect(auth.me).toEqual(USER)
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-old', 'sess-other'])
    expect(localStorage.getItem(AUTH_SYNC_KEY)).toBeNull()
  })

  it('401 未授权：清态并广播后上抛，由视图跳登录页', async () => {
    const auth = signedInStore()
    deleteSpy.mockRejectedValueOnce(appError('AUTH_SESSION_EXPIRED'))

    await expect(auth.revokeAllSessions()).rejects.toMatchObject({ code: 'AUTH_SESSION_EXPIRED' })
    expect(auth.me).toBeNull()
    expect(auth.sessions).toEqual([])
    expect(localStorage.getItem(AUTH_SYNC_KEY)).not.toBeNull()
  })
})

describe('auth.resyncSession —— 跨标签页同步后补拉设备列表', () => {
  const TOKEN_INFO = { accessExpiresAt: Date.now() + 3_600_000, refreshExpiresAt: Date.now() + 86_400_000 }

  beforeEach(() => {
    // scheduleTokenRefresh 会设置真实定时器；用假定时器承载，afterEach 恢复时一并丢弃
    vi.useFakeTimers()
  })

  it('已登录的标签页：刷新设备列表、授权与令牌调度，且不再向外广播（避免 ping-pong）', async () => {
    const auth = signedInStore([CURRENT, OLD])
    const authz = useAuthorizationStore()
    const fetchAuthz = vi.spyOn(authz, 'fetchAuthorization').mockResolvedValue(undefined)
    getSpy.mockImplementation(async (url: string) => {
      if (url === '/me') return USER
      if (url === '/me/sessions') return [CURRENT, OTHER]
      if (url === '/auth/tokens') return TOKEN_INFO
      if (url === '/me/authorization') return { roles: ['user'], permissions: [] }
      throw new Error(`Unexpected GET ${url}`)
    })

    await auth.resyncSession()

    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-other'])
    expect(fetchAuthz).toHaveBeenCalledTimes(1)
    expect(getSpy).toHaveBeenCalledWith('/auth/tokens')
    // 原先已登录 → /me 成功不广播；sessions 成功也不广播
    expect(localStorage.getItem(AUTH_SYNC_KEY)).toBeNull()
  })

  it('设备列表网络失败：静默保留旧列表，仍刷新授权与令牌调度，不阻断恢复', async () => {
    const auth = signedInStore([CURRENT, OLD])
    const authz = useAuthorizationStore()
    const fetchAuthz = vi.spyOn(authz, 'fetchAuthorization').mockResolvedValue(undefined)
    getSpy.mockImplementation(async (url: string) => {
      if (url === '/me') return USER
      if (url === '/me/sessions') throw appError('NETWORK_ERROR')
      if (url === '/auth/tokens') return TOKEN_INFO
      throw new Error(`Unexpected GET ${url}`)
    })

    await expect(auth.resyncSession()).resolves.toBeUndefined()
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-old'])
    expect(auth.me).toEqual(USER)
    expect(fetchAuthz).toHaveBeenCalledTimes(1)
    expect(getSpy).toHaveBeenCalledWith('/auth/tokens')

    // resyncing 已复位：再次调用可以真正执行
    getSpy.mockClear()
    getSpy.mockImplementation(async (url: string) => {
      if (url === '/me') return USER
      if (url === '/me/sessions') return [CURRENT]
      if (url === '/auth/tokens') return TOKEN_INFO
      throw new Error(`Unexpected GET ${url}`)
    })
    await auth.resyncSession()
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current'])
  })

  it('设备列表 401：清态并广播，不刷新授权、不请求令牌状态', async () => {
    const auth = signedInStore([CURRENT, OLD])
    const authz = useAuthorizationStore()
    const fetchAuthz = vi.spyOn(authz, 'fetchAuthorization').mockResolvedValue(undefined)
    getSpy.mockImplementation(async (url: string) => {
      if (url === '/me') return USER
      if (url === '/me/sessions') throw appError('AUTH_SESSION_EXPIRED')
      throw new Error(`Unexpected GET ${url}`)
    })

    await expect(auth.resyncSession()).resolves.toBeUndefined()
    expect(auth.me).toBeNull()
    expect(auth.sessions).toEqual([])
    expect(fetchAuthz).not.toHaveBeenCalled()
    expect(getSpy).not.toHaveBeenCalledWith('/auth/tokens')
    expect(localStorage.getItem(AUTH_SYNC_KEY)).not.toBeNull()
  })

  it('会话重校验 /me 网络失败：保持现状，不拉设备列表/授权/令牌，resyncing 复位', async () => {
    const auth = signedInStore([CURRENT, OLD])
    const authz = useAuthorizationStore()
    const fetchAuthz = vi.spyOn(authz, 'fetchAuthorization').mockResolvedValue(undefined)
    getSpy.mockRejectedValueOnce(appError('NETWORK_ERROR'))

    await expect(auth.resyncSession()).resolves.toBeUndefined()
    expect(auth.me).toEqual(USER)
    expect(auth.sessions.map((s) => s.id)).toEqual(['sess-current', 'sess-old'])
    expect(fetchAuthz).not.toHaveBeenCalled()
    expect(getSpy).not.toHaveBeenCalledWith('/auth/tokens')
    expect(localStorage.getItem(AUTH_SYNC_KEY)).toBeNull()
  })
})
