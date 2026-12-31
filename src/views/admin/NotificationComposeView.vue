<template>
  <div class="compose-page">
    <header class="page-head">
      <h1 class="page-title">{{ t('admin.notificationCompose.title') }}</h1>
      <p class="page-subtitle">{{ t('admin.notificationCompose.subtitle') }}</p>
    </header>

    <form class="compose-form" @submit.prevent="onSubmit">
      <!-- 目标：全员 / 指定用户 / 多选用户 -->
      <div class="field">
        <span class="label">{{ t('admin.notificationCompose.targetLabel') }}</span>
        <SegmentedControl
          v-model="targetMode"
          class="target-seg"
          :options="targetOptions"
          :disabled="sending"
          :aria-label="t('admin.notificationCompose.targetLabel')"
        />
      </div>

      <!-- 用户选择（单选/多选共用：加载用户列表 + 客户端按用户名过滤） -->
      <div v-if="targetMode !== 'all'" class="field">
        <span class="label">{{ t('admin.notificationCompose.userPickLabel') }}</span>
        <input
          v-model.trim="userKeyword"
          class="input"
          type="search"
          :placeholder="t('admin.notificationCompose.userSearch')"
          :disabled="sending"
        />
        <p v-if="targetMode === 'multi' && selectedUserIds.length" class="hint">
          {{ t('admin.notificationCompose.selectedCount', { count: selectedUserIds.length }) }}
        </p>
        <div v-if="usersLoading" class="dim">{{ t('admin.common.loading') }}</div>
        <p v-else-if="usersLoadError" class="form-error" role="alert">{{ usersLoadError }}</p>
        <p v-else-if="filteredUsers.length === 0" class="dim">
          {{ t('admin.notificationCompose.searchEmpty') }}
        </p>
        <ul v-else class="user-pick-list">
          <li v-for="u in filteredUsers" :key="u.id">
            <label class="user-pick" :class="{ checked: isPicked(u.id) }">
              <input
                v-if="targetMode === 'multi'"
                v-model="selectedUserIds"
                class="pick-check"
                type="checkbox"
                :value="u.id"
                :disabled="sending"
              />
              <input
                v-else
                class="pick-check"
                type="radio"
                name="compose-target-user"
                :value="u.id"
                :checked="selectedUserId === u.id"
                :disabled="sending"
                @change="selectedUserId = u.id"
              />
              <span class="pick-name">{{ u.username }}</span>
              <span class="pick-id">{{ u.id }}</span>
            </label>
          </li>
        </ul>
      </div>

      <!-- 类型 -->
      <div class="field">
        <span class="label">{{ t('admin.notificationCompose.typeLabel') }}</span>
        <SegmentedControl
          v-model="notifType"
          class="type-seg"
          :options="typeOptions"
          :disabled="sending"
          :aria-label="t('admin.notificationCompose.typeLabel')"
        />
      </div>

      <!-- 标题（1-120） -->
      <label class="field">
        <span class="label">{{ t('admin.notificationCompose.titleLabel') }}</span>
        <input
          v-model.trim="title"
          class="input"
          type="text"
          maxlength="120"
          :placeholder="t('admin.notificationCompose.titlePlaceholder')"
          :disabled="sending"
        />
      </label>

      <!-- 正文（可选 ≤2000） -->
      <label class="field">
        <span class="label">{{ t('admin.notificationCompose.bodyLabel') }}</span>
        <textarea
          v-model.trim="body"
          class="input textarea"
          rows="4"
          maxlength="2000"
          :placeholder="t('admin.notificationCompose.bodyPlaceholder')"
          :disabled="sending"
        />
      </label>

      <!-- 跳转链接（可选，仅站内路径） -->
      <label class="field">
        <span class="label">{{ t('admin.notificationCompose.linkLabel') }}</span>
        <input
          v-model.trim="link"
          class="input"
          type="text"
          :placeholder="t('admin.notificationCompose.linkLabelPlaceholder')"
          :disabled="sending"
        />
        <span class="hint">{{ t('admin.notificationCompose.linkHint') }}</span>
      </label>

      <button type="submit" class="btn" :disabled="!canSubmit">
        {{ sending ? t('admin.notificationCompose.sending') : t('admin.notificationCompose.send') }}
      </button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { api, isAppError } from '@/lib/api'
import { normalizePaged } from '@/lib/paged'
import { useNotificationsStore } from '@/stores/notifications'
import { useToastStore } from '@/stores/toast'
import { isInternalPath } from '@/utils/internalPath'
import type { AdminUserListItem } from '@/types/nexus'
import { useGsap } from '@/composables/useGsap'
import {
  clearComposeDraft,
  readComposeDraft,
  saveComposeDraft,
} from '@/composables/useComposeDraft'
import { useActivityTrail } from '@/composables/useActivityTrail'
import SegmentedControl, { type SegmentedOption } from '@/components/SegmentedControl.vue'

/**
 * 管理端·发布站内通知（POST /admin/notifications）。
 * 目标：全员 / 指定用户 / 多选用户；用户选择复用既有 GET /admin/users 列表接口
 * （无搜索参数，采用客户端按用户名过滤的最简交互）。校验与后端契约对齐：
 * title 1-120、body ≤2000、link 以 / 开头的站内路径。
 */
const { t, te } = useI18n()
const activeRoute = useRoute()
const router = useRouter()
const { record } = useActivityTrail()
const toast = useToastStore()
const notifications = useNotificationsStore()
const { create, reduceMotion } = useGsap()

type TargetMode = 'all' | 'user' | 'multi'

// ---------- 表单 ----------
const targetMode = ref<TargetMode>('all')

/** 分段选择的选项（标签随语言切换，故用 computed 而非常量） */
const targetOptions = computed<SegmentedOption[]>(() =>
  (['all', 'user', 'multi'] as const).map((mode) => ({
    value: mode,
    label: t(`admin.notificationCompose.target.${mode}`),
  })),
)

const notifType = ref<'announcement' | 'warning'>('announcement')
const typeOptions = computed<SegmentedOption[]>(() => [
  { value: 'announcement', label: t('notification.center.type.announcement') },
  { value: 'warning', label: t('notification.center.type.warning') },
])
const title = ref('')
const body = ref('')
const link = ref('')
const sending = ref(false)

// ---------- 用户选择 ----------
const users = ref<AdminUserListItem[]>([])
const usersLoading = ref(false)
const usersLoadError = ref('')
const userKeyword = ref('')
const selectedUserId = ref('')
const selectedUserIds = ref<string[]>([])

/** 客户端按用户名过滤（列表接口无搜索参数） */
const filteredUsers = computed(() => {
  const kw = userKeyword.value.toLowerCase()
  if (!kw) return users.value
  return users.value.filter((u) => u.username.toLowerCase().includes(kw))
})

function isPicked(id: string): boolean {
  return targetMode.value === 'multi'
    ? selectedUserIds.value.includes(id)
    : selectedUserId.value === id
}

async function loadUsers() {
  usersLoading.value = true
  usersLoadError.value = ''
  try {
    // 拉一页较大的列表供选择（limit 由后端裁剪时仍可用，只是候选少一些）
    const data = await api.get<unknown>('/admin/users?page=1&limit=50')
    users.value = normalizePaged<AdminUserListItem>(data).items
  } catch (e) {
    usersLoadError.value = errorText(e)
  } finally {
    usersLoading.value = false
  }
}

// ---------- 前端校验与提交 ----------
/** 与后端契约对齐的前端校验：不合法时禁用提交 */
const canSubmit = computed(() => {
  if (sending.value) return false
  const tLen = title.value.length
  if (tLen < 1 || tLen > 120) return false
  if (body.value.length > 2000) return false
  if (link.value && !isInternalPath(link.value)) return false
  if (targetMode.value === 'user' && !selectedUserId.value) return false
  if (targetMode.value === 'multi' && selectedUserIds.value.length === 0) return false
  return true
})

function errorText(e: unknown): string {
  if (isAppError(e)) {
    const map: Record<string, string> = {
      FORBIDDEN: 'admin.common.errForbidden',
      PERMISSION_DENIED: 'admin.common.errForbidden',
      NETWORK_ERROR: 'admin.common.errNetwork',
      RATE_LIMITED: 'admin.common.errRateLimited',
      VALIDATION_ERROR: 'admin.common.errValidation',
    }
    const key = map[e.code]
    if (key && te(key)) return t(key)
  }
  return t('admin.notificationCompose.fail')
}

async function onSubmit() {
  if (!canSubmit.value) return
  sending.value = true
  try {
    const target =
      targetMode.value === 'all'
        ? 'all'
        : targetMode.value === 'user'
          ? selectedUserId.value
          : [...selectedUserIds.value]
    const count = await notifications.adminSend({
      target,
      type: notifType.value,
      title: title.value,
      ...(body.value ? { body: body.value } : {}),
      ...(link.value ? { link: link.value } : {}),
    })
    const sentTitle = title.value.trim()
    toast.push({
      variant: 'success',
      title: t('admin.notificationCompose.success', { count }),
      actionLabel: t('resume.view'),
      duration: 6000,
      onAction: () => void router.push('/admin/notifications/sent'),
    })
    record({ kind: 'announce', title: sentTitle, to: '/admin/notifications/sent' })
    clearComposeDraft()
    // 成功后清空内容（保留目标与类型便于连续发布）
    title.value = ''
    body.value = ''
    link.value = ''
  } catch (e) {
    toast.error(errorText(e))
  } finally {
    sending.value = false
  }
}

/* ---------- 本地草稿：长公告写到一半切走不该丢 ---------- */
let draftTimer: ReturnType<typeof setTimeout> | null = null

watch([title, body, link], () => {
  if (draftTimer) clearTimeout(draftTimer)
  draftTimer = setTimeout(
    () => saveComposeDraft({ title: title.value, body: body.value, link: link.value }),
    700,
  )
})

onBeforeUnmount(() => {
  if (draftTimer) clearTimeout(draftTimer)
})

onMounted(() => {
  create((g) => {
    if (reduceMotion()) return
    g.from('.compose-page > *', {
      autoAlpha: 0,
      y: 16,
      duration: 0.5,
      ease: 'power3.out',
      stagger: 0.06,
      clearProps: 'all',
    })
  })
  // 「继续上次」带 ?draft=1 进来：把草稿填回表单（不自动覆盖，只有显式入口才恢复）
  if (activeRoute.query.draft === '1') {
    const draft = readComposeDraft()
    if (draft) {
      title.value = draft.title
      body.value = draft.body
      link.value = draft.link
    }
    void router.replace({ path: activeRoute.path, query: {} })
  }
  void loadUsers()
})
</script>

<style scoped>
@import './admin-shared.css';

.compose-form {
  max-width: 34rem;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.compose-form .field {
  margin-bottom: 0;
}

/* 目标/类型分段选择：几何与动效由 SegmentedControl 负责，这里只约束宽度 */
.target-seg {
  max-width: 26rem;
}

.type-seg {
  max-width: 18rem;
}

/* 用户选择列表 */
.user-pick-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 16rem;
  overflow-y: auto;
  border: 1px solid var(--border-color);
  border-radius: 8px;
}

.user-pick {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.8rem;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.user-pick:hover {
  background: color-mix(in srgb, var(--text-color) 5%, transparent);
}

.user-pick.checked {
  background: color-mix(in srgb, var(--primary-color) 10%, transparent);
}

.pick-check {
  flex-shrink: 0;
  accent-color: var(--primary-color);
}

.pick-name {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--text-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pick-id {
  margin-left: auto;
  font-size: 0.7rem;
  color: var(--text-secondary);
  font-family: var(--font-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.textarea {
  resize: vertical;
  font-family: inherit;
}

/* ---------- 控制台视觉统一 ---------- */
.compose-form {
  max-width: 860px;
  gap: 16px;
  padding: 22px 24px;
  border: 1px solid var(--admin-line, var(--border-color));
  border-radius: var(--admin-radius, 12px);
  background: var(--admin-surface, var(--card-bg));
  box-shadow: var(--admin-shadow, none);
}

.compose-form .label {
  color: var(--admin-ink, var(--text-color));
}

.compose-form .input {
  background: var(--admin-surface-solid, transparent);
}

.compose-form .textarea {
  min-height: 120px;
}

.compose-form > .btn {
  align-self: flex-start;
  min-width: 180px;
  margin-top: 4px;
}

.compose-form .user-pick-list {
  max-height: 18rem;
  border-color: var(--admin-line, var(--border-color));
  border-radius: 10px;
  background: var(--admin-surface-soft, transparent);
  scrollbar-width: thin;
}

.compose-form .user-pick {
  padding: 8px 11px;
}

.compose-form .user-pick:hover {
  background: color-mix(in srgb, var(--admin-ink, var(--text-color)) 5%, transparent);
}

.compose-form .user-pick.checked {
  background: var(--admin-accent-soft, color-mix(in srgb, var(--primary-color) 10%, transparent));
}

.compose-form .pick-name {
  color: var(--admin-ink, var(--text-color));
  font-size: 13px;
  font-weight: 620;
}

.compose-form .pick-id {
  color: var(--admin-muted, var(--text-secondary));
  font-family: var(--admin-mono, var(--font-mono, monospace));
  font-size: 11px;
}

.compose-form .dim {
  font-size: 13px;
}

@media (max-width: 768px) {
  .compose-form {
    padding: 16px 14px;
    gap: 14px;
  }

  .compose-form > .btn {
    align-self: stretch;
    min-height: 44px;
  }
}
</style>
