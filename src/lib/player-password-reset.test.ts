/**
 * 玩家登录密码重置的内存流程指针（`player-password-reset.ts`）行为测试。
 *
 * 覆盖：仅在当前页面内存保存、绝不写 Web Storage、写入 / 读取 / 替换 / 清理、
 * 多账号分槽、返回副本、清理已不存在账号的记录、终态判断。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearStoredPlayerPasswordReset,
  isTerminalStatus,
  pruneStoredPlayerPasswordResets,
  readStoredPlayerPasswordReset,
  writeStoredPlayerPasswordReset,
} from './player-password-reset'

const ACCOUNT_ID = 'mc_account_1'
const RESET_ID = 'mcp_AbCdEfGhIjKlMnOpQrStUv'

beforeEach(() => {
  localStorage.clear()
  pruneStoredPlayerPasswordResets([])
})

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  pruneStoredPlayerPasswordResets([])
})

describe('player-password-reset：内存流程指针', () => {
  it('写入后能读回，且不向 localStorage 写入流程 ID', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')

    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)

    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)).toEqual({
      accountId: ACCOUNT_ID,
      resetId: RESET_ID,
    })
    expect(localStorage.length).toBe(0)
    expect(setItem).not.toHaveBeenCalled()
  })

  it('读取返回副本，调用方改写结果不会污染内部指针', () => {
    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)
    const snapshot = readStoredPlayerPasswordReset(ACCOUNT_ID)
    if (snapshot) snapshot.resetId = 'mcp_tampered'

    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)?.resetId).toBe(RESET_ID)
  })

  it('按账号分槽：多账号互不覆盖', () => {
    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)
    writeStoredPlayerPasswordReset('mc_account_2', 'mcp_second')

    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)?.resetId).toBe(RESET_ID)
    expect(readStoredPlayerPasswordReset('mc_account_2')?.resetId).toBe('mcp_second')
  })

  it('同一账号重新发码：新指针替换旧指针', () => {
    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)
    writeStoredPlayerPasswordReset(ACCOUNT_ID, 'mcp_new')

    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)?.resetId).toBe('mcp_new')
  })

  it('清理只删该账号的指针', () => {
    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)
    writeStoredPlayerPasswordReset('mc_account_2', 'mcp_second')

    clearStoredPlayerPasswordReset(ACCOUNT_ID)

    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)).toBeNull()
    expect(readStoredPlayerPasswordReset('mc_account_2')?.resetId).toBe('mcp_second')
  })

  it('不存在时不返回记录', () => {
    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)).toBeNull()
  })

  it('空参数不写入、读取返回 null、清理不抛错', () => {
    writeStoredPlayerPasswordReset('', RESET_ID)
    writeStoredPlayerPasswordReset(ACCOUNT_ID, '')

    expect(readStoredPlayerPasswordReset('')).toBeNull()
    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)).toBeNull()
    expect(() => clearStoredPlayerPasswordReset('')).not.toThrow()
  })

  it('prune：删除已不存在账号的指针，保留仍存在的账号且不触碰 localStorage', () => {
    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)
    writeStoredPlayerPasswordReset('mc_gone', 'mcp_gone')
    localStorage.setItem('mc-pending-bind', '{"code":"123456"}')

    pruneStoredPlayerPasswordResets([ACCOUNT_ID])

    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)?.resetId).toBe(RESET_ID)
    expect(readStoredPlayerPasswordReset('mc_gone')).toBeNull()
    expect(localStorage.getItem('mc-pending-bind')).toBe('{"code":"123456"}')
  })

  it('prune：账号列表为空时清掉全部内存指针', () => {
    writeStoredPlayerPasswordReset(ACCOUNT_ID, RESET_ID)
    writeStoredPlayerPasswordReset('mc_account_2', 'mcp_second')

    pruneStoredPlayerPasswordResets([])

    expect(readStoredPlayerPasswordReset(ACCOUNT_ID)).toBeNull()
    expect(readStoredPlayerPasswordReset('mc_account_2')).toBeNull()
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
