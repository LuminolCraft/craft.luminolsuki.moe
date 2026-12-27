/**
 * 玩家登录密码重置的本地流程指针（`player-password-reset.ts`）行为测试。
 *
 * 覆盖：写入 / 读取 / 清理、落盘结构只含 accountId 与 resetId、终态判断、
 * 不存在与损坏数据处理、多账号分槽、清理已不存在账号的记录、storage 不可用。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  PLAYER_PASSWORD_RESET_KEY_PREFIX,
  clearStoredPlayerPasswordReset,
  isTerminalStatus,
  playerPasswordResetKey,
  pruneStoredPlayerPasswordResets,
  readStoredPlayerPasswordReset,
  writeStoredPlayerPasswordReset,
} from './player-password-reset'

const ACCOUNT_ID = 'mc_account_1'
const RESET_ID = 'mcp_AbCdEfGhIjKlMnOpQrStUv'

function readRaw(accountId = ACCOUNT_ID): string | null {
  return localStorage.getItem(playerPasswordResetKey(accountId))
}

function allEntries(): string {
  const entries: string[] = []
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i)
    if (key) entries.push(`${key}=${localStorage.getItem(key) ?? ''}`)
  }
  return entries.join('|')
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('player-password-reset：本地流程指针', () => {
  it('写入后能读回，且落盘结构只有 accountId 与 resetId', () => {
    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)

    const raw = readRaw()
    expect(raw).not.toBeNull()
    const parsed = JSON.parse(raw ?? '{}') as Record<string, unknown>
    expect(Object.keys(parsed)).toEqual(['accountId', 'resetId'])
    expect(parsed).toEqual({ accountId: ACCOUNT_ID, resetId: RESET_ID })
    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)).toEqual({
      accountId: ACCOUNT_ID,
      resetId: RESET_ID,
    })
    // 整个 localStorage 只有这一条记录
    expect(allEntries()).toBe(`${playerPasswordResetKey(ACCOUNT_ID)}=${raw}`)
  })

  it('键名按账号分槽：多账号互不覆盖', () => {
    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)
    writeStoredPlayerPasswordReset('mc_account_2', 'mcp_second')

    expect(playerPasswordResetKey(ACCOUNT_ID)).toBe(
      `${PLAYER_PASSWORD_RESET_KEY_PREFIX}${ACCOUNT_ID}`,
    )
    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)?.resetId).toBe(RESET_ID)
    expect(readStoredPlayerPasswordReset('mc_account_2')?.resetId).toBe('mcp_second')
  })

  it('清理只删该账号的记录', () => {
    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)
    writeStoredPlayerPasswordReset('mc_account_2', 'mcp_second')

    clearStoredPlayerPasswordReset(ACCOUNT_ID)

    expect(readRaw()).toBeNull()
    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)).toBeNull()
    expect(readStoredPlayerPasswordReset('mc_account_2')?.resetId).toBe('mcp_second')
  })

  it('不存在时不返回记录，也不创建键', () => {
    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)).toBeNull()
    expect(localStorage.length).toBe(0)
  })

  it('空参数不写入、读取返回 null', () => {
    writeStoredPlayerPasswordReset('', RESET_ID)
    writeStoredPlayerPasswordReset(ACCOUNT_ID, '')

    expect(localStorage.length).toBe(0)
    expect(readStoredPlayerPasswordReset('')).toBeNull()
  })

  it.each([
    ['非法 JSON', '{not-json'],
    ['数组', '["mc_account_1","mcp_x"]'],
    ['null', 'null'],
    ['缺字段', JSON.stringify({ accountId: ACCOUNT_ID })],
    ['多余字段', JSON.stringify({ accountId: ACCOUNT_ID, resetId: RESET_ID, ticket: 'leak' })],
    ['类型不符', JSON.stringify({ accountId: ACCOUNT_ID, resetId: 123 })],
    ['空字符串值', JSON.stringify({ accountId: ACCOUNT_ID, resetId: '' })],
    ['账号与槽位不一致', JSON.stringify({ accountId: 'mc_other', resetId: RESET_ID })],
  ])('损坏数据（%s）→ 返回 null 并清掉该键', (_label, raw) => {
    localStorage.setItem(playerPasswordResetKey(ACCOUNT_ID), raw)

    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)).toBeNull()
    expect(readRaw()).toBeNull()
  })

  it('prune：删除已不存在账号的记录，保留仍存在的账号与其他键', () => {
    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)
    writeStoredPlayerPasswordReset('mc_gone', 'mcp_gone')
    localStorage.setItem('mc-pending-bind', '{"code":"123456"}')

    pruneStoredPlayerPasswordResets([ACCOUNT_ID])

    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)?.resetId).toBe(RESET_ID)
    expect(readRaw('mc_gone')).toBeNull()
    expect(localStorage.getItem('mc-pending-bind')).toBe('{"code":"123456"}')
  })

  it('prune：账号列表为空时清掉全部流程指针', () => {
    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)
    writeStoredPlayerPasswordReset('mc_account_2', 'mcp_second')

    pruneStoredPlayerPasswordResets([])

    expect(localStorage.length).toBe(0)
  })

  it('storage 读取抛错（隐私模式等）→ 返回 null 且不抛', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })

    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)).toBeNull()
  })

  it('storage 写入 / 删除抛错 → 静默忽略', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('denied')
    })

    expect(() => writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)).not.toThrow()
    expect(() => clearStoredPlayerPasswordReset(ACCOUNT_ID)).not.toThrow()
  })
})

describe('player-password-reset：终态判断', () => {
  it('succeeded / failed / expired / cancelled 为终态', () => {
    expect(isTerminalStatus('succeeded')).toBe(true)
    expect(isTerminalStatus('failed')).toBe(true)
    expect(isTerminalStatus('expired')).toBe(true)
    expect(isTerminalStatus('cancelled')).toBe(true)
  })

  it('code_sent / confirmed / dispatching 不是终态', () => {
    expect(isTerminalStatus('code_sent')).toBe(false)
    expect(isTerminalStatus('confirmed')).toBe(false)
    expect(isTerminalStatus('dispatching')).toBe(false)
  })
})
