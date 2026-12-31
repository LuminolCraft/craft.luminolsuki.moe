import type { SecurityIncidentStatus } from '@/lib/security'

export type SecurityFilterValue = SecurityIncidentStatus | 'all'

export const SECURITY_STATUSES: SecurityIncidentStatus[] = [
  'open',
  'false_positive',
  'resolved',
  'closed',
]
export const SECURITY_INCIDENT_ID_RE = /^[A-Za-z0-9_-]{1,100}$/
export const SECURITY_DURATIONS = [
  { minutes: 30, key: 'admin.security.durationOptions.m30' },
  { minutes: 60, key: 'admin.security.durationOptions.m60' },
  { minutes: 1440, key: 'admin.security.durationOptions.m1440' },
] as const

export const SECURITY_ERROR_CODE_KEYS: Record<string, string> = {
  SECURITY_REAUTH_FAILED: 'reauthFailed',
  RATE_LIMITED: 'rateLimited',
  SECURITY_CONFLICT: 'conflict',
  SECURITY_TARGET_PROTECTED: 'protected',
  SECURITY_NOT_FOUND: 'notFound',
  FORBIDDEN: 'forbidden',
  VALIDATION_ERROR: 'validation',
  NETWORK_ERROR: 'network',
}

export function formatSecurityTime(
  ms: number | null | undefined,
  locale: string,
  empty: string,
): string {
  if (!ms) return empty
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms))
}

export function isSecurityAutoActive(
  item: { autoAction: string | null; autoExpiresAt: number | null } | null | undefined,
  at: number,
): boolean {
  return Boolean(
    item?.autoAction === 'source_isolated' && item.autoExpiresAt && item.autoExpiresAt > at,
  )
}

export function isSecurityControlActive(
  control: { active: boolean; expiresAt: number; revokedAt: number | null } | null | undefined,
  at: number,
): boolean {
  return Boolean(control?.active && control.revokedAt === null && control.expiresAt > at)
}

/** 本地倒计时到期检测：只有跨越到期点的活跃控制/自动隔离才算“刚到期”，需要刷新权威状态。 */
export function hasNewlyExpired(
  now: number,
  previous: number,
  items: Array<{ autoAction: string | null; autoExpiresAt: number | null }>,
  controls: Array<{ active: boolean; expiresAt: number; revokedAt: number | null }>,
): boolean {
  const crossed = (expiresAt: number | null | undefined, activeBefore: boolean) =>
    Boolean(activeBefore && expiresAt && expiresAt > previous && expiresAt <= now)
  for (const item of items) {
    if (crossed(item.autoExpiresAt, isSecurityAutoActive(item, previous))) return true
  }
  for (const control of controls) {
    if (crossed(control.expiresAt, isSecurityControlActive(control, previous))) return true
  }
  return false
}
