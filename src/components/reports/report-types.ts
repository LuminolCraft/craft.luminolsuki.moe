import type { ModeratorReport, ReportCategory, StaffReport } from '@/types/nexus'

export type ReportFlowStep = 'target' | 'incident' | 'evidence'

/** 玩家侧真实提交成功后的回执快照（只包含服务端创建结果与本地已验证的字段）。 */
export interface ReportReceipt {
  id: string
  targetPlayerName: string
  category: ReportCategory
  evidenceCount: number
  createdAt: number
}

export type ReportCaseView = StaffReport | ModeratorReport

/** 管理组视图才带逐票明细；字段过滤由后端执行，前端只据响应结构渲染。 */
export function isAdminReport(report: ReportCaseView): report is ModeratorReport {
  return 'votes' in report && Array.isArray(report.votes)
}
