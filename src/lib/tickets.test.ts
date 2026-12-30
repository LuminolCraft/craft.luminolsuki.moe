import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { apiMock, uploadMock, refreshMock } = vi.hoisted(() => ({
  apiMock: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  uploadMock: vi.fn(),
  refreshMock: vi.fn(),
}))

vi.mock('@/lib/api-base', () => ({ API_BASE_URL: 'http://api.test' }))
vi.mock('@/lib/api', () => ({
  api: { ...apiMock, upload: uploadMock },
  apiClient: {},
  refreshSessionTokens: refreshMock,
  isAppError: (value: unknown): value is { code: string; message?: string } =>
    typeof value === 'object' && value !== null && 'code' in value,
  errorToResetAt: () => null,
}))

import {
  assignTicket,
  claimTicket,
  confirmMyTicket,
  createTicket,
  deleteMyTicketAttachment,
  getMyTicket,
  getQueueTicket,
  getTicketAttachmentContent,
  getTicketStats,
  listMyTickets,
  listQueueTickets,
  listTicketAssignableUsers,
  releaseTicketClaim,
  reopenMyTicket,
  sendMyTicketMessage,
  sendStaffTicketMessage,
  ticketErrorKey,
  updateTicketStatus,
  uploadTicketAttachment,
} from './tickets'

beforeEach(() => {
  vi.resetAllMocks()
  for (const fn of Object.values(apiMock)) fn.mockResolvedValue(undefined)
  uploadMock.mockResolvedValue(undefined)
  refreshMock.mockResolvedValue(false)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ticket API client contract', () => {
  it('maps the 14 text endpoints to exact paths, methods, queries, and bodies', async () => {
    await listMyTickets({ page: 2, limit: 20, status: 'resolved', module: 'lobby' })
    expect(apiMock.get).toHaveBeenLastCalledWith(
      '/me/tickets?page=2&limit=20&status=resolved&module=lobby',
    )

    await getMyTicket('ticket/with space')
    expect(apiMock.get).toHaveBeenLastCalledWith('/me/tickets/ticket%2Fwith%20space')

    await createTicket({
      module: 'vanilla',
      subject: '连接超时',
      content: '详细描述',
      attachmentIds: ['tatt_1'],
    })
    expect(apiMock.post).toHaveBeenLastCalledWith('/me/tickets', {
      module: 'vanilla',
      subject: '连接超时',
      content: '详细描述',
      attachmentIds: ['tatt_1'],
    })

    await sendMyTicketMessage('ticket_1', { body: '补充信息', attachmentIds: ['tatt_2'] })
    expect(apiMock.post).toHaveBeenLastCalledWith('/me/tickets/ticket_1/messages', {
      body: '补充信息',
      attachmentIds: ['tatt_2'],
    })

    await confirmMyTicket('ticket_1')
    expect(apiMock.post).toHaveBeenLastCalledWith('/me/tickets/ticket_1/confirm')

    await reopenMyTicket('ticket_1')
    expect(apiMock.post).toHaveBeenLastCalledWith('/me/tickets/ticket_1/reopen', {})
    await reopenMyTicket('ticket_1', { message: '仍然无法进入' })
    expect(apiMock.post).toHaveBeenLastCalledWith('/me/tickets/ticket_1/reopen', {
      message: '仍然无法进入',
    })

    await listQueueTickets({
      page: 3,
      limit: 50,
      status: 'waiting_user',
      module: 'vanilla',
      group: 'lobby',
    })
    expect(apiMock.get).toHaveBeenLastCalledWith(
      '/tickets?page=3&limit=50&status=waiting_user&module=vanilla&group=lobby',
    )

    await getQueueTicket('ticket_1')
    expect(apiMock.get).toHaveBeenLastCalledWith('/tickets/ticket_1')

    await claimTicket('ticket_1')
    expect(apiMock.post).toHaveBeenLastCalledWith('/tickets/ticket_1/claim')

    await releaseTicketClaim('ticket_1')
    expect(apiMock.delete).toHaveBeenLastCalledWith('/tickets/ticket_1/claim')

    await sendStaffTicketMessage('ticket_1', {
      body: '已处理',
      visibility: 'internal',
      attachmentIds: ['tatt_3'],
    })
    expect(apiMock.post).toHaveBeenLastCalledWith('/tickets/ticket_1/messages', {
      body: '已处理',
      visibility: 'internal',
      attachmentIds: ['tatt_3'],
    })

    await updateTicketStatus('ticket_1', 'resolved')
    expect(apiMock.patch).toHaveBeenLastCalledWith('/tickets/ticket_1/status', {
      status: 'resolved',
    })

    await assignTicket('ticket_1', { responsibleGroup: 'website', assigneeId: 'user_2' })
    expect(apiMock.patch).toHaveBeenLastCalledWith('/admin/tickets/ticket_1/assignment', {
      responsibleGroup: 'website',
      assigneeId: 'user_2',
    })
    await assignTicket('ticket_1', { assigneeId: null })
    expect(apiMock.patch).toHaveBeenLastCalledWith('/admin/tickets/ticket_1/assignment', {
      assigneeId: null,
    })

    await getTicketStats({ module: 'synthesis', fromMonth: '2026-01', toMonth: '2026-12' })
    expect(apiMock.get).toHaveBeenLastCalledWith(
      '/admin/tickets/stats?module=synthesis&fromMonth=2026-01&toMonth=2026-12',
    )
  })

  it('maps the 3 attachment endpoints and keeps upload options intact', async () => {
    const file = new File(['image-bytes'], 'a.png', { type: 'image/png' })
    const controller = new AbortController()
    await uploadTicketAttachment(file, 'client_token_123', controller.signal)
    expect(uploadMock).toHaveBeenCalledWith(
      '/me/ticket-attachments',
      file,
      {
        fields: { clientToken: 'client_token_123' },
        filename: 'a.png',
        signal: controller.signal,
      },
      'file',
    )

    await deleteMyTicketAttachment('tatt/1')
    expect(apiMock.delete).toHaveBeenLastCalledWith('/me/ticket-attachments/tatt%2F1')
  })

  it('reads attachment bytes with credentials and maps JSON errors back to stable codes', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(new Blob(['webp'], { type: 'image/webp' }), {
          status: 200,
          headers: { 'content-type': 'image/webp' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'TICKET_NOT_FOUND' } }), {
          status: 404,
          headers: { 'content-type': 'application/json' },
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    const blob = await getTicketAttachmentContent('tatt_1')
    expect(blob.type).toBe('image/webp')
    expect(blob.size).toBeGreaterThan(0)
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'http://api.test/api/v1/ticket-attachments/tatt_1/content',
      expect.objectContaining({ credentials: 'include', method: 'GET' }),
    )

    await expect(getTicketAttachmentContent('missing')).rejects.toMatchObject({
      code: 'TICKET_NOT_FOUND',
    })
  })

  it('renews an expired session once for attachment content and replays the request', async () => {
    refreshMock.mockResolvedValue(true)
    const expired = new Response(
      JSON.stringify({ error: { code: 'AUTH_SESSION_EXPIRED' } }),
      { status: 401, headers: { 'content-type': 'application/json' } },
    )
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(expired.clone())
      .mockResolvedValueOnce(
        new Response(new Blob(['ok'], { type: 'image/webp' }), {
          status: 200,
          headers: { 'content-type': 'image/webp' },
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    const blob = await getTicketAttachmentContent('tatt_1')
    expect(blob.type).toBe('image/webp')
    expect(blob.size).toBeGreaterThan(0)
    expect(refreshMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe('ticket helpers', () => {
  it('maps errors strictly by code and falls back to a generic key', () => {
    expect(ticketErrorKey({ code: 'TICKET_STATE_CONFLICT' })).toBe(
      'ticketCenter.errors.stateConflict',
    )
    expect(ticketErrorKey({ code: 'TICKET_SCANNER_UNAVAILABLE' })).toBe(
      'ticketCenter.errors.scannerUnavailable',
    )
    expect(ticketErrorKey({ code: 'SOMETHING_NEW' })).toBe('ticketCenter.errors.generic')
    expect(ticketErrorKey(new Error('x'))).toBe('ticketCenter.errors.generic')
  })

  it('collects assignable users from paginated admin users and filters by final group role', async () => {
    apiMock.get
      .mockResolvedValueOnce({
        items: [
          { id: 'u3', username: 'Carol', roles: ['ticket_vanilla'] },
          { id: 'u1', username: 'Alice', roles: ['lobby', 'ticket_vanilla'] },
          { id: 'u4', username: 'Dave', roles: ['ticket_lobby'] },
        ],
        total: 4,
      })
      .mockResolvedValueOnce({
        items: [
          { id: 'u2', username: 'Bob', roles: ['ticket_vanilla'] },
          { id: 'u1', username: 'Alice', roles: ['ticket_vanilla'] },
          { id: 'u5', username: 'Eve', roles: ['admin'] },
        ],
        total: 4,
      })

    const users = await listTicketAssignableUsers('vanilla')
    expect(users).toEqual([
      { id: 'u1', username: 'Alice' },
      { id: 'u2', username: 'Bob' },
      { id: 'u3', username: 'Carol' },
    ])
    expect(apiMock.get).toHaveBeenNthCalledWith(1, '/admin/users?page=1&limit=100')
    expect(apiMock.get).toHaveBeenNthCalledWith(2, '/admin/users?page=2&limit=100')
  })
})
