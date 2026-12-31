import { reactive, ref, type Ref } from 'vue'
import {
  freezeSecurityAccount,
  revokeSecurityAccountSessions,
  triageSecurityIncident,
  unfreezeSecurityAccount,
  manageSourceControl,
  type SecurityIncidentDetail,
  type SecurityIncidentStatus,
  type SecurityIncidentSubject,
} from '@/lib/security'

export type SecurityActionTone = 'primary' | 'danger' | 'warn'
export type SecurityActionInput = { reason: string; password: string; duration: number }

export interface PendingSecurityAction {
  titleKey: string
  descKey: string
  targetLabel: string
  withDuration: boolean
  optionalReason: boolean
  tone?: SecurityActionTone
  run: (input: SecurityActionInput) => Promise<void>
}

export interface UseSecurityActionsDeps {
  t: (key: string, params?: Record<string, unknown>) => string
  selected: Ref<SecurityIncidentDetail | null>
  typeLabel: (value: string) => string
  ruleLabel: (value: string) => string
  errorMessage: (error: unknown) => string
  refreshAll: () => Promise<void>
  notifySuccess: () => void
  onDialogClosed: () => void
}

/**
 * 安全事件处置动作：构造待执行动作、重新验密弹层表单与提交。
 * 当前密码只存在于本次表单内存，提交成功或失败后立即清空，不写入任何 store / 存储 / 日志。
 */
export function useSecurityActions(deps: UseSecurityActionsDeps) {
  const dialogEl = ref<HTMLDialogElement | null>(null)
  const pending = ref<PendingSecurityAction | null>(null)
  const busy = ref(false)
  const form = reactive({ reason: '', password: '', duration: 60, error: '' })

  function openAction(action: PendingSecurityAction): void {
    pending.value = action
    form.reason = ''
    form.password = ''
    form.duration = 60
    form.error = ''
    const dialog = dialogEl.value
    if (dialog && !dialog.open) dialog.showModal()
  }

  function closeDialog(): void {
    if (busy.value) return
    dialogEl.value?.close()
  }

  function onDialogClosed(): void {
    pending.value = null
    form.reason = ''
    form.password = ''
    form.error = ''
    form.duration = 60
    deps.onDialogClosed()
  }

  async function submitAction(): Promise<void> {
    const action = pending.value
    if (!action || busy.value) return
    const reason = form.reason.trim()
    if (!action.optionalReason && !reason) {
      form.error = deps.t('admin.security.reasonRequired')
      return
    }
    if (!form.password) {
      form.error = deps.t('admin.security.passwordRequired')
      return
    }
    busy.value = true
    form.error = ''
    try {
      await action.run({ reason, password: form.password, duration: form.duration })
      form.password = ''
      form.reason = ''
      const dialog = dialogEl.value
      if (dialog?.open) dialog.close()
      else onDialogClosed()
      deps.notifySuccess()
      await deps.refreshAll()
    } catch (error) {
      form.password = ''
      form.error = deps.errorMessage(error)
    } finally {
      busy.value = false
      deps.onDialogClosed()
    }
  }

  function sourceTarget(subject: SecurityIncidentSubject): string {
    return `${deps.typeLabel(subject.type)} · ${subject.label}`
  }

  function openSource(
    action: 'isolate' | 'unblock' | 'extend',
    subject: SecurityIncidentSubject,
  ): void {
    openAction({
      titleKey: `admin.security.actions.${action}.title`,
      descKey: `admin.security.actions.${action}.desc`,
      targetLabel: sourceTarget(subject),
      withDuration: action !== 'unblock',
      optionalReason: false,
      tone: action === 'unblock' ? 'warn' : 'primary',
      run: async ({ reason, password, duration }) => {
        await manageSourceControl({
          action,
          subjectHash: subject.hash,
          reason,
          currentPassword: password,
          incidentId: deps.selected.value?.id ?? null,
          ...(action === 'unblock' ? {} : { durationMinutes: duration }),
        })
      },
    })
  }

  function openFreeze(subject: SecurityIncidentSubject): void {
    if (!subject.targetUserId) return
    const userId = subject.targetUserId
    openAction({
      titleKey: 'admin.security.actions.freeze.title',
      descKey: 'admin.security.actions.freeze.desc',
      targetLabel: sourceTarget(subject),
      withDuration: true,
      optionalReason: false,
      tone: 'danger',
      run: async ({ reason, password, duration }) => {
        await freezeSecurityAccount(userId, {
          reason,
          currentPassword: password,
          durationMinutes: duration,
          incidentId: deps.selected.value?.id ?? null,
        })
      },
    })
  }

  function openUnfreeze(subject: SecurityIncidentSubject): void {
    if (!subject.targetUserId) return
    const userId = subject.targetUserId
    openAction({
      titleKey: 'admin.security.actions.unfreeze.title',
      descKey: 'admin.security.actions.unfreeze.desc',
      targetLabel: sourceTarget(subject),
      withDuration: false,
      optionalReason: false,
      tone: 'primary',
      run: async ({ reason, password }) => {
        await unfreezeSecurityAccount(userId, {
          reason,
          currentPassword: password,
          incidentId: deps.selected.value?.id ?? null,
        })
      },
    })
  }

  function openRevokeSessions(subject: SecurityIncidentSubject): void {
    if (!subject.targetUserId) return
    const userId = subject.targetUserId
    openAction({
      titleKey: 'admin.security.actions.revokeSessions.title',
      descKey: 'admin.security.actions.revokeSessions.desc',
      targetLabel: sourceTarget(subject),
      withDuration: false,
      optionalReason: false,
      tone: 'danger',
      run: async ({ reason, password }) => {
        await revokeSecurityAccountSessions(userId, {
          reason,
          currentPassword: password,
          incidentId: deps.selected.value?.id ?? null,
        })
      },
    })
  }

  function openTriage(status: SecurityIncidentStatus): void {
    const incident = deps.selected.value
    if (!incident) return
    const incidentId = incident.id
    openAction({
      titleKey: `admin.security.actions.triage.${status}.title`,
      descKey: 'admin.security.actions.triage.desc',
      targetLabel: `${deps.ruleLabel(incident.rule)} · ${incidentId}`,
      withDuration: false,
      optionalReason: true,
      tone: status === 'open' ? 'primary' : status === 'false_positive' ? 'warn' : 'primary',
      run: async ({ reason, password }) => {
        await triageSecurityIncident(incidentId, {
          status,
          currentPassword: password,
          ...(reason ? { note: reason } : {}),
        })
      },
    })
  }

  return {
    dialogEl,
    pending,
    busy,
    form,
    openAction,
    closeDialog,
    onDialogClosed,
    submitAction,
    openSource,
    openFreeze,
    openUnfreeze,
    openRevokeSessions,
    openTriage,
  }
}
