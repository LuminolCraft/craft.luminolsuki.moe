import { api, isAppError, refreshSessionTokens } from '@/lib/api'
import { API_BASE_URL } from '@/lib/api-base'
import type { AppError } from '@/types/auth'

/** 固定四模块（ticket-api v1.1）。 */
export const TICKET_MODULES = ['vanilla', 'lobby', 'synthesis', 'website'] as const
export type TicketModule = (typeof TICKET_MODULES)[number]

export const TICKET_MODULE_ROLE_MAP: Record<TicketModule, string> = {
  vanilla: 'ticket_vanilla',
  lobby: 'ticket_lobby',
  synthesis: 'ticket_synthesis',
  website: 'ticket_website',
}

export const TICKET_MODULE_ROLES = [
  'ticket_vanilla',
  'ticket_lobby',
  'ticket_synthesis',
  'ticket_website',
] as const

export const TICKET_STATUSES = [
  'unassigned',
  'in_progress',
  'waiting_user',
  'suspended',
  'resolved',
  'closed',
] as const
export type TicketStatus = (typeof TICKET_STATUSES)[number]

export const TICKET_HANDLING_STATUSES = ['in_progress', 'waiting_user', 'suspended'] as const
export type TicketHandlingStatus = (typeof TICKET_HANDLING_STATUSES)[number]

export const TICKET_STATUS_UPDATE_TARGETS = [...TICKET_HANDLING_STATUSES, 'resolved'] as const
export type TicketStatusUpdateTarget = (typeof TICKET_STATUS_UPDATE_TARGETS)[number]

export type TicketCloseReason = 'user_confirmed' | 'auto_timeout'
export type TicketMessageKind = 'public' | 'internal' | 'system'
export type TicketAuthorKind = 'reporter' | 'staff' | 'system'
export type TicketPerspective = 'reporter' | 'staff'
export type TicketEventType =
  | 'ticket_created'
  | 'claimed'
  | 'claim_cancelled'
  | 'assigned'
  | 'transferred'
  | 'status_changed'
  | 'resolved'
  | 'reopened'
  | 'closed'

/** 队列/管理员入口角色；普通 `staff` 不在其中。 */
export const TICKET_HANDLER_ROLES = ['admin', 'owner', ...TICKET_MODULE_ROLES] as const
export const TICKET_ADMIN_ROLES = ['admin', 'owner'] as const

export const TICKET_ATTACHMENT_LIMIT = 4
export const TICKET_ATTACHMENT_MAX_BYTES = 20 * 1024 * 1024

export interface TicketParticipant {
  id: string
  username: string
}

export interface TicketAttachmentView {
  id: string
  fileName: string
  mimeType: 'image/webp'
  byteSize: number
  width: number
  height: number
  createdAt: number
}

export interface TicketMessageView {
  id: string
  kind: TicketMessageKind
  authorKind: TicketAuthorKind
  authorId: string | null
  authorUsername: string | null
  body: string
  eventType: TicketEventType | null
  metadata: Record<string, unknown> | null
  createdAt: number
  attachments: TicketAttachmentView[]
}

export interface TicketSummaryView {
  id: string
  ticketNo: string
  module: TicketModule
  moduleLabel: string
  responsibleGroup: TicketModule
  responsibleGroupLabel: string
  status: TicketStatus
  subject: string
  reporterUsername: string
  assignee: TicketParticipant | null
  createdAt: number
  updatedAt: number
  resolvedAt: number | null
  confirmDeadline: number | null
  closedAt: number | null
  closeReason: TicketCloseReason | null
  /** 工单单调递增版本号：SSE 事件与详情按它判序（ticket-api v1.2）。 */
  revision: number
}

export interface TicketDetailView extends TicketSummaryView {
  content: string
  messages: TicketMessageView[]
  attachments: TicketAttachmentView[]
}

export interface TicketPageView<T = TicketSummaryView> {
  items: T[]
  total: number
  page: number
  limit: number
}

export interface TicketTotalsView {
  createdCount: number
  firstResponseCount: number
  firstResponseTotalMs: number
  avgFirstResponseMs: number | null
  closedCount: number
  resolutionTotalMs: number
  avgResolutionMs: number | null
}

export interface TicketStatsItemView extends TicketTotalsView {
  month: string
  module: TicketModule
  moduleLabel: string
}

export interface TicketStatsView {
  totals: TicketTotalsView
  items: TicketStatsItemView[]
}

export interface CreateTicketInput {
  module: TicketModule
  subject: string
  content: string
  attachmentIds?: string[]
}

export interface SendMyTicketMessageInput {
  body: string
  attachmentIds?: string[]
}

export interface SendStaffTicketMessageInput {
  body: string
  visibility: 'public' | 'internal'
  attachmentIds?: string[]
}

export interface ReopenTicketInput {
  message?: string
}

export interface AssignTicketInput {
  responsibleGroup?: TicketModule
  assigneeId?: string | null
}

export interface TicketListQuery {
  page?: number
  limit?: number
  status?: TicketStatus
  module?: TicketModule
}

export interface StaffTicketListQuery extends TicketListQuery {
  group?: TicketModule
}

export interface TicketStatsQuery {
  module?: TicketModule
  fromMonth?: string
  toMonth?: string
}

export interface DeleteTicketAttachmentResult {
  ok: boolean
  deleted: boolean
}

interface AdminUserRow {
  id: string
  username: string
  roles?: string[]
}

interface AdminUserPage {
  items: AdminUserRow[]
  total?: number
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

function ticketPath(id: string): string {
  return encodeURIComponent(id)
}

export function listMyTickets(query: TicketListQuery = {}): Promise<TicketPageView> {
  return api.get<TicketPageView>(`/me/tickets${queryString({ ...query })}`)
}

export function getMyTicket(id: string): Promise<TicketDetailView> {
  return api.get<TicketDetailView>(`/me/tickets/${ticketPath(id)}`)
}

export function createTicket(input: CreateTicketInput): Promise<TicketDetailView> {
  return api.post<TicketDetailView>('/me/tickets', input)
}

export function sendMyTicketMessage(
  id: string,
  input: SendMyTicketMessageInput,
): Promise<TicketDetailView> {
  return api.post<TicketDetailView>(`/me/tickets/${ticketPath(id)}/messages`, input)
}

export function confirmMyTicket(id: string): Promise<TicketDetailView> {
  return api.post<TicketDetailView>(`/me/tickets/${ticketPath(id)}/confirm`)
}

export function reopenMyTicket(id: string, input: ReopenTicketInput = {}): Promise<TicketDetailView> {
  return api.post<TicketDetailView>(`/me/tickets/${ticketPath(id)}/reopen`, input)
}

export function listQueueTickets(query: StaffTicketListQuery = {}): Promise<TicketPageView> {
  return api.get<TicketPageView>(`/tickets${queryString({ ...query })}`)
}

export function getQueueTicket(id: string): Promise<TicketDetailView> {
  return api.get<TicketDetailView>(`/tickets/${ticketPath(id)}`)
}

/** 工单详情 SSE：reporter 与 staff 使用各自鉴权/视角端点，Cookie 由 EventSource 自动携带。 */
export function ticketStreamUrl(id: string, perspective: TicketPerspective): string {
  const path =
    perspective === 'reporter'
      ? `/api/v1/me/tickets/${ticketPath(id)}/stream`
      : `/api/v1/tickets/${ticketPath(id)}/stream`
  return `${API_BASE_URL}${path}`
}

export function claimTicket(id: string): Promise<TicketDetailView> {
  return api.post<TicketDetailView>(`/tickets/${ticketPath(id)}/claim`)
}

export function releaseTicketClaim(id: string): Promise<TicketDetailView> {
  return api.delete<TicketDetailView>(`/tickets/${ticketPath(id)}/claim`)
}

export function sendStaffTicketMessage(
  id: string,
  input: SendStaffTicketMessageInput,
): Promise<TicketDetailView> {
  return api.post<TicketDetailView>(`/tickets/${ticketPath(id)}/messages`, input)
}

export function updateTicketStatus(
  id: string,
  status: TicketStatusUpdateTarget,
): Promise<TicketDetailView> {
  return api.patch<TicketDetailView>(`/tickets/${ticketPath(id)}/status`, { status })
}

export function assignTicket(id: string, input: AssignTicketInput): Promise<TicketDetailView> {
  return api.patch<TicketDetailView>(`/admin/tickets/${ticketPath(id)}/assignment`, input)
}

export function getTicketStats(query: TicketStatsQuery = {}): Promise<TicketStatsView> {
  return api.get<TicketStatsView>(
    `/admin/tickets/stats${queryString({
      module: query.module,
      fromMonth: query.fromMonth,
      toMonth: query.toMonth,
    })}`,
  )
}

export function uploadTicketAttachment(
  file: File,
  clientToken: string,
  signal?: AbortSignal,
): Promise<TicketAttachmentView> {
  return api.upload<TicketAttachmentView>(
    '/me/ticket-attachments',
    file,
    {
      fields: { clientToken },
      filename: file.name || 'image',
      signal,
    },
    'file',
  )
}

export function deleteMyTicketAttachment(id: string): Promise<DeleteTicketAttachmentResult> {
  return api.delete<DeleteTicketAttachmentResult>(`/me/ticket-attachments/${ticketPath(id)}`)
}

async function readErrorEnvelope(response: Response): Promise<AppError> {
  let code = response.status === 401 ? 'UNAUTHORIZED' : 'INTERNAL_SERVER_ERROR'
  let message = response.statusText || 'Request failed'
  let details: Record<string, unknown> | undefined
  let requestId: string | undefined
  try {
    const body = (await response.json()) as {
      error?: { code?: string; message?: string; details?: Record<string, unknown> }
      requestId?: string
    }
    if (body.error?.code) code = body.error.code
    if (body.error?.message) message = body.error.message
    details = body.error?.details
    if (typeof body.requestId === 'string') requestId = body.requestId
  } catch {
    // 非 JSON 错误体只保留 HTTP 语义，不把 HTML 内容透给界面。
  }
  return { code, message, ...(details !== undefined ? { details } : {}), ...(requestId ? { requestId } : {}) }
}

/**
 * 附件内容走带 Cookie 的二进制读取，并保留统一错误码与 401 单次续期。
 * 2026-12 后附件接口是 `/api/v1/ticket-attachments/:id/content`，不是公开 R2 URL。
 */
export async function getTicketAttachmentContent(
  id: string,
  options: { signal?: AbortSignal } = {},
): Promise<Blob> {
  const url = `${API_BASE_URL}/api/v1/ticket-attachments/${ticketPath(id)}/content`
  const load = (): Promise<Response> =>
    fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'image/webp' },
      signal: options.signal,
    })

  try {
    let response = await load()
    if (response.status === 401) {
      const error = await readErrorEnvelope(response.clone())
      if (error.code === 'AUTH_SESSION_EXPIRED' && (await refreshSessionTokens())) {
        response = await load()
      } else {
        throw error
      }
    }
    if (!response.ok) throw await readErrorEnvelope(response)
    const contentType = response.headers.get('content-type') ?? ''
    if (!contentType.toLowerCase().includes('image/webp')) {
      throw { code: 'INTERNAL_SERVER_ERROR', message: 'Unexpected attachment content type' } satisfies AppError
    }
    return await response.blob()
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    if (isAppError(error)) throw error
    throw { code: 'NETWORK_ERROR', message: error instanceof Error ? error.message : 'Network error' } satisfies AppError
  }
}

/** 复用现有 admin 用户列表，收集确实持有目标工单组角色的候选人。 */
export async function listTicketAssignableUsers(group: TicketModule): Promise<TicketParticipant[]> {
  const requiredRole = TICKET_MODULE_ROLE_MAP[group]
  const rows: AdminUserRow[] = []
  const limit = 100
  for (let page = 1; page <= 50; page += 1) {
    const result = await api.get<AdminUserPage>(`/admin/users${queryString({ page, limit })}`)
    const items = Array.isArray(result.items) ? result.items : []
    rows.push(...items)
    const total = typeof result.total === 'number' ? result.total : null
    if (items.length === 0 || (total !== null ? rows.length >= total : items.length < limit)) break
  }
  const seen = new Set<string>()
  return rows
    .filter((user) => Array.isArray(user.roles) && user.roles.includes(requiredRole))
    .filter((user) => {
      if (seen.has(user.id)) return false
      seen.add(user.id)
      return true
    })
    .map((user) => ({ id: user.id, username: user.username }))
    .sort((a, b) => a.username.localeCompare(b.username))
}

const TICKET_ERROR_KEYS: Record<string, string> = {
  UNAUTHORIZED: 'ticketCenter.errors.sessionExpired',
  AUTH_SESSION_EXPIRED: 'ticketCenter.errors.sessionExpired',
  AUTH_SESSION_REVOKED: 'ticketCenter.errors.sessionExpired',
  AUTH_REQUIRED: 'ticketCenter.errors.sessionExpired',
  AUTH_CSRF_INVALID: 'ticketCenter.errors.csrf',
  FORBIDDEN: 'ticketCenter.errors.forbidden',
  TICKET_ACCESS_DENIED: 'ticketCenter.errors.accessDenied',
  TICKET_NOT_FOUND: 'ticketCenter.errors.notFound',
  TICKET_STATE_CONFLICT: 'ticketCenter.errors.stateConflict',
  TICKET_ASSIGNEE_INVALID: 'ticketCenter.errors.assigneeInvalid',
  TICKET_ATTACHMENT_INVALID: 'ticketCenter.errors.attachmentInvalid',
  TICKET_ATTACHMENT_PROCESSING: 'ticketCenter.errors.attachmentProcessing',
  TICKET_MALWARE_DETECTED: 'ticketCenter.errors.malware',
  TICKET_IMAGE_INVALID: 'ticketCenter.errors.imageInvalid',
  TICKET_SCANNER_UNAVAILABLE: 'ticketCenter.errors.scannerUnavailable',
  TICKET_ATTACHMENT_STORAGE_FAILED: 'ticketCenter.errors.storageFailed',
  FILE_TOO_LARGE: 'ticketCenter.errors.fileTooLarge',
  VALIDATION_ERROR: 'ticketCenter.errors.validation',
  RATE_LIMITED: 'ticketCenter.errors.rateLimited',
  NETWORK_ERROR: 'ticketCenter.errors.network',
  INTERNAL_SERVER_ERROR: 'ticketCenter.errors.server',
}

/** 只按稳定 error.code 映射 i18n key，不读取/比较后端 message。 */
export function ticketErrorKey(error: unknown): string {
  if (!isAppError(error)) return 'ticketCenter.errors.generic'
  return TICKET_ERROR_KEYS[error.code] ?? 'ticketCenter.errors.generic'
}

export function formatRelativeTime(timestamp: number, locale = 'zh-CN', now = Date.now()): string {
  const delta = timestamp - now
  const abs = Math.abs(delta)
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  if (abs < 60_000) return formatter.format(0, 'second')
  if (abs < 3_600_000) return formatter.format(Math.round(delta / 60_000), 'minute')
  if (abs < 86_400_000) return formatter.format(Math.round(delta / 3_600_000), 'hour')
  return formatter.format(Math.round(delta / 86_400_000), 'day')
}

export function formatDateTime(timestamp: number, locale = 'zh-CN'): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(timestamp)
}

export function formatBytes(bytes: number, locale = 'zh-CN'): string {
  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${formatter.format(bytes / 1024)} KB`
  return `${formatter.format(bytes / (1024 * 1024))} MB`
}
