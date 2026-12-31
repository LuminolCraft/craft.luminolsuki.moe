import { api } from '@/lib/api'
import { API_BASE_URL } from '@/lib/api-base'

export interface SecurityControlView {
  controlType: 'source' | 'account'
  subjectHash: string
  label: string
  reason: string
  incidentId: string | null
  active: boolean
  createdAt: number
  expiresAt: number
  revokedAt: number | null
  revokedReason: string | null
  autoReapplyAfter: number | null
}

export interface SecurityIncidentSubject {
  type: string
  hash: string
  label: string
  targetUserId: string | null
  occurrences: number
  firstSeenAt: number
  lastSeenAt: number
  control: SecurityControlView | null
}

export interface SecurityDeliveryView {
  id: string
  kind: string
  recipientMasked: string
  state: string
  attempts: number
  nextAttemptAt: number
  messageId: string | null
  lastError: string | null
  createdAt: number
  acceptedAt: number | null
}

export interface SecurityIncidentListItem {
  id: string
  rule: string
  severity: string
  triggerCount: number
  firstSeenAt: number
  lastSeenAt: number
  autoAction: string | null
  autoExpiresAt: number | null
  autoActive: boolean
  revokedSessions: number
  status: string
  triageNote: string | null
  triagedAt: number | null
  triagedBy: string | null
  notifiedAt: number | null
  createdAt: number
}

export interface SecurityIncidentDetail extends SecurityIncidentListItem {
  subjects: SecurityIncidentSubject[]
  deliveries: SecurityDeliveryView[]
}

export interface SecurityIncidentList {
  items: SecurityIncidentListItem[]
  total: number
}

export type SecurityIncidentStatus = 'open' | 'false_positive' | 'resolved' | 'closed'

export interface SecurityIncidentQuery {
  limit?: number
  status?: SecurityIncidentStatus
}

export interface SecurityControlList {
  items: SecurityControlView[]
}

export interface SecurityWsTicket {
  ticket: string
  expiresIn: number
}

export type SecuritySignalEvent =
  | 'incident.created'
  | 'incident.updated'
  | 'incident.triaged'
  | 'control.source.isolated'
  | 'control.source.unblocked'
  | 'control.source.extended'
  | 'control.account.frozen'
  | 'control.account.unfrozen'
  | 'control.sessions.revoked'
  | 'delivery.updated'

export interface SecurityRealtimeSignal {
  v: 1
  type: 'security.changed'
  resource: 'incident' | 'control' | 'delivery'
  incidentId: string | null
  event: SecuritySignalEvent
  occurredAt: number
}

const SIGNAL_EVENTS = new Set<SecuritySignalEvent>([
  'incident.created',
  'incident.updated',
  'incident.triaged',
  'control.source.isolated',
  'control.source.unblocked',
  'control.source.extended',
  'control.account.frozen',
  'control.account.unfrozen',
  'control.sessions.revoked',
  'delivery.updated',
])

/** 只接受白名单最小变化信号，不信任任何附加业务字段。 */
export function parseSecurityRealtimeSignal(raw: unknown): SecurityRealtimeSignal | null {
  if (typeof raw !== 'object' || raw === null) return null
  const input = raw as Record<string, unknown>
  if (input.v !== 1 || input.type !== 'security.changed') return null
  if (
    input.resource !== 'incident' &&
    input.resource !== 'control' &&
    input.resource !== 'delivery'
  ) {
    return null
  }
  if (typeof input.event !== 'string' || !SIGNAL_EVENTS.has(input.event as SecuritySignalEvent)) {
    return null
  }
  if (
    input.incidentId !== null &&
    input.incidentId !== undefined &&
    (typeof input.incidentId !== 'string' ||
      input.incidentId.length === 0 ||
      input.incidentId.length > 128)
  ) {
    return null
  }
  if (typeof input.occurredAt !== 'number' || !Number.isFinite(input.occurredAt)) return null
  return {
    v: 1,
    type: 'security.changed',
    resource: input.resource,
    incidentId: (input.incidentId as string | null | undefined) ?? null,
    event: input.event as SecuritySignalEvent,
    occurredAt: input.occurredAt,
  }
}

export function createSecurityWsTicket(): Promise<SecurityWsTicket> {
  return api.post('/security/ws-ticket')
}

/**
 * 安全 WS 直连 Worker 域。生产反代会剥离 Upgrade，必须用构建期 VITE_SECURITY_WS_URL；
 * dev 未配置时可从 API_BASE_URL 推导；生产未配置返回 null，由调用方自动走轮询兜底。
 */
export function securityWsUrl(ticket: string): string | null {
  let base = import.meta.env.VITE_SECURITY_WS_URL?.trim()
  if (!base) {
    if (!import.meta.env.DEV) return null
    base = API_BASE_URL.replace(/^http/i, 'ws')
  }
  try {
    const wsBase = new URL(base.replace(/\/+$/, ''))
    if (wsBase.protocol !== 'wss:' && wsBase.protocol !== 'ws:') return null
    const path = wsBase.pathname.replace(/\/+$/, '')
    const url = new URL(`${path}/api/v1/security/ws`, wsBase.origin)
    url.searchParams.set('ticket', ticket)
    return url.toString()
  } catch {
    return null
  }
}

export function getSecurityIncidents(
  params: SecurityIncidentQuery = {},
): Promise<SecurityIncidentList> {
  const search = new URLSearchParams()
  if (params.limit !== undefined) search.set('limit', String(params.limit))
  if (params.status) search.set('status', params.status)
  const query = search.toString()
  return api.get(`/security/incidents${query ? `?${query}` : ''}`)
}

export function getSecurityIncident(id: string): Promise<SecurityIncidentDetail> {
  return api.get(`/security/incidents/${encodeURIComponent(id)}`)
}

export function getSecurityControls(): Promise<SecurityControlList> {
  return api.get('/security/controls')
}

export interface SecurityReauthPayload {
  reason: string
  currentPassword: string
  incidentId?: string | null
}

export function manageSourceControl(
  payload: SecurityReauthPayload & {
    action: 'isolate' | 'unblock' | 'extend'
    subjectHash: string
    durationMinutes?: number
  },
): Promise<{ control: SecurityControlView }> {
  return api.post('/security/controls/source', payload)
}

export function freezeSecurityAccount(
  userId: string,
  payload: SecurityReauthPayload & { durationMinutes: number },
): Promise<{ control: SecurityControlView; revokedSessions: number }> {
  return api.post(`/security/accounts/${encodeURIComponent(userId)}/freeze`, payload)
}

export function unfreezeSecurityAccount(
  userId: string,
  payload: SecurityReauthPayload,
): Promise<{ control: SecurityControlView }> {
  return api.post(`/security/accounts/${encodeURIComponent(userId)}/unfreeze`, payload)
}

export function revokeSecurityAccountSessions(
  userId: string,
  payload: SecurityReauthPayload,
): Promise<{ revokedSessions: number }> {
  return api.post(`/security/accounts/${encodeURIComponent(userId)}/revoke-sessions`, payload)
}

export function triageSecurityIncident(
  incidentId: string,
  payload: { status: string; note?: string; currentPassword: string },
): Promise<SecurityIncidentDetail> {
  return api.post(`/security/incidents/${encodeURIComponent(incidentId)}/triage`, payload)
}
