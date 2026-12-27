import type { PlayerPasswordResetStatus } from '@/types/nexus'

/**
 * 玩家登录密码重置的本地流程指针（纯工具：只读写 localStorage，不含 Vue 状态与网络调用）。
 *
 * 存什么：每个绑定账号一个槽位，值严格只有 `{ accountId, resetId }` —— 用来在刷新 /
 * 换标签页后凭 `resetId` 查**真实后端状态**恢复界面。
 * 不存什么：验证码、ticket、当前网站密码、新玩家密码一律不落盘。ticket 只在弹窗内存里
 * 活到提交新密码；刷新后 `confirmed` 流程只能如实展示后端状态，不伪造凭据。
 */

/** localStorage 键前缀（按绑定账号 id 分槽，避免多账号互相覆盖流程指针） */
export const PLAYER_PASSWORD_RESET_KEY_PREFIX = 'mc-player-password-reset:'

/** 唯一允许落盘的结构：只有账号 ID 与流程 ID */
export interface StoredPlayerPasswordReset {
  accountId: string
  resetId: string
}

/** 终态：展示结果并停止轮询（`expired` 含状态接口按有效期推导出的过期） */
const TERMINAL_STATUSES: ReadonlySet<PlayerPasswordResetStatus> = new Set([
  'succeeded',
  'failed',
  'expired',
  'cancelled',
])

export function playerPasswordResetKey(accountId: string): string {
  return `${PLAYER_PASSWORD_RESET_KEY_PREFIX}${accountId}`
}

/** 终态判断：`succeeded` / `failed` / `expired` / `cancelled` */
export function isTerminalStatus(status: PlayerPasswordResetStatus): boolean {
  return TERMINAL_STATUSES.has(status)
}

/**
 * 严格解析：必须是只含 `accountId` 与 `resetId` 两个非空字符串的对象，
 * 且 `accountId` 与槽位键一致。任何多余字段、类型不符、键值错位都视为损坏。
 */
function parseRecord(raw: string | null, accountId: string): StoredPlayerPasswordReset | null {
  if (raw === null) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null
  const record = parsed as Record<string, unknown>
  if (Object.keys(record).length !== 2) return null
  const { accountId: storedAccountId, resetId } = record
  if (typeof storedAccountId !== 'string' || typeof resetId !== 'string') return null
  if (!storedAccountId || !resetId || storedAccountId !== accountId) return null
  return { accountId: storedAccountId, resetId }
}

function removeKey(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    /* storage 不可用（隐私模式等）忽略 */
  }
}

/** 读取某账号的流程指针；不存在、损坏或 storage 不可用时返回 null（损坏的记录顺手清掉） */
export function readStoredPlayerPasswordReset(accountId: string): StoredPlayerPasswordReset | null {
  if (!accountId || typeof localStorage === 'undefined') return null
  const key = playerPasswordResetKey(accountId)
  let raw: string | null = null
  try {
    raw = localStorage.getItem(key)
  } catch {
    return null
  }
  const record = parseRecord(raw, accountId)
  if (!record) {
    if (raw !== null) removeKey(key)
    return null
  }
  return record
}

/** 写入流程指针（只写账号 ID 与流程 ID）；参数非法或 storage 不可用时静默跳过 */
export function writeStoredPlayerPasswordReset(accountId: string, resetId: string): void {
  if (!accountId || !resetId || typeof localStorage === 'undefined') return
  try {
    const record: StoredPlayerPasswordReset = { accountId, resetId }
    localStorage.setItem(playerPasswordResetKey(accountId), JSON.stringify(record))
  } catch {
    /* 写入失败只影响刷新后的恢复，不阻断当前流程 */
  }
}

/** 清理某账号的流程指针（流程作废 / 404 / 账号失效时调用） */
export function clearStoredPlayerPasswordReset(accountId: string): void {
  if (!accountId || typeof localStorage === 'undefined') return
  removeKey(playerPasswordResetKey(accountId))
}

/**
 * 清理账号已不存在（解绑 / 删号 / 换账号）的流程指针。
 * 只按槽位键前缀枚举并删除，不解析内容、不发起任何请求。
 */
export function pruneStoredPlayerPasswordResets(existingAccountIds: Iterable<string>): void {
  if (typeof localStorage === 'undefined') return
  const existing = new Set(existingAccountIds)
  const stale: string[] = []
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key || !key.startsWith(PLAYER_PASSWORD_RESET_KEY_PREFIX)) continue
      const accountId = key.slice(PLAYER_PASSWORD_RESET_KEY_PREFIX.length)
      if (!accountId || !existing.has(accountId)) stale.push(key)
    }
  } catch {
    return
  }
  for (const key of stale) removeKey(key)
}
