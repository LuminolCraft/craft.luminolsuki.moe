import { ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/lib/api'
import type { User } from '@/types/auth'
import type {
  Ban,
  BindMinecraftInput,
  MinecraftAccount,
  MinecraftBindPending,
  MinecraftBindResult,
  PlayerPasswordResetCompleteInput,
  PlayerPasswordResetConfirmInput,
  PlayerPasswordResetConfirmResult,
  PlayerPasswordResetDispatchResult,
  PlayerPasswordResetOtpResult,
  PlayerPasswordResetStatusView,
} from '@/types/nexus'

/**
 * Nexus 用户域数据 store —— 「前端减负约束①：会话级缓存」的载体。
 *
 * 规则：
 * - /me/minecraft、/me/ban 在登录会话内只拉取一次，存内存
 * - 仅当对应变更操作成功后失效重拉（局部更新 + 标记重取）
 * - 禁止路由切换重拉、轮询、focus 刷新
 * - 未登录/401 时清空（交由调用方处理，本 store 不做认证判断）
 */

export const useNexusStore = defineStore('nexus', () => {
  // ---------- Minecraft 账号 ----------
  const minecraftAccounts = ref<MinecraftAccount[]>([])
  const minecraftLoaded = ref(false)

  async function fetchMyMinecraft(force = false): Promise<MinecraftAccount[]> {
    if (minecraftLoaded.value && !force) return minecraftAccounts.value
    minecraftAccounts.value = await api.get<MinecraftAccount[]>('/me/minecraft')
    minecraftLoaded.value = true
    return minecraftAccounts.value
  }

  /**
   * 查询当前用户未过期的 pending 预绑定（无则 null）。手册 §5（2026-09-08）：
   * 跨浏览器/跨设备恢复引导态的真相源，仅在绑定页挂载与重提后调用，勿轮询。
   */
  async function fetchMinecraftPending(): Promise<MinecraftBindPending | null> {
    return await api.get<MinecraftBindPending | null>('/me/minecraft/pending')
  }

  /**
   * 绑定 MC 账号（POST /me/minecraft）。两步流程：201 一律返回 pending
   * （验证码引导态，无 id 字段；只输名字，uuid 由插件核验时上报）。
   * 本方法不做缓存写入/刷新，由视图层依据结果处理。
   * 409 MINECRAFT_BIND_PENDING = 已有进行中的绑定（单 pending 强制）。
   */
  async function bindMinecraft(input: BindMinecraftInput): Promise<MinecraftBindResult> {
    return api.post<MinecraftBindResult>('/me/minecraft', input)
  }

  /**
   * 手动取消进行中的绑定（DELETE /me/minecraft/pending，幂等）。
   * 取消后可立即重新发起；过期的 pending 由后端自愈清理，无需先查。
   */
  async function cancelMinecraftPending(): Promise<void> {
    await api.delete('/me/minecraft/pending')
  }

  async function unbindMinecraft(id: string) {
    await api.delete<unknown>(`/me/minecraft/${id}`)
    minecraftAccounts.value = minecraftAccounts.value.filter((a) => a.id !== id)
    // 解绑会影响封禁记录 → 失效缓存
    bansLoaded.value = false
  }

  // ---------- 玩家登录密码重置（流程状态与凭据不入 store，由弹窗局部持有） ----------

  /**
   * 发送玩家登录密码重置验证码（POST /me/minecraft/:id/password-reset/otp，无请求体）。
   *
   * `id` 是绑定记录 id（`mc_...`），不是玩家 UUID。返回 200 只表示流程已创建并已调用
   * 发信（邮件传输 best-effort，不保证送达）。本方法不缓存流程状态、不保存任何凭据。
   */
  async function requestPlayerPasswordResetOtp(id: string): Promise<PlayerPasswordResetOtpResult> {
    return api.post<PlayerPasswordResetOtpResult>(
      `/me/minecraft/${encodeURIComponent(id)}/password-reset/otp`,
    )
  }

  /**
   * 验证码 + （有网站密码时）当前网站登录密码二次确认
   * （POST /me/minecraft/:id/password-reset/confirm）。
   *
   * 返回的 `ticket` 只出现这一次，调用方只在内存里短暂持有；本方法不保存它。
   */
  async function confirmPlayerPasswordReset(
    id: string,
    input: PlayerPasswordResetConfirmInput,
  ): Promise<PlayerPasswordResetConfirmResult> {
    return api.post<PlayerPasswordResetConfirmResult>(
      `/me/minecraft/${encodeURIComponent(id)}/password-reset/confirm`,
      input,
    )
  }

  /**
   * 提交新的玩家登录密码并进入异步下发
   * （POST /me/minecraft/:id/password-reset/complete）。
   *
   * 成功是 HTTP 202（axios 视为成功，拦截器照常拆信封）：只表示后端已受理并开始下发，
   * 最终结果必须来自状态查询。ticket 成功后立即作废，调用方不得重复提交。
   */
  async function completePlayerPasswordReset(
    id: string,
    input: PlayerPasswordResetCompleteInput,
  ): Promise<PlayerPasswordResetDispatchResult> {
    return api.post<PlayerPasswordResetDispatchResult>(
      `/me/minecraft/${encodeURIComponent(id)}/password-reset/complete`,
      input,
    )
  }

  /**
   * 查询重置流程状态（GET /me/minecraft/password-resets/:resetId，仅本人可查）。
   *
   * 路径参数是 `resetId`（不是账号 ID）；响应里的 `minecraftAccountId` 用于定位账号。
   */
  async function fetchPlayerPasswordResetStatus(
    resetId: string,
  ): Promise<PlayerPasswordResetStatusView> {
    return api.get<PlayerPasswordResetStatusView>(
      `/me/minecraft/password-resets/${encodeURIComponent(resetId)}`,
    )
  }

  // ---------- 本人有效封禁 ----------
  const myBans = ref<Ban[]>([])
  const bansLoaded = ref(false)

  async function fetchMyBans(force = false): Promise<Ban[]> {
    if (bansLoaded.value && !force) return myBans.value
    myBans.value = await api.get<Ban[]>('/me/ban')
    bansLoaded.value = true
    return myBans.value
  }

  // ---------- 资料更新（PATCH /me） ----------
  async function updateMe(input: {
    username?: string
    email?: string
    /** 生日：`YYYY-MM-DD` 设置 / `null` 清空；同值提交后端视为无操作（不消耗自改机会） */
    birthday?: string | null
  }): Promise<User> {
    const updated = await api.patch<User>('/me', input)
    // 同步 auth store 的 me（避免多页面读到旧资料；不减负额外交互）
    const { useAuthStore } = await import('@/stores/auth')
    useAuthStore().me = updated
    return updated
  }

  /**
   * 领取「今年生日祝福」的展示名额（POST /me/birthday-greeting）。
   *
   * 「今天是否生日」由调用方按浏览器本地日期判定；本接口只做**服务端记账**
   * （KV，key = 用户 + 站点年份），返回今年是否由本次展示——同一账号同年只有
   * 第一次返回 true，换设备 / 换浏览器 / 清缓存拿到的都是 false。
   */
  async function claimBirthdayGreeting(): Promise<{ shouldShow: boolean }> {
    return api.post<{ shouldShow: boolean }>('/me/birthday-greeting')
  }

  /** 登出/清态时由 auth store 调用 */
  function reset() {
    minecraftAccounts.value = []
    minecraftLoaded.value = false
    myBans.value = []
    bansLoaded.value = false
  }

  /**
   * 管理员强制解绑某用户的 MC 账号（DELETE /admin/users/:userId/minecraft/:accountId）。
   * 手册 §6：404 USER_NOT_FOUND / MINECRAFT_ACCOUNT_NOT_FOUND，权限 admin/owner。
   */
  async function adminForceUnbindMinecraft(userId: string, accountId: string) {
    await api.delete<unknown>(`/admin/users/${userId}/minecraft/${accountId}`)
  }

  /**
   * 管理员修改/清空某用户生日（PATCH /admin/users/:id/birthday）。
   * 与用户自助修改的差别：**不消耗也不重置**用户那一次自改机会；
   * `null` / 空串 = 清空；同值后端幂等返回 200。
   */
  async function adminChangeBirthday(
    userId: string,
    birthday: string | null,
  ): Promise<{ ok: boolean; birthday: string | null }> {
    return api.patch<{ ok: boolean; birthday: string | null }>(`/admin/users/${userId}/birthday`, {
      birthday,
    })
  }

  return {
    minecraftAccounts,
    minecraftLoaded,
    myBans,
    bansLoaded,
    fetchMyMinecraft,
    fetchMinecraftPending,
    bindMinecraft,
    cancelMinecraftPending,
    unbindMinecraft,
    requestPlayerPasswordResetOtp,
    confirmPlayerPasswordReset,
    completePlayerPasswordReset,
    fetchPlayerPasswordResetStatus,
    fetchMyBans,
    updateMe,
    claimBirthdayGreeting,
    adminForceUnbindMinecraft,
    adminChangeBirthday,
    reset,
  }
})
