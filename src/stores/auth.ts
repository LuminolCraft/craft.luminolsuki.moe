import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api, isAppError, refreshSessionTokens } from '@/lib/api'
import { authClient, toAppError } from '@/lib/auth-client'
import { clearSkinCache } from '@/lib/skin'
import { resolveInternalPath } from '@/utils/internalPath'
import { useAuthorizationStore } from '@/stores/authorization'
import { useNexusStore } from '@/stores/nexus'
import { useNotificationsStore } from '@/stores/notifications'
import type {
  AppError,
  PasswordChangeOtpInfo,
  SessionInfo,
  SessionRevokeResult,
  User,
} from '@/types/auth'

/** 这些 401 code 一律视为"未登录"并清空本地用户态（v1 文档 §19/§20） */
export const UNAUTH_CODES: ReadonlySet<string> = new Set([
  'AUTH_REQUIRED',
  'UNAUTHORIZED',
  'AUTH_SESSION_EXPIRED',
  'AUTH_SESSION_REVOKED',
])

/** 跨标签页登录态同步：登录/登出时写入，其他标签页监听 storage 事件后重新校验会话 */
export const AUTH_SYNC_KEY = 'nexus-auth-event'

function broadcastAuthChange() {
  try {
    localStorage.setItem(AUTH_SYNC_KEY, String(Date.now()))
  } catch {
    /* storage 不可用（隐私模式等）忽略——仅影响跨标签页实时同步 */
  }
}

/** sessionStorage key：记录最近一次 OAuth 登录/绑定的 provider 标签（QQ/GitHub） */
export const OAUTH_PROVIDER_KEY = 'oauth-provider-label'

/**
 * 认证 store = UI 缓存（v1 文档 §7/§8）。
 *
 * 正确模型：Better Auth Session（/api/auth/get-session）→ GET /api/v1/me → Store → UI。
 * - `me` 是 Nexus 业务用户（/api/v1/me，统一 Envelope）
 * - 登录态 Source of Truth 是服务端 Better Auth Session，store 不持有任何 Token
 * - 页面刷新后必须重新向服务端确认，不依赖本地持久化
 */
/** Better Auth account 行（GET /api/auth/list-accounts 元素） */
export interface LinkedAccount {
  id: string
  providerId: string
  accountId: string
  createdAt?: number
  updatedAt?: number
  scopes?: string[] | null
  [key: string]: unknown
}

export const useAuthStore = defineStore('auth', () => {
  const me = ref<User | null>(null)
  const initialized = ref(false)
  const loading = ref(false)
  const sessions = ref<SessionInfo[]>([])
  const linkedAccounts = ref<LinkedAccount[]>([])

  /**
   * 设备列表请求代际：GET /me/sessions 只有在发起后没有更新的请求、也没有发生
   * 清态/撤销时才能写回，避免慢响应把刚移除的旧设备「复活」。
   */
  let sessionsSeq = 0

  const isAuthenticated = computed(() => me.value !== null)

  /** 记录本次发起的 OAuth provider 标签，供回调页识别登录方式（storage 不可用忽略） */
  function setOAuthProviderLabel(label: 'QQ' | 'GitHub') {
    try {
      sessionStorage.setItem(OAUTH_PROVIDER_KEY, label)
    } catch {
      /* storage 不可用忽略 */
    }
  }

  function clearAuthState() {
    clearTokenTimer()
    // 任何清态（登出/被踢/撤销当前会话）都让在途的设备列表请求失效，避免旧响应把状态写回来
    sessionsSeq += 1
    me.value = null
    sessions.value = []
    linkedAccounts.value = []
    // 授权态与业务数据缓存随登录态一并清空（均为仅内存缓存）
    useAuthorizationStore().reset()
    useNexusStore().reset()
    clearSkinCache()
    // 登出/会话失效：断开站内通知 WS 长连接并停止重连（幂等，未连接时为空操作）
    useNotificationsStore().disconnect()
  }

  /**
   * GET /api/v1/me —— 业务登录态判断依据。
   * 401 系 code → 清态视为未登录；网络等其它错误 → 上抛且不清态（避免离线误显示"未登录"）。
   *
   * 登录态「转移」检测与跨标签页广播：
   * - 未登录 → 已登录（邮箱验证自动登录 / OAuth 回调后首建会话等）→ 广播；
   * - 已登录 → 失效（会话过期 / 被踢下线）→ 清态并广播，其他标签页同步跳登录页。
   * 广播消息仅作为"重新拉取"信号（App.vue 收到后 resyncSession 回服务端校验），
   * 伪造广播无法提权；重复广播幂等无害。
   */
  async function fetchCurrentUser() {
    const wasAuthenticated = me.value !== null
    try {
      me.value = await api.get<User>('/me')
      if (!wasAuthenticated) {
        broadcastAuthChange()
        // 登录态建立（含刷新页面恢复会话/OAuth 回调/跨标签页同步）：打开站内通知 WS
        useNotificationsStore().connect()
      }
    } catch (e) {
      if (UNAUTH_CODES.has((e as AppError).code)) {
        clearAuthState()
        if (wasAuthenticated) broadcastAuthChange()
      } else {
        throw e
      }
    }
  }

  /**
   * 应用启动初始化（v1 文档 §8）：
   * Better Auth Session 存在 → 拉取 /api/v1/me 建立业务登录态；无 Session → 未登录。
   */
  /**
   * 应用启动初始化（v1 文档 §8）。
   *
   * 两个约束（都修过 bug）：
   * 1. **in-flight 去重**：公开路由的 fire-and-forget 初始化与随后受保护路由的
   *    `await initialize()` 会并发，"首屏打两遍 get-session + /me"。
   * 2. **失败不置 initialized**：此前 `finally` 无条件置 true，一次网络抖动就把
   *    全站判成未登录且永不再重试（必须手动刷新）；现在只有拿到确定结果
   *    （有 Session 且 /me 成功，或明确无 Session）才置 true。
   */
  let initPromise: Promise<void> | null = null

  async function initialize() {
    if (initialized.value) return
    if (initPromise) return initPromise
    initPromise = doInitialize().finally(() => {
      initPromise = null
    })
    return initPromise
  }

  async function doInitialize() {
    loading.value = true
    try {
      // 统一走业务 API：apiClient 拦截器在 Access Token 过期时用 Refresh Token
      // 单飞续期并重放（以双令牌 Cookie 作为业务 API 登录态）
      try {
        await fetchCurrentUser()
        if (me.value) {
          await useAuthorizationStore().fetchAuthorization()
          scheduleTokenRefresh()
        }
      } catch (e) {
        if (UNAUTH_CODES.has((e as AppError).code)) {
          clearAuthState()
        } else {
          // 网络异常：保持 initialized=false，下次导航重试
          return
        }
      }
      initialized.value = true
    } finally {
      loading.value = false
    }
  }

  // ---------------------------------------------------------------------------
  // 双令牌：Access Token 到期前静默续期（Refresh Token 存在 HttpOnly Cookie 中，
  // 前端只负责调度 /auth/refresh；并发 401 由 api.ts 的 single-flight 锁合并）
  // ---------------------------------------------------------------------------
  let tokenTimer: number | null = null
  let refreshing = false

  function clearTokenTimer() {
    if (tokenTimer !== null) {
      window.clearTimeout(tokenTimer)
      tokenTimer = null
    }
  }

  async function scheduleTokenRefresh() {
    clearTokenTimer()
    try {
      const info = await api.get<{ accessExpiresAt: number; refreshExpiresAt: number | null }>(
        '/auth/tokens',
      )
      const lead = 60_000
      const delay = Math.max(5_000, info.accessExpiresAt - lead - Date.now())
      tokenTimer = window.setTimeout(() => {
        void refreshTokensNow()
      }, delay)
    } catch {
      /* 令牌状态查询失败不阻断主流程：下次 401 由拦截器兜底续期 */
    }
  }

  async function refreshTokensNow() {
    if (refreshing) return
    refreshing = true
    try {
      const ok = await refreshSessionTokens()
      if (ok) await scheduleTokenRefresh()
    } finally {
      refreshing = false
    }
  }

  /** 邮箱密码登录（Better Auth /api/auth/sign-in/email）。成功后建立 HttpOnly Session 并拉取 /me */
  async function signIn(email: string, password: string, rememberMe: boolean, redirect?: unknown) {
    const { error } = await authClient.signIn.email({
      email,
      password,
      rememberMe,
      // 配合 emailVerification.autoSignInAfterVerification：验证成功后自动登录并 302 回站内地址（指南 §4）
      callbackURL: window.location.origin + resolveInternalPath(redirect, '/'),
    })
    if (error) throw toAppError(error)
    // 换账号：先清掉上一个账号的授权缓存，避免拉取失败时残留旧角色
    useAuthorizationStore().reset()
    await fetchCurrentUser()
    await useAuthorizationStore().fetchAuthorization()
    scheduleTokenRefresh()
    broadcastAuthChange()
  }

  /**
   * 注册（Better Auth /api/auth/sign-up/email）。
   * 返回是否已自动进入登录态：后端若要求邮箱验证则不会建立 Session。
   *
   * `birthday` 为选填生日（`YYYY-MM-DD`）：经后端 `user.additionalFields`
   * 载体列随注册请求提交，bootstrap 落到 Nexus users.birthday；
   * 注册填写**不算**用掉那一次自助修改机会。
   * BA 客户端未启用 `inferAdditionalFields`，故按扩展字段透传（cast）。
   */
  async function signUp(
    name: string,
    email: string,
    password: string,
    birthday?: string,
  ): Promise<boolean> {
    const signUpEmail = authClient.signUp.email as unknown as (opts: {
      name: string
      email: string
      password: string
      birthday?: string
    }) => Promise<{ error?: unknown }>
    const { error } = await signUpEmail({
      name,
      email,
      password,
      ...(birthday ? { birthday } : {}),
    })
    if (error) throw toAppError(error)
    try {
      await fetchCurrentUser()
    } catch {
      /* 无 Session（待邮箱验证）时 /me 401 → 已清态，属正常路径 */
    }
    if (isAuthenticated.value) scheduleTokenRefresh()
    return isAuthenticated.value
  }

  /** 登出当前设备（Better Auth /api/auth/sign-out），并清理本地态 */
  async function signOut() {
    try {
      // 走 Nexus 登出适配：同时撤销会话行 + Refresh Token 并清除双令牌 Cookie
      await api.post('/auth/logout')
    } finally {
      clearAuthState()
      broadcastAuthChange()
    }
  }

  /**
   * 跨标签页同步：强制重新校验服务端会话并刷新本地登录态（绕过 initialize 的
   * initialized 短路）。由 App.vue 的 storage 事件监听在其他标签页登录/登出时调用。
   */
  let resyncing = false
  async function resyncSession() {
    if (resyncing) return
    resyncing = true
    try {
      await fetchCurrentUser()
      if (me.value) {
        // 其他标签页/设备上的会话变动（含撤销）经此同步：补拉设备列表；
        // 列表失败（网络/5xx）不得阻断登录态恢复和后续授权刷新
        try {
          await fetchSessions()
        } catch {
          /* 401 已由 fetchSessions 清态并广播；其余错误静默，等下次刷新 */
        }
      }
      if (me.value) {
        useAuthorizationStore().reset()
        await useAuthorizationStore().fetchAuthorization()
        scheduleTokenRefresh()
      } else {
        clearAuthState()
      }
    } catch {
      /* 网络异常：保持现状，下次事件再试 */
    } finally {
      resyncing = false
    }
  }

  /** 请求密码重置邮件。redirectTo 为重置落地页（v1 文档 §13） */
  async function requestPasswordReset(email: string) {
    const redirectTo = `${window.location.origin}/reset-password`
    const { error } = await authClient.requestPasswordReset({ email, redirectTo })
    if (error) throw toAppError(error)
  }

  /** 使用邮件链接中的 token 重置密码（v1 文档 §13，token 不落地存储） */
  async function resetPassword(newPassword: string, token: string) {
    const { error } = await authClient.resetPassword({ newPassword, token })
    if (error) throw toAppError(error)
  }

  /**
   * 重发邮箱验证邮件（Better Auth /api/auth/send-verification-email）。
   * 未登录可凭 { email } 调用：用于「未验证 + 找回密码被门禁拦截」的自愈
   * 路径——先完成验证，再登录 / 重置密码。防枚举：无论邮箱是否存在恒 200。
   */
  async function sendVerificationEmail(email: string) {
    const fn = authClient.sendVerificationEmail as unknown as (opts: unknown) => Promise<{
      error?: unknown
    }>
    const { error } = await fn({ email, callbackURL: `${window.location.origin}/` })
    if (error) throw toAppError(error)
  }

  /** 使用验证 token 完成邮箱验证，成功后刷新业务登录态（v1 文档 §14） */
  async function verifyEmail(token: string) {
    const { error } = await authClient.verifyEmail({ query: { token } })
    if (error) throw toAppError(error)
    try {
      await fetchCurrentUser()
    } catch {
      /* 未登录状态下验证成功（邮件链接新开浏览器）→ 忽略 /me 401 */
    }
  }

  /**
   * QQ 登录（Better Auth genericOAuth，走整页跳转授权）。
   * 客户端动态代理 signIn.social，provider 'qq' 非内置联合类型，沿用 cast。
   * 返回 { url } 时手动跳转；若客户端已自动跳转则无需处理。
   *
   * callbackURL 必须传绝对地址：OAuth 回调发生在 API 域名上（302 Location
   * 相对路径按 API origin 解析），相对路径会让登录成功后落到 API 的 404 JSON 页。
   */
  async function signInWithQQ(redirect?: unknown) {
    setOAuthProviderLabel('QQ')
    const origin = window.location.origin
    const result = await (authClient.signIn.social as unknown as (opts: unknown) => Promise<{
      data?: { url?: string } | null
      error?: unknown
    }>)({
      provider: 'qq',
      callbackURL: origin + resolveInternalPath(redirect, '/settings'),
      errorCallbackURL: `${origin}/login`,
    })
    if (result.error) throw toAppError(result.error)
    const url = result.data?.url
    if (url) window.location.href = url
  }

  /**
   * GitHub 登录（Better Auth genericOAuth，走整页跳转授权）。
   * 客户端动态代理 signIn.social，沿用 cast，结构与 signInWithQQ 一致。
   * 返回 { url } 时手动跳转；若客户端已自动跳转则无需处理。
   * callbackURL 绝对地址理由同 signInWithQQ。
   */
  async function signInWithGitHub(redirect?: unknown) {
    setOAuthProviderLabel('GitHub')
    const origin = window.location.origin
    const result = await (authClient.signIn.social as unknown as (opts: unknown) => Promise<{
      data?: { url?: string } | null
      error?: unknown
    }>)({
      provider: 'github',
      callbackURL: origin + resolveInternalPath(redirect, '/'),
      errorCallbackURL: `${origin}/login`,
    })
    if (result.error) throw toAppError(result.error)
    const url = result.data?.url
    if (url) window.location.href = url
  }

  /**
   * 获取当前账号绑定的登录方式列表（GET /api/auth/list-accounts）。
   * better-auth 客户端动态代理方法 listAccounts。
   */
  async function fetchLinkedAccounts(): Promise<LinkedAccount[]> {
    const fn = authClient.listAccounts as unknown as () => Promise<{ data?: LinkedAccount[] | null }>
    const { data } = await fn()
    linkedAccounts.value = Array.isArray(data) ? data : []
    return linkedAccounts.value
  }

  /**
   * 关联 QQ 登录方式（POST /api/auth/link-social）。
   * 发起恒 200，冲突在 QQ 回调后由服务端判定并 302 到 errorCallbackURL。
   * 返回 { url } 时手动跳转到 QQ 授权页。
   */
  async function linkQQ() {
    setOAuthProviderLabel('QQ')
    const fn = authClient.linkSocial as unknown as (opts: unknown) => Promise<{
      data?: { url?: string } | null
      error?: unknown
    }>
    const origin = window.location.origin
    const { data, error } = await fn({
      provider: 'qq',
      callbackURL: `${origin}/settings/security`,
      errorCallbackURL: `${origin}/auth/link-error`,
    })
    if (error) throw toAppError(error)
    const url = data?.url
    if (url) window.location.href = url
  }

  /**
   * 关联 GitHub 登录方式（POST /api/auth/link-social）。
   * 发起恒 200，冲突在 GitHub 回调后由服务端判定并 302 到 errorCallbackURL。
   * 返回 { url } 时手动跳转到 GitHub 授权页。
   */
  async function linkGitHub() {
    setOAuthProviderLabel('GitHub')
    const fn = authClient.linkSocial as unknown as (opts: unknown) => Promise<{
      data?: { url?: string } | null
      error?: unknown
    }>
    const origin = window.location.origin
    const { data, error } = await fn({
      provider: 'github',
      callbackURL: `${origin}/settings/security`,
      errorCallbackURL: `${origin}/auth/link-error`,
    })
    if (error) throw toAppError(error)
    const url = data?.url
    if (url) window.location.href = url
  }

  /**
   * 解绑登录方式（POST /api/auth/unlink-account）。
   * 入参为 account 行 id（非 providerId）。
   */
  async function unlinkLinkedAccount(accountId: string) {
    const fn = authClient.unlinkAccount as unknown as (opts: unknown) => Promise<{ error?: unknown }>
    const { error } = await fn({ accountId })
    if (error) throw toAppError(error)
    await fetchLinkedAccounts()
  }

  /**
   * 修改邮箱（POST /api/auth/change-email）。
   * QQ 空壳账号（邮箱未验证）可直接改邮箱并收验证邮件。
   */
  async function changeEmail(newEmail: string) {
    const fn = authClient.changeEmail as unknown as (opts: unknown) => Promise<{ error?: unknown }>
    const { error } = await fn({
      newEmail,
      callbackURL: `${window.location.origin}/settings/security`,
    })
    if (error) throw toAppError(error)
  }

  /**
   * 设置登录密码（POST /api/v1/me/set-password，后端自定义接口）。
   * 仅允许无 credential 的 QQ 空壳账号调用；成功后刷新登录方式与 /me。
   */
  async function setPassword(newPassword: string) {
    await api.post('/me/set-password', { newPassword })
    await fetchLinkedAccounts()
    await fetchCurrentUser()
  }

  /**
   * 发送改密验证码（POST /api/v1/me/password-change/otp，需当前密码）。
   *
   * 改密事前门禁第一步：服务端**先校验当前密码**再投递 6 位验证码
   * （10 分钟有效、仅可用一次），响应只回打码邮箱与有效期。
   * 带密码是刻意的——否则只要持有会话就能反复触发验证码邮件，对被
   * 盗号者的邮箱轰炸，并把其每日邮件配额刷掉（之后本人收不到重置邮件）。
   *
   * 同一封邮件同时是安全预警：正文写明「不是你本人操作请立即重置密码」
   * 并附链接，故即使攻击者持有会话与原密码，所有者也会在改密成功前收到提醒。
   */
  async function requestPasswordChangeOtp(
    currentPassword: string,
  ): Promise<PasswordChangeOtpInfo> {
    return await api.post<PasswordChangeOtpInfo>('/me/password-change/otp', { currentPassword })
  }

  /**
   * 修改登录密码（POST /api/v1/me/password，需邮箱验证码）。
   *
   * 链路：验证码校验 → 服务端带内部票据调 Better Auth 改密 → 撤销其他设备
   * 会话、当前设备重签 Cookie（响应透传 Set-Cookie，当前设备保持登录），
   * 故成功后重拉设备列表让安全页同步。
   * 错误按 code 分支：INVALID_PASSWORD（原密码错）/ PASSWORD_CHANGE_OTP_*
   * （验证码错/过期/超限）/ RATE_LIMITED（带 resetAt）。
   */
  async function changePassword(currentPassword: string, newPassword: string, otp: string) {
    await api.post<{ ok: true }>('/me/password', { currentPassword, newPassword, otp })
    await fetchSessions()
  }

  /**
   * 注销账号（DELETE /api/v1/me，不可逆自服务）。
   * 服务端按登录方式强制二选一：有 credential → 必须传 password（BA 验密）；
   * 纯 OAuth → 必须传 confirm: true。成功后旧会话立即失效——清本地态并广播
   * 其他标签页同步（它们下次请求会 401 / 收到广播自动清态）。
   */
  async function deleteMyAccount(opts: { password?: string; confirm?: boolean }) {
    await api.delete('/me', { data: opts })
    clearAuthState()
    broadcastAuthChange()
  }

  /**
   * GET /api/v1/me/sessions —— 会话/设备列表。
   *
   * - 仅最新请求可写 state；过期响应直接丢弃（返回当前列表），不复活已撤销的行。
   * - 401 系：清登录态（原先已登录时广播），上抛由调用方按未登录处理。
   * - 其他错误（网络/5xx）：保留既有列表与登录态，原样上抛。
   */
  async function fetchSessions() {
    const seq = ++sessionsSeq
    try {
      const list = await api.get<SessionInfo[]>('/me/sessions')
      if (seq !== sessionsSeq) return sessions.value
      sessions.value = Array.isArray(list) ? list : []
      return sessions.value
    } catch (e) {
      if (seq === sessionsSeq && isAppError(e) && UNAUTH_CODES.has(e.code)) {
        const wasAuthenticated = me.value !== null
        clearAuthState()
        if (wasAuthenticated) broadcastAuthChange()
      }
      throw e
    }
  }

  /**
   * DELETE /api/v1/me/sessions/:id —— 撤销单个会话；若是当前会话则本地登录态同步失效。
   *
   * 幂等语义：200（含 alreadyRevoked:true）与旧后端的 404 NOT_FOUND 都表示该会话
   * 已确认失效，本地移行并返回 `{ alreadyRevoked }`。403/5xx/网络错误原样上抛，
   * 列表与登录态保持不变，绝不假成功。其他设备撤销成功后的权威列表刷新是尽力而为，
   * 刷新失败不会把已成功的撤销变成失败。
   */
  async function revokeSession(id: string): Promise<{ alreadyRevoked: boolean }> {
    const target = sessions.value.find((s) => s.id === id)
    let alreadyRevoked = false
    try {
      const result = await api.delete<SessionRevokeResult | undefined>(`/me/sessions/${id}`)
      alreadyRevoked = result?.alreadyRevoked === true
    } catch (e) {
      if (isAppError(e) && e.code === 'NOT_FOUND') {
        alreadyRevoked = true
      } else {
        if (isAppError(e) && UNAUTH_CODES.has(e.code)) {
          const wasAuthenticated = me.value !== null
          clearAuthState()
          if (wasAuthenticated) broadcastAuthChange()
        }
        throw e
      }
    }

    // 会话已确认失效：先让在途的旧列表请求作废，再本地移行
    sessionsSeq += 1
    sessions.value = sessions.value.filter((s) => s.id !== id)
    if (target?.current) {
      // 撤销当前会话：清理全部本地登录态并通知其他标签页重新校验
      clearAuthState()
      broadcastAuthChange()
      return { alreadyRevoked }
    }

    // 其他设备：通知其他标签页同步；后台拉权威列表（失败不影响已完成的撤销）
    broadcastAuthChange()
    try {
      await fetchSessions()
    } catch {
      /* 401 已由 fetchSessions 清态并广播；网络/5xx 保留本地移行结果 */
    }
    return { alreadyRevoked }
  }

  /**
   * DELETE /api/v1/me/sessions —— 退出所有设备（含当前），本地登录态随之失效。
   * 401 系：清态（原先已登录时广播）后上抛，由视图按未登录处理；
   * 403/5xx/网络错误：保留登录态与列表并上抛，不假成功。
   */
  async function revokeAllSessions() {
    try {
      await api.delete<SessionRevokeResult>('/me/sessions')
    } catch (e) {
      if (isAppError(e) && UNAUTH_CODES.has(e.code)) {
        const wasAuthenticated = me.value !== null
        clearAuthState()
        if (wasAuthenticated) broadcastAuthChange()
      }
      throw e
    }
    clearAuthState()
    broadcastAuthChange()
  }

  return {
    me,
    initialized,
    loading,
    sessions,
    linkedAccounts,
    isAuthenticated,
    initialize,
    resyncSession,
    fetchCurrentUser,
    signIn,
    signUp,
    signOut,
    requestPasswordReset,
    resetPassword,
    sendVerificationEmail,
    verifyEmail,
    signInWithQQ,
    signInWithGitHub,
    fetchLinkedAccounts,
    linkQQ,
    linkGitHub,
    unlinkLinkedAccount,
    changeEmail,
    setPassword,
    requestPasswordChangeOtp,
    changePassword,
    deleteMyAccount,
    fetchSessions,
    revokeSession,
    revokeAllSessions,
  }
})
