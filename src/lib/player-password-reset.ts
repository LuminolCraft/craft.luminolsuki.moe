import type { PlayerPasswordResetStatus } from '@/types/nexus'

/**
 * 玩家登录密码重置的流程指针（纯工具：只读写当前页面模块内存，不含 Vue 状态与网络调用）。
 *
 * 存什么：每个绑定账号一个槽位，值严格只有 `{ accountId, resetId }` —— 用来在关闭 /
 * 重新打开弹窗后凭 `resetId` 查**真实后端状态**恢复界面。
 * 不存什么：任何数据都不写入 Web Storage、IndexedDB 或 Cookie。验证码、ticket、当前网站
 * 密码、新玩家密码一律只存在于弹窗内存；页面刷新或新标签页不会恢复流程指针。
 */

/** 唯一允许保存的结构：只有账号 ID 与流程 ID */
export interface StoredPlayerPasswordReset {
  accountId: string
  resetId: string
}

/** 按绑定账号 id 分槽，仅存活于当前页面模块实例 */
const pointers = new Map<string, StoredPlayerPasswordReset>()

/** 终态：展示结果并停止轮询（`expired` 含状态接口按有效期推导出的过期） */
const TERMINAL_STATUSES: ReadonlySet<PlayerPasswordResetStatus> = new Set([
  'succeeded',
  'failed',
  'expired',
  'cancelled',
])

/** 终态判断：`succeeded` / `failed` / `expired` / `cancelled` */
export function isTerminalStatus(status: PlayerPasswordResetStatus): boolean {
  return TERMINAL_STATUSES.has(status)
}

/** 读取某账号的流程指针；不存在时返回 null。返回副本，调用方无法改写内部状态 */
export function readStoredPlayerPasswordReset(accountId: string): StoredPlayerPasswordReset | null {
  if (!accountId) return null
  const record = pointers.get(accountId)
  return record ? { ...record } : null
}

/** 写入流程指针（只保存账号 ID 与流程 ID）；参数非法时静默跳过 */
export function writeStoredPlayerPasswordReset(accountId: string, resetId: string): void {
  if (!accountId || !resetId) return
  pointers.set(accountId, { accountId, resetId })
}

/** 清理某账号的流程指针（流程作废 / 404 / 账号失效时调用） */
export function clearStoredPlayerPasswordReset(accountId: string): void {
  if (!accountId) return
  pointers.delete(accountId)
}

/**
 * 清理账号已不存在（解绑 / 删号 / 换账号）的流程指针。
 * 只遍历内存中的槽位并删除，不发起任何请求。
 */
export function pruneStoredPlayerPasswordResets(existingAccountIds: Iterable<string>): void {
  const existing = new Set(existingAccountIds)
  for (const accountId of [...pointers.keys()]) {
    if (!existing.has(accountId)) pointers.delete(accountId)
  }
}
