import type {
  TicketAttachmentView,
  TicketDetailView,
  TicketMessageView,
  TicketStatsView,
  TicketSummaryView,
} from '@/lib/tickets'

export const FIXTURE_NOW = 1_800_000_000_000

export function makeAttachment(
  overrides: Partial<TicketAttachmentView> = {},
): TicketAttachmentView {
  return {
    id: 'tatt_1',
    fileName: 'screenshot.webp',
    mimeType: 'image/webp',
    byteSize: 12345,
    width: 1280,
    height: 720,
    createdAt: FIXTURE_NOW - 120_000,
    ...overrides,
  }
}

export function makeMessage(overrides: Partial<TicketMessageView> = {}): TicketMessageView {
  return {
    id: 'tmsg_1',
    kind: 'public',
    authorKind: 'staff',
    authorId: 'user_staff',
    authorUsername: 'SeedTicket',
    body: '已收到，正在检查入口节点配置。',
    eventType: null,
    metadata: null,
    createdAt: FIXTURE_NOW - 60_000,
    attachments: [],
    ...overrides,
  }
}

export function makeDetail(overrides: Partial<TicketDetailView> = {}): TicketDetailView {
  return {
    id: 'ticket_1',
    ticketNo: 'TK-20261230-01ABC',
    module: 'vanilla',
    moduleLabel: '纯净服',
    responsibleGroup: 'vanilla',
    responsibleGroupLabel: '纯净服',
    status: 'in_progress',
    subject: '进入纯净服时连接超时',
    reporterUsername: 'SeedUser1',
    assignee: { id: 'user_staff', username: 'SeedTicket' },
    createdAt: FIXTURE_NOW - 3_600_000,
    updatedAt: FIXTURE_NOW - 60_000,
    resolvedAt: null,
    confirmDeadline: null,
    closedAt: null,
    closeReason: null,
    revision: 1,
    content: '从大厅传送进入纯净服后持续显示连接超时。',
    messages: [],
    attachments: [],
    ...overrides,
  }
}

export function makeSummary(overrides: Partial<TicketSummaryView> = {}): TicketSummaryView {
  const value = makeDetail()
  return {
    id: value.id,
    ticketNo: value.ticketNo,
    module: value.module,
    moduleLabel: value.moduleLabel,
    responsibleGroup: value.responsibleGroup,
    responsibleGroupLabel: value.responsibleGroupLabel,
    status: value.status,
    subject: value.subject,
    reporterUsername: value.reporterUsername,
    assignee: value.assignee,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    resolvedAt: value.resolvedAt,
    confirmDeadline: value.confirmDeadline,
    closedAt: value.closedAt,
    closeReason: value.closeReason,
    revision: value.revision,
    ...overrides,
  }
}

export function makeStats(overrides: Partial<TicketStatsView> = {}): TicketStatsView {
  return {
    totals: {
      createdCount: 4,
      firstResponseCount: 3,
      firstResponseTotalMs: 900_000,
      avgFirstResponseMs: 300_000,
      closedCount: 2,
      resolutionTotalMs: 2_400_000,
      avgResolutionMs: 1_200_000,
    },
    items: [
      {
        month: '2026-12',
        module: 'vanilla',
        moduleLabel: '纯净服',
        createdCount: 4,
        firstResponseCount: 3,
        firstResponseTotalMs: 900_000,
        avgFirstResponseMs: 300_000,
        closedCount: 2,
        resolutionTotalMs: 2_400_000,
        avgResolutionMs: 1_200_000,
      },
    ],
    ...overrides,
  }
}
