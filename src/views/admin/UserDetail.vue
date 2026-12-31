<template>
  <div class="detail-page">
    <RouterLink to="/admin/users" class="back-link">{{ t('admin.users.backToList') }}</RouterLink>

    <div v-if="loading" class="page-loading">{{ t('admin.common.loading') }}</div>

    <template v-else-if="user">
      <header class="detail-head">
        <UserAvatar :mc-name="mainMcName" :name="user.username" :size="56" />
        <div class="detail-head-info">
          <h1 class="detail-title">{{ user.username }}</h1>
          <p class="detail-email">
            {{ user.email || '—' }}
            <span v-if="user.emailVerified != null" class="email-badge" :class="{ verified: user.emailVerified }">
              {{ user.emailVerified ? t('settings.profile.emailVerified') : t('settings.profile.emailUnverified') }}
            </span>
          </p>
          <!-- 生日：仅本人与管理端可见；已用掉自助修改机会时标注（管理员仍可改） -->
          <p class="detail-birthday">
            {{ t('admin.userDetail.birthdayLabel') }}：{{ user.birthday || '—' }}
            <span v-if="user.birthday && user.birthdaySelfEdited" class="birthday-locked-tag">
              {{ t('admin.userDetail.birthdaySelfEdited') }}
            </span>
          </p>
        </div>
      </header>

      <!-- 角色管理（内嵌，无独立角色页：后端无角色 CRUD，只有分配/撤销） -->
      <section class="detail-section">
        <h2 class="section-title">{{ t('admin.users.roleSectionTitle') }}</h2>
        <div class="role-row">
          <span v-for="r in user.roles ?? []" :key="r" class="role-badge">
            {{ roleLabel(r) }}
            <button
              v-if="canRevokeRole(r)"
              type="button"
              class="role-revoke"
              :disabled="revokingRole === r"
              @click="onRevokeRole(r)"
            >
              {{ revokingRole === r ? t('admin.users.roleRevoking') : t('admin.users.roleRevoke') }}
            </button>
          </span>
          <span v-if="!user.roles?.length" class="dim">—</span>
        </div>
        <form class="role-assign" @submit.prevent="onAssignRole">
          <select v-model="selectedRole" class="input select" :disabled="assigning">
            <option v-for="r in assignableRoles" :key="r" :value="r">{{ roleLabel(r) }}</option>
          </select>
          <button type="submit" class="btn" :disabled="assigning || !selectedRole">
            {{ assigning ? t('admin.users.roleAssigning') : t('admin.users.roleAssign') }}
          </button>
        </form>
        <p v-if="roleError" class="form-error" role="alert">{{ roleError }}</p>
      </section>

      <!-- MC 账号 -->
      <section class="detail-section">
        <h2 class="section-title">{{ t('admin.users.mcAccountsTitle') }}</h2>
        <p v-if="!user.minecraftAccounts?.length" class="dim">{{ t('admin.users.mcAccountsEmpty') }}</p>
        <ul v-else class="mc-mini-list">
          <li v-for="row in mcRows" :key="row.acc.id" class="mc-mini">
            <img
              v-if="row.url && !row.texture"
              class="mc-mini-skin"
              :src="row.url"
              :alt="row.acc.name"
              loading="lazy"
              width="32"
              height="32"
            />
            <span
              v-else-if="row.url"
              class="mc-mini-skin mc-mini-skin-head"
              :style="skinHeadStyle(row.url, 32)"
            />
            <span v-else class="mc-mini-skin mc-mini-skin-letter">
              {{ row.acc.name.charAt(0).toUpperCase() }}
            </span>
            <span class="mc-mini-name">{{ row.acc.name }}</span>
            <!-- 主号标记：main_alt owner 端（无关联时最早绑定账号）；已封禁：账号 uuid 的有效封禁摘要，理由悬停可见 -->
            <span v-if="row.acc.isMain" class="mc-mini-tag main">{{ t('admin.userDetail.mainAccountTag') }}</span>
            <span
              v-if="row.acc.activeBan"
              class="mc-mini-tag banned"
              :title="t('admin.userDetail.bannedTagTip', { reason: row.acc.activeBan.reason })"
            >{{ t('admin.userDetail.bannedTag') }}</span>
            <span class="mc-mini-uuid">{{ row.acc.uuid }}</span>
            <button
              type="button"
              class="mc-mini-unbind"
              :disabled="forceUnbindingId === row.acc.id"
              @click="onForceUnbind(row.acc)"
            >
              {{ t('admin.userDetail.forceUnbind') }}
            </button>
          </li>
        </ul>
        <p v-if="mcUnbindError" class="form-error" role="alert">{{ mcUnbindError }}</p>
      </section>

      <!-- 封禁状态（只读）：创建统一走封禁页，这里只展示名下有效封禁并可直接撤销 -->
      <section class="detail-section">
        <div class="section-head">
          <h2 class="section-title">{{ t('admin.users.banSectionTitle') }}</h2>
          <RouterLink to="/admin/bans" class="section-link">{{ t('admin.users.banGoManage') }}</RouterLink>
        </div>
        <p v-if="!user.bans?.length" class="dim">{{ t('admin.users.banEmpty') }}</p>
        <ul v-else class="ban-list">
          <li v-for="b in user.bans" :key="b.id" class="ban-item">
            <span class="type-badge" :data-type="b.type">{{ typeLabel(b.type) }}</span>
            <span class="ban-target">{{ b.minecraftUsername || b.minecraftUuid || '—' }}</span>
            <span class="ban-reason" :title="b.reason">{{ b.reason }}</span>
            <span class="ban-expires">
              {{
                b.expiresAt
                  ? t('admin.users.banExpiresOn', { date: formatBanDate(b.expiresAt) })
                  : t('admin.users.banPermanent')
              }}
            </span>
            <button
              type="button"
              class="mc-mini-unbind ban-revoke"
              :disabled="revokingBanId === b.id"
              @click="onRevokeBan(b)"
            >
              {{ revokingBanId === b.id ? t('admin.users.banRevoking') : t('admin.users.banRevoke') }}
            </button>
          </li>
        </ul>
        <p v-if="banError" class="form-error" role="alert">{{ banError }}</p>
      </section>

      <!-- 用户名治理：修改用户名 / 发送邮件 / 站内提醒 / 删除账号 -->
      <section class="detail-section">
        <h2 class="section-title">{{ t('admin.userDetail.governanceTitle') }}</h2>
        <div class="gov-actions">
          <button type="button" class="btn" :disabled="changingUsername" @click="openUsernameModal">
            {{ t('admin.userDetail.changeUsernameTitle') }}
          </button>
          <button type="button" class="btn" :disabled="sendingEmail" @click="openEmailModal">
            {{ t('admin.userDetail.emailTitle') }}
          </button>
          <!-- 站内提醒：POST /admin/notifications {target: userId, type: 'warning'}，title/body 预填违规提醒模板可改 -->
          <button type="button" class="btn" :disabled="sendingInAppWarning" @click="openInAppWarningModal">
            {{ t('admin.userDetail.inAppWarning') }}
          </button>
          <!-- 修改生日：PATCH /admin/users/:id/birthday，可改可清空，不消耗用户自改机会 -->
          <button type="button" class="btn" :disabled="savingBirthday" @click="openBirthdayModal">
            {{ t('admin.userDetail.birthdayTitle') }}
          </button>
          <!-- 契约：删除仅 owner 可用（后端对非 owner 403），镜像上方 owner-only 角色判断 -->
          <button
            v-if="authz.hasRole('owner')"
            type="button"
            class="btn danger"
            :disabled="deleting"
            @click="openDeleteModal"
          >
            {{ t('admin.userDetail.deleteAccount') }}
          </button>
        </div>
        <p v-if="usernameSuccess" class="form-success" role="status">{{ t('admin.userDetail.usernameSent') }}</p>
        <p v-if="emailSuccess" class="form-success" role="status">{{ t('admin.userDetail.emailSent') }}</p>
        <p v-if="inAppWarningSuccess" class="form-success" role="status">{{ t('admin.userDetail.inAppWarningSent') }}</p>
        <p v-if="birthdaySuccess" class="form-success" role="status">{{ t('admin.userDetail.birthdaySaved') }}</p>
      </section>
    </template>

    <p v-else class="page-error" role="alert">{{ loadError }}</p>

    <!-- 修改用户名弹窗：前端先拦格式与保留词（后端 USERNAME_RESERVED / USER_ALREADY_EXISTS 兜底），成功后刷新用户数据 -->
    <div v-if="usernameModalOpen" class="modal-scrim" @click.self="closeUsernameModal">
      <div class="modal" role="dialog" aria-modal="true">
        <h2 class="modal-title">{{ t('admin.userDetail.changeUsernameTitle') }}</h2>
        <p class="modal-body">{{ t('admin.userDetail.changeUsernameBody') }}</p>
        <label class="field">
          <span class="label">{{ t('admin.userDetail.newUsernameLabel') }}</span>
          <input
            v-model.trim="newUsername"
            class="input"
            type="text"
            maxlength="32"
            :disabled="changingUsername"
            @input="onUsernameInput"
          />
        </label>
        <p v-if="usernameFieldError" class="form-error" role="alert">{{ usernameFieldError }}</p>
        <div class="modal-actions">
          <button type="button" class="btn ghost" :disabled="changingUsername" @click="closeUsernameModal">
            {{ t('admin.common.cancel') }}
          </button>
          <button
            type="button"
            class="btn"
            :disabled="changingUsername || !newUsername || !!usernameFieldError"
            @click="onChangeUsername"
          >
            {{ changingUsername ? t('admin.common.saving') : t('admin.common.confirm') }}
          </button>
        </div>
        <p v-if="usernameError" class="form-error" role="alert">{{ usernameError }}</p>
      </div>
    </div>

    <!-- 修改生日弹窗：admin/owner 可改可清空，**不消耗也不重置**用户那一次自改机会 -->
    <div v-if="birthdayModalOpen" class="modal-scrim" @click.self="closeBirthdayModal">
      <div class="modal" role="dialog" aria-modal="true">
        <h2 class="modal-title">{{ t('admin.userDetail.birthdayTitle') }}</h2>
        <p class="modal-body">{{ t('admin.userDetail.birthdayBody') }}</p>
        <label class="field">
          <span class="label">{{ t('admin.userDetail.birthdayFieldLabel') }}</span>
          <input v-model="birthdayInput" class="input" type="date" :disabled="savingBirthday" />
        </label>
        <div class="modal-actions">
          <button type="button" class="btn ghost" :disabled="savingBirthday" @click="closeBirthdayModal">
            {{ t('admin.common.cancel') }}
          </button>
          <button
            type="button"
            class="btn danger"
            :disabled="savingBirthday || !user?.birthday"
            @click="onClearBirthday"
          >
            {{ t('admin.userDetail.birthdayClear') }}
          </button>
          <button
            type="button"
            class="btn"
            :disabled="savingBirthday || !birthdayInput"
            @click="onSaveBirthday"
          >
            {{ savingBirthday ? t('admin.common.saving') : t('admin.common.confirm') }}
          </button>
        </div>
        <p v-if="birthdayError" class="form-error" role="alert">{{ birthdayError }}</p>
      </div>
    </div>

    <!-- 发送邮件弹窗：邮件发至该用户注册邮箱，主题 1-120 字、正文 1-2000 字 -->
    <div v-if="emailModalOpen" class="modal-scrim" @click.self="closeEmailModal">
      <div class="modal" role="dialog" aria-modal="true">
        <h2 class="modal-title">{{ t('admin.userDetail.emailTitle') }}</h2>
        <p class="modal-body">{{ t('admin.userDetail.emailBody') }}</p>
        <label class="field">
          <span class="label">{{ t('admin.userDetail.subjectLabel') }}</span>
          <input
            v-model.trim="emailSubject"
            class="input"
            type="text"
            maxlength="120"
            :disabled="sendingEmail"
          />
        </label>
        <label class="field">
          <span class="label">{{ t('admin.userDetail.bodyLabel') }}</span>
          <textarea
            v-model.trim="emailBody"
            class="input textarea"
            rows="5"
            maxlength="2000"
            :disabled="sendingEmail"
          />
        </label>
        <div class="modal-actions">
          <button type="button" class="btn ghost" :disabled="sendingEmail" @click="closeEmailModal">
            {{ t('admin.common.cancel') }}
          </button>
          <button
            type="button"
            class="btn"
            :disabled="sendingEmail || !emailSubject || !emailBody"
            @click="onSendEmail"
          >
            {{ sendingEmail ? t('admin.notificationCompose.sending') : t('admin.notificationCompose.send') }}
          </button>
        </div>
        <p v-if="emailError" class="form-error" role="alert">{{ emailError }}</p>
      </div>
    </div>

    <!-- 站内提醒弹窗：title/body 预填 i18n 违规提醒模板，可编辑；POST /admin/notifications -->
    <div v-if="inAppWarningModalOpen" class="modal-scrim" @click.self="closeInAppWarningModal">
      <div class="modal" role="dialog" aria-modal="true">
        <h2 class="modal-title">{{ t('admin.userDetail.inAppWarningTitle') }}</h2>
        <p class="modal-body">{{ t('admin.userDetail.inAppWarningBody', { name: user?.username }) }}</p>
        <label class="field">
          <span class="label">{{ t('admin.notificationCompose.titleLabel') }}</span>
          <input
            v-model.trim="inAppWarningTitle"
            class="input"
            type="text"
            maxlength="120"
            :disabled="sendingInAppWarning"
          />
        </label>
        <label class="field">
          <span class="label">{{ t('admin.notificationCompose.bodyLabel') }}</span>
          <textarea
            v-model.trim="inAppWarningBody"
            class="input textarea"
            rows="4"
            maxlength="2000"
            :disabled="sendingInAppWarning"
          />
        </label>
        <div class="modal-actions">
          <button type="button" class="btn ghost" :disabled="sendingInAppWarning" @click="closeInAppWarningModal">
            {{ t('admin.common.cancel') }}
          </button>
          <button
            type="button"
            class="btn"
            :disabled="sendingInAppWarning || !inAppWarningTitle || inAppWarningTitle.length > 120"
            @click="onSendInAppWarning"
          >
            {{ sendingInAppWarning ? t('admin.notificationCompose.sending') : t('admin.notificationCompose.send') }}
          </button>
        </div>
        <p v-if="inAppWarningError" class="form-error" role="alert">{{ inAppWarningError }}</p>
      </div>
    </div>

    <!-- 删除账号两步弹窗：处置原因（必填 1-2000 字）→ 强二次确认；成功后跳回用户列表 -->
    <div v-if="deleteModalOpen" class="modal-scrim" @click.self="closeDeleteModal">
      <div class="modal" role="dialog" aria-modal="true">
        <h2 class="modal-title">{{ t('admin.userDetail.deleteConfirmTitle') }}</h2>

        <!-- Step 1：不可逆说明 + 处置原因 -->
        <div v-if="deleteStep === 1">
          <p class="modal-body">{{ t('admin.userDetail.deleteConfirmBody', { name: user?.username }) }}</p>
          <label class="field">
            <span class="label">{{ t('admin.userDetail.deleteReasonLabel') }}</span>
            <textarea
              v-model.trim="deleteReason"
              class="input textarea"
              rows="3"
              maxlength="2000"
              :disabled="deleting"
            />
          </label>
          <div class="modal-actions">
            <button type="button" class="btn ghost" :disabled="deleting" @click="closeDeleteModal">
              {{ t('admin.common.cancel') }}
            </button>
            <button
              type="button"
              class="btn danger"
              :disabled="deleting || !deleteReason"
              @click="deleteStep = 2"
            >
              {{ t('admin.common.confirm') }}
            </button>
          </div>
        </div>

        <!-- Step 2：强二次确认 -->
        <div v-else>
          <p class="modal-body">{{ t('admin.userDetail.deleteConfirmBody', { name: user?.username }) }}</p>
          <p v-if="deleteError" class="form-error" role="alert">{{ deleteError }}</p>
          <div class="modal-actions">
            <button type="button" class="btn ghost" :disabled="deleting" @click="deleteStep = 1">
              {{ t('admin.common.cancel') }}
            </button>
            <button type="button" class="btn danger" :disabled="deleting" @click="onDeleteAccount">
              {{ deleting ? t('admin.common.saving') : t('admin.userDetail.deleteAccount') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import UserAvatar from '@/components/UserAvatar.vue'
import { api, isAppError } from '@/lib/api'
import { normalizeAdminUserDetail } from '@/lib/admin-user'
import { normalizeBirthday, toDateInputValue } from '@/lib/birthday'
import { checkUsernameReserved } from '@/lib/reserved-username'
import { cleanUsernameInput, validateUsername as checkUsernameFormat } from '@/lib/username'
import { inferSkinType, skinAvatar, skinHeadStyle } from '@/lib/minecraft'
import { useAuthorizationStore } from '@/stores/authorization'
import { useNexusStore } from '@/stores/nexus'
import { useNotificationsStore } from '@/stores/notifications'
import type { AdminUserDetail, Ban, MinecraftAccount, NexusRoleName } from '@/types/nexus'
import { useGsap } from '@/composables/useGsap'

const { t, te } = useI18n()
const route = useRoute()
const router = useRouter()
const authz = useAuthorizationStore()
const nexus = useNexusStore()
const notifications = useNotificationsStore()
const { create, reduceMotion } = useGsap()

const loading = ref(true)
const loadError = ref('')
const user = ref<AdminUserDetail | null>(null)

/** 主账号 MC 名（头部头像按名查皮肤；站点用户名允许中文，不能当 MC 名用） */
const mainMcName = computed(
  () =>
    user.value?.minecraftAccounts?.find((acc) => acc.isMain)?.name ??
    user.value?.minecraftAccounts?.[0]?.name ??
    '',
)

/** MC 账号列表：逐行解析头像地址（skin 空 → 出首字母，不再按名字猜图） */
const mcRows = computed(() =>
  (user.value?.minecraftAccounts ?? []).map((acc) => {
    // 管理端详情不下发 type，按值本地推断（规则与后端一致）
    const skin = acc.skin?.trim() ?? ''
    const avatar = skin ? skinAvatar(skin, inferSkinType(skin), 32) : null
    return { acc, url: avatar?.url ?? '', texture: avatar?.texture ?? false }
  }),
)

// ---------- 角色管理 ----------
// 迁移 0033 后固定 8 个角色：user / staff / admin / owner + 四个工单组角色。
// staff 是举报协管；ticket_* 只授予对应工单组处理资格。
const ALL_ROLES: NexusRoleName[] = [
  'user',
  'staff',
  'ticket_vanilla',
  'ticket_lobby',
  'ticket_synthesis',
  'ticket_website',
  'admin',
  'owner',
]
const selectedRole = ref<NexusRoleName>('user')
const assigning = ref(false)
const revokingRole = ref('')
const roleError = ref('')

const isOwner = computed(() => authz.hasRole('owner'))

/** 授予 admin / owner 仅 owner 可操作；其余角色普通 admin 可授予。 */
const assignableRoles = computed(() =>
  ALL_ROLES.filter((role) => {
    if (role === 'admin' || role === 'owner') return isOwner.value
    return true
  }),
)

function roleLabel(role: string): string {
  const key = `admin.users.roleLabels.${role}`
  return te(key) ? t(key) : role
}

/** 撤销 admin 仅 owner 可操作；owner 角色不可通过此接口撤销。 */
function canRevokeRole(role: string): boolean {
  if (role === 'owner') return false
  if (role === 'admin') return isOwner.value
  return (ALL_ROLES as string[]).includes(role)
}

function errorText(e: unknown): string {
  if (isAppError(e)) {
    const map: Record<string, string> = {
      FORBIDDEN: 'admin.common.errForbidden',
      PERMISSION_DENIED: 'admin.common.errForbidden',
      NETWORK_ERROR: 'admin.common.errNetwork',
      RATE_LIMITED: 'admin.common.errRateLimited',
      VALIDATION_ERROR: 'admin.common.errValidation',
      BAN_ALREADY_REVOKED: 'admin.bans.errAlreadyRevoked',
      BAN_NOT_FOUND: 'admin.bans.errNotFound',
      USERNAME_RESERVED: 'admin.userDetail.errUsernameReserved',
      USER_ALREADY_EXISTS: 'admin.userDetail.errUsernameTaken',
      USER_NOT_FOUND: 'admin.userDetail.errNotFound',
    }
    const key = map[e.code]
    if (key && te(key)) return t(key)
    if (e.code === 'FORBIDDEN') return t('admin.users.errRoleOwnerOnly')
  }
  return t('admin.common.errGeneric')
}

async function refreshUser() {
  const id = String(route.params.id)
  user.value = normalizeAdminUserDetail(await api.get<unknown>(`/admin/users/${id}`))
}

async function onAssignRole() {
  if (!user.value) return
  roleError.value = ''
  assigning.value = true
  try {
    await api.post<unknown>(`/admin/users/${user.value.id}/roles`, { role: selectedRole.value })
    await refreshUser()
  } catch (e) {
    roleError.value = errorText(e)
  } finally {
    assigning.value = false
  }
}

async function onRevokeRole(role: string) {
  if (!user.value) return
  if (!canRevokeRole(role)) return
  if (!window.confirm(t('admin.users.roleRevokeConfirm', { role: roleLabel(role) }))) return
  roleError.value = ''
  revokingRole.value = role
  try {
    await api.delete<unknown>(`/admin/users/${user.value.id}/roles`, { data: { role } })
    await refreshUser()
  } catch (e) {
    roleError.value = errorText(e)
  } finally {
    revokingRole.value = ''
  }
}

// ---------- 强制解绑 MC 绑定 ----------
const forceUnbindingId = ref('')
const mcUnbindError = ref('')

/** 后端 MC_ACCOUNT_BANNED 的 message 形如「该 Minecraft 账号存在有效封禁，无法解绑：<理由>」，截取首个全角冒号后的理由 */
function banReasonFromMessage(message?: string): string {
  if (!message) return ''
  const idx = message.indexOf('：')
  return idx >= 0 ? message.slice(idx + 1).trim() : ''
}

async function onForceUnbind(acc: MinecraftAccount) {
  if (!user.value) return
  if (!window.confirm(t('admin.userDetail.forceUnbindConfirm', { name: acc.name }))) return
  mcUnbindError.value = ''
  forceUnbindingId.value = acc.id
  try {
    await nexus.adminForceUnbindMinecraft(user.value.id, acc.id)
    await refreshUser()
  } catch (e) {
    const code = isAppError(e) ? e.code : ''
    if (code === 'USER_NOT_FOUND' || code === 'MINECRAFT_ACCOUNT_NOT_FOUND' || code === 'NOT_FOUND') {
      mcUnbindError.value = t('admin.userDetail.forceUnbindNotFound')
    } else if (code === 'FORBIDDEN') {
      mcUnbindError.value = te('admin.common.errForbidden')
        ? t('admin.common.errForbidden')
        : t('admin.common.errGeneric')
    } else if (code === 'RATE_LIMITED') {
      mcUnbindError.value = t('admin.common.errRateLimited')
    } else if (code === 'MC_ACCOUNT_BANNED') {
      // 409：账号存在有效封禁（message 携带封禁理由），理由插值展示；截取失败退化为不带理由文案
      const reason = banReasonFromMessage(isAppError(e) ? e.message : undefined)
      mcUnbindError.value = reason
        ? t('admin.userDetail.errUnbindBanned', { reason })
        : t('admin.userDetail.errUnbindBannedNoReason')
    } else {
      mcUnbindError.value = t('admin.common.errGeneric')
    }
  } finally {
    forceUnbindingId.value = ''
  }
}

// ---------- 有效封禁（只读展示 + 撤销；创建统一走封禁页） ----------
const revokingBanId = ref('')
const banError = ref('')

/** 类型标签与封禁页同源（settings.ban.typeMinecraft 等），未命中回退原始值 */
function typeLabel(type: string): string {
  const key = `settings.ban.type${type.charAt(0).toUpperCase()}${type.slice(1)}`
  return te(key) ? t(key) : type
}

function formatBanDate(ts: number): string {
  return new Date(ts).toLocaleString()
}

/** 撤销按后端连坐口径整批生效（封 10 个不会只撤 1 个），成功后重拉详情 */
async function onRevokeBan(ban: Ban) {
  if (!user.value) return
  const name = ban.minecraftUsername || ban.minecraftUuid || ''
  if (!window.confirm(t('admin.users.banRevokeConfirm', { name }))) return
  banError.value = ''
  revokingBanId.value = ban.id
  try {
    await api.post<unknown>(`/admin/bans/${ban.id}/revoke`)
    await refreshUser()
  } catch (e) {
    banError.value = errorText(e)
  } finally {
    revokingBanId.value = ''
  }
}

// ---------- 用户名治理：修改用户名 / 发送邮件 / 删除账号 ----------
// 可见性：本页已由路由守卫要求 admin:access，动作不再重复角色判断（后端 403 兜底）；
// 删除按契约仅 owner 可用，见模板中的 owner-only 判断。
const DELETE_REASON_MAX = 2000

// ---------- 修改用户名（PATCH /admin/users/:id/username，规则见 @/lib/username） ----------

const usernameModalOpen = ref(false)
const changingUsername = ref(false)
const usernameSuccess = ref(false)
const newUsername = ref('')
const usernameError = ref('')
const usernameFieldError = ref('')

function openUsernameModal() {
  usernameSuccess.value = false
  usernameError.value = ''
  usernameFieldError.value = ''
  newUsername.value = ''
  usernameModalOpen.value = true
}

function closeUsernameModal() {
  if (changingUsername.value) return
  usernameModalOpen.value = false
  usernameError.value = ''
}

// 前端先拦格式与保留词（形近变体由 checkUsernameReserved 归一化拦截）；后端仍做最终校验
function validateUsername(): boolean {
  const name = newUsername.value
  if (!checkUsernameFormat(name).ok) {
    usernameFieldError.value = t('admin.userDetail.errUsernameFormat')
    return false
  }
  if (checkUsernameReserved(name)) {
    usernameFieldError.value = t('admin.userDetail.errUsernameReserved')
    return false
  }
  usernameFieldError.value = ''
  return true
}

function onUsernameInput() {
  // 粘贴残留防御：清走零宽/双向控制字符（复制自用户 ID、聊天记录等场景的残留）后回写。
  // 清洗规则统一来自 @/lib/username，避免这里再养一套私有正则
  const cleaned = cleanUsernameInput(newUsername.value)
  if (cleaned !== newUsername.value) newUsername.value = cleaned
  // 空输入清提示，非空即时校验（保留词/非法格式即时反馈）
  if (!newUsername.value) {
    usernameFieldError.value = ''
    return
  }
  validateUsername()
}

async function onChangeUsername() {
  if (!user.value) return
  // 提交前再清洗一次（零宽/双向控制字符 + 首尾空白 + 宽度折叠/NFC）
  newUsername.value = cleanUsernameInput(newUsername.value)
  if (!validateUsername()) return
  usernameError.value = ''
  changingUsername.value = true
  try {
    await api.patch<{ ok: boolean; username: string }>(`/admin/users/${user.value.id}/username`, {
      username: newUsername.value,
    })
    // 成功后刷新用户数据，页面标题/头像等同步更新
    await refreshUser()
    usernameSuccess.value = true
    usernameModalOpen.value = false
  } catch (e) {
    usernameError.value = errorText(e)
  } finally {
    changingUsername.value = false
  }
}

// ---------- 修改生日（PATCH /admin/users/:id/birthday，规则见 @/lib/birthday） ----------
const birthdayModalOpen = ref(false)
const savingBirthday = ref(false)
const birthdaySuccess = ref(false)
const birthdayInput = ref('')
const birthdayError = ref('')

function openBirthdayModal() {
  birthdaySuccess.value = false
  birthdayError.value = ''
  birthdayInput.value = toDateInputValue(user.value?.birthday)
  birthdayModalOpen.value = true
}

function closeBirthdayModal() {
  birthdayModalOpen.value = false
  birthdayError.value = ''
}

/** 提交生日：`null` = 清空；非法格式前端先拦（站点时区上界仍由后端判） */
async function submitBirthday(birthday: string | null) {
  if (!user.value) return
  birthdayError.value = ''
  savingBirthday.value = true
  try {
    await nexus.adminChangeBirthday(user.value.id, birthday)
    birthdaySuccess.value = true
    birthdayModalOpen.value = false
    await refreshUser()
  } catch (e) {
    birthdayError.value = errorText(e)
  } finally {
    savingBirthday.value = false
  }
}

async function onSaveBirthday() {
  const normalized = normalizeBirthday(birthdayInput.value)
  if (!normalized) {
    birthdayError.value = t('admin.userDetail.errBirthdayFormat')
    return
  }
  await submitBirthday(normalized)
}

async function onClearBirthday() {
  await submitBirthday(null)
}

// ---------- 发送邮件（POST /admin/users/:id/email，主题 1-120 字、正文 1-2000 字） ----------
const EMAIL_SUBJECT_MAX = 120
const EMAIL_BODY_MAX = 2000

const emailModalOpen = ref(false)
const sendingEmail = ref(false)
const emailSuccess = ref(false)
const emailSubject = ref('')
const emailBody = ref('')
const emailError = ref('')

function openEmailModal() {
  emailSuccess.value = false
  emailError.value = ''
  emailSubject.value = ''
  emailBody.value = ''
  emailModalOpen.value = true
}

function closeEmailModal() {
  if (sendingEmail.value) return
  emailModalOpen.value = false
  emailError.value = ''
}

async function onSendEmail() {
  if (!user.value) return
  const subject = emailSubject.value
  const body = emailBody.value
  // 必填 1-120 / 1-2000：maxlength 拦超长、按钮 disabled 拦空，此处兜底
  if (!subject || subject.length > EMAIL_SUBJECT_MAX || !body || body.length > EMAIL_BODY_MAX) return
  emailError.value = ''
  sendingEmail.value = true
  try {
    await api.post<{ ok: boolean }>(`/admin/users/${user.value.id}/email`, { subject, body })
    emailSuccess.value = true
    emailModalOpen.value = false
  } catch (e) {
    emailError.value = errorText(e)
  } finally {
    sendingEmail.value = false
  }
}

// ---------- 站内提醒（POST /admin/notifications，type: warning） ----------
// title/body 预填 i18n 违规提醒模板，可编辑；交互 mirror 上方发送邮件弹窗。
const inAppWarningModalOpen = ref(false)
const sendingInAppWarning = ref(false)
const inAppWarningSuccess = ref(false)
const inAppWarningError = ref('')
const inAppWarningTitle = ref('')
const inAppWarningBody = ref('')

function openInAppWarningModal() {
  inAppWarningSuccess.value = false
  inAppWarningError.value = ''
  inAppWarningTitle.value = t('admin.userDetail.inAppWarningTitlePreset')
  inAppWarningBody.value = t('admin.userDetail.inAppWarningBodyPreset')
  inAppWarningModalOpen.value = true
}

function closeInAppWarningModal() {
  if (sendingInAppWarning.value) return
  inAppWarningModalOpen.value = false
  inAppWarningError.value = ''
}

async function onSendInAppWarning() {
  if (!user.value) return
  const titleText = inAppWarningTitle.value
  if (!titleText || titleText.length > 120) return
  inAppWarningError.value = ''
  sendingInAppWarning.value = true
  try {
    await notifications.adminSend({
      target: user.value.id,
      type: 'warning',
      title: titleText,
      ...(inAppWarningBody.value ? { body: inAppWarningBody.value } : {}),
    })
    inAppWarningSuccess.value = true
    inAppWarningModalOpen.value = false
  } catch (e) {
    inAppWarningError.value = errorText(e)
  } finally {
    sendingInAppWarning.value = false
  }
}

const deleteModalOpen = ref(false)
const deleteStep = ref(1)
const deleteReason = ref('')
const deleting = ref(false)
const deleteError = ref('')

function openDeleteModal() {
  deleteStep.value = 1
  deleteReason.value = ''
  deleteError.value = ''
  deleteModalOpen.value = true
}

function closeDeleteModal() {
  if (deleting.value) return
  deleteModalOpen.value = false
  deleteError.value = ''
}

async function onDeleteAccount() {
  if (!user.value) return
  const reason = deleteReason.value
  // 必填 1-2000 字：textarea maxlength 拦超长、按钮 disabled 拦空，此处兜底
  if (!reason || reason.length > DELETE_REASON_MAX) return
  deleteError.value = ''
  deleting.value = true
  try {
    await api.delete<unknown>(`/admin/users/${user.value.id}`, { data: { reason } })
    // 成功后跳回用户列表（mirror 返回链接目标）
    await router.push('/admin/users')
  } catch (e) {
    deleteError.value = errorText(e)
  } finally {
    deleting.value = false
  }
}

onMounted(async () => {
  create((g) => {
    if (reduceMotion()) return
    g.from('.detail-page > *', { autoAlpha: 0, y: 16, duration: 0.5, ease: 'power3.out', stagger: 0.06, clearProps: 'all' })
  })
  try {
    await refreshUser()
  } catch (e) {
    loadError.value = errorText(e)
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.back-link {
  display: inline-block;
  margin-bottom: 1.4rem;
  font-size: 0.85rem;
  color: var(--link-color);
  text-decoration: none;
}

.back-link:hover {
  text-decoration: underline;
}

.page-loading {
  font-size: 0.9rem;
  color: var(--text-secondary);
  padding: 1.2rem 0;
}

.detail-head {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.8rem;
}

.detail-title {
  font-size: 1.4rem;
  font-weight: 700;
  letter-spacing: -0.6px;
  color: var(--text-color);
  margin: 0 0 0.25rem;
}

.detail-email {
  font-size: 0.86rem;
  color: var(--text-secondary);
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.email-badge {
  padding: 0.1rem 0.45rem;
  border-radius: 99px;
  border: 1px solid var(--border-color);
  font-size: 0.7rem;
}

.email-badge.verified {
  color: var(--primary-color);
  border-color: color-mix(in srgb, var(--primary-color) 40%, transparent);
}

/* 生日行：纯日期展示 + 自改机会已用标记（管理员仍可改） */
.detail-birthday {
  font-size: 0.82rem;
  color: var(--text-secondary);
  margin: 0.35rem 0 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.birthday-locked-tag {
  padding: 0.1rem 0.45rem;
  border-radius: 99px;
  border: 1px solid var(--border-color);
  font-size: 0.7rem;
}

.detail-section {
  margin-bottom: 2rem;
  padding-top: 1.4rem;
  border-top: 1px solid var(--border-color);
}

.section-title {
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-secondary);
  margin: 0 0 0.9rem;
}

.role-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.9rem;
}

.role-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.2rem 0.4rem 0.2rem 0.7rem;
  border-radius: 99px;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 10%, transparent);
}

.role-revoke {
  background: transparent;
  border: none;
  color: inherit;
  font-size: 0.72rem;
  cursor: pointer;
  padding: 0.1rem 0.45rem;
  border-radius: 99px;
}

.role-revoke:hover:not(:disabled) {
  background: color-mix(in srgb, var(--error-color, #e5484d) 15%, transparent);
  color: var(--error-color, #e5484d);
}

.role-revoke:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.role-assign {
  display: flex;
  gap: 0.6rem;
  align-items: center;
}

.input {
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: transparent;
  color: var(--text-color);
  font-size: 0.88rem;
}

.input:focus {
  outline: none;
  border-color: var(--primary-color);
}

.select {
  min-width: 10rem;
}

.textarea {
  resize: vertical;
  font-family: inherit;
}

.btn {
  padding: 0.55rem 1.2rem;
  background: var(--primary-color);
  border: none;
  border-radius: 6px;
  color: #fff;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
  transition: translate 0.15s ease, opacity 0.15s ease;
}

.btn:hover:not(:disabled) {
  translate: 0 -1px;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn.danger {
  background: var(--error-color, #e5484d);
}

.btn.ghost {
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-color);
}

/* ---------- 用户名治理 ---------- */
.gov-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  margin-bottom: 0.9rem;
}

/* 弹层（UserDetail 未 @import admin-shared.css，此处按其样式内联 mirror） */
.modal-scrim {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.2rem;
  background: rgb(0 0 0 / 0.5);
}

.modal {
  width: min(30rem, 100%);
  max-height: 86dvh;
  overflow-y: auto;
  padding: 1.4rem 1.5rem;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--background-color);
  box-shadow: 0 20px 60px rgb(0 0 0 / 0.3);
}

.modal-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text-color);
  margin: 0 0 1.1rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.modal-body {
  font-size: 0.9rem;
  line-height: 1.65;
  color: var(--text-secondary);
  margin: 0 0 1rem;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.7rem;
  margin-top: 1.2rem;
}

.dim {
  font-size: 0.86rem;
  color: var(--text-secondary);
}

.mc-mini-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.mc-mini {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 0.5rem 0.8rem;
}

.mc-mini-skin {
  width: 32px;
  height: 32px;
  border-radius: 5px;
  image-rendering: pixelated;
}

/* 皮肤纹理裁出的 2D 头像（帽檐 + 脸两层背景，样式由 skinHeadStyle 内联给出） */
.mc-mini-skin-head {
  display: block;
}

/* 查不到皮肤时的首字母占位（与 mc-mini-skin 同尺寸，避免行高跳动） */
.mc-mini-skin-letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 12%, transparent);
  user-select: none;
}

.mc-mini-name {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-color);
}

/* 账号徽标（主号 / 已封禁）：mirror admin-shared.css 的 status-badge 药丸风格 */
.mc-mini-tag {
  flex-shrink: 0;
  padding: 0.1rem 0.5rem;
  border-radius: 99px;
  font-size: 0.7rem;
  font-weight: 600;
  white-space: nowrap;
}

.mc-mini-tag.main {
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 10%, transparent);
}

.mc-mini-tag.banned {
  color: var(--error-color, #e5484d);
  background: color-mix(in srgb, var(--error-color, #e5484d) 10%, transparent);
}

.mc-mini-uuid {
  font-size: 0.74rem;
  color: var(--text-secondary);
  font-family: var(--font-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mc-mini-unbind {
  flex-shrink: 0;
  margin-left: auto;
  padding: 0.3rem 0.65rem;
  background: transparent;
  border: 1px solid color-mix(in srgb, var(--error-color, #e5484d) 35%, transparent);
  border-radius: 6px;
  color: var(--error-color, #e5484d);
  font-size: 0.78rem;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.mc-mini-unbind:hover:not(:disabled) {
  background: color-mix(in srgb, var(--error-color, #e5484d) 8%, transparent);
}

.mc-mini-unbind:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 封禁状态：只读清单（标题行右侧放跨页链接） */
.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.9rem;
}

.section-head .section-title {
  margin: 0;
}

.section-link {
  font-size: 0.78rem;
  color: var(--link-color);
  text-decoration: none;
}

.section-link:hover {
  text-decoration: underline;
}

.ban-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.ban-item {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--border-color);
  border-radius: 7px;
  background: color-mix(in srgb, var(--text-color) 2%, transparent);
}

/* 类型徽标：mirror admin-shared.css 的 type-badge（本页未 @import 共享样式） */
.type-badge {
  flex-shrink: 0;
  display: inline-block;
  padding: 0.15rem 0.55rem;
  border-radius: 5px;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--text-secondary);
  border: 1px solid var(--border-color);
}

.type-badge[data-type='website'] {
  color: var(--error-color, #e5484d);
  border-color: color-mix(in srgb, var(--error-color, #e5484d) 35%, transparent);
}

.type-badge[data-type='minecraft'] {
  color: var(--primary-color);
  border-color: color-mix(in srgb, var(--primary-color) 35%, transparent);
}

.ban-target {
  flex-shrink: 0;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--text-color);
  max-width: 12rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ban-reason {
  flex: 1;
  min-width: 0;
  font-size: 0.82rem;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ban-expires {
  flex-shrink: 0;
  font-size: 0.76rem;
  color: var(--text-secondary);
}

.ban-revoke {
  margin-left: 0;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.label {
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--text-color);
}

.hint {
  font-size: 0.76rem;
  color: var(--text-secondary);
}

.form-error {
  margin: 0;
  padding: 0.7rem 0.9rem;
  border-left: 2px solid var(--error-color, #e5484d);
  background: color-mix(in srgb, var(--error-color, #e5484d) 6%, transparent);
  font-size: 0.85rem;
  color: var(--error-color, #e5484d);
}

.form-success {
  margin: 0;
  font-size: 0.85rem;
  color: var(--primary-color);
}

.page-error {
  margin-top: 1rem;
  padding: 0.75rem 0.9rem;
  border-left: 2px solid var(--error-color, #e5484d);
  background: color-mix(in srgb, var(--error-color, #e5484d) 6%, transparent);
  font-size: 0.85rem;
  color: var(--error-color, #e5484d);
}

/* ---------- 控制台视觉统一（沿用 admin-ui 的 --admin-* 变量） ---------- */
.detail-page {
  max-width: 1120px;
  margin: 0 auto;
  padding-bottom: 8px;
  color: var(--admin-ink, var(--text-color));
  font-size: 14px;
}

.detail-page .back-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 34px;
  margin: 0 0 14px;
  padding: 0 11px;
  border: 1px solid var(--admin-line, var(--border-color));
  border-radius: 9px;
  color: var(--admin-muted, var(--text-secondary));
  font-size: 12.5px;
  font-weight: 560;
  text-decoration: none;
  transition:
    color 140ms ease,
    border-color 140ms ease,
    background-color 140ms ease;
}

.detail-page .back-link::before {
  content: '←';
  font-size: 13px;
}

.detail-page .back-link:hover {
  border-color: var(--admin-accent-strong, var(--primary-color));
  background: var(--admin-accent-soft, transparent);
  color: var(--admin-ink, var(--text-color));
  text-decoration: none;
}

.detail-head {
  align-items: center;
  gap: 16px;
  margin-bottom: 14px;
  padding: 18px 20px;
  border: 1px solid var(--admin-line, var(--border-color));
  border-radius: var(--admin-radius, 12px);
  background: var(--admin-surface, var(--card-bg));
  box-shadow: var(--admin-shadow, none);
}

.detail-title {
  margin: 0 0 3px;
  color: var(--admin-ink, var(--text-color));
  font-size: 24px;
  font-weight: 650;
  letter-spacing: -0.035em;
  line-height: 1.25;
  text-align: left;
}

.detail-email {
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin: 0;
  color: var(--admin-muted, var(--text-secondary));
  font-size: 13px;
  line-height: 1.55;
}

.email-badge,
.birthday-locked-tag {
  display: inline-flex;
  align-items: center;
  min-height: 22px;
  padding: 1px 8px;
  border: 1px solid var(--admin-line, var(--border-color));
  border-radius: 999px;
  background: var(--admin-neutral-soft, transparent);
  color: var(--admin-neutral, var(--text-secondary));
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

.email-badge.verified {
  border-color: var(--admin-positive-line, transparent);
  background: var(--admin-positive-soft, transparent);
  color: var(--admin-positive, var(--primary-color));
}

.detail-birthday {
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin: 5px 0 0;
  color: var(--admin-muted, var(--text-secondary));
  font-size: 12.5px;
  line-height: 1.55;
}

.detail-section {
  margin: 0 0 14px;
  padding: 18px 20px;
  border: 1px solid var(--admin-line, var(--border-color));
  border-radius: var(--admin-radius, 12px);
  background: var(--admin-surface, var(--card-bg));
  box-shadow: var(--admin-shadow, none);
  text-align: left;
}

.detail-page .section-title {
  margin: 0 0 12px;
  color: var(--admin-ink, var(--text-color));
  font-size: 15px;
  font-weight: 640;
  letter-spacing: -0.01em;
  line-height: 1.4;
  text-align: left;
  text-transform: none;
}

.section-head {
  align-items: center;
  margin-bottom: 12px;
}

.section-head .section-title {
  margin: 0;
}

.section-link {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0 8px;
  border-radius: 7px;
  color: var(--admin-accent-ink, var(--link-color));
  font-size: 12.5px;
  font-weight: 560;
  text-decoration: none;
}

.section-link:hover {
  background: var(--admin-accent-soft, transparent);
  text-decoration: none;
}

.role-row {
  gap: 6px;
  margin-bottom: 12px;
}

.role-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 28px;
  padding: 2px 5px 2px 10px;
  border: 1px solid var(--admin-accent-strong, transparent);
  border-radius: 999px;
  background: var(--admin-accent-soft, transparent);
  color: var(--admin-accent-ink, var(--primary-color));
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

.role-revoke {
  padding: 2px 7px;
  border-radius: 999px;
  color: inherit;
  font-size: 11.5px;
  font-weight: 560;
  opacity: 0.82;
}

.role-revoke:hover:not(:disabled) {
  background: var(--admin-danger-soft, transparent);
  color: var(--admin-danger, var(--error-color));
  opacity: 1;
}

.role-assign {
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-page .input {
  min-height: 40px;
  padding: 8px 11px;
  border: 1px solid var(--admin-line-strong, var(--border-color));
  border-radius: 9px;
  background: var(--admin-surface-solid, transparent);
  color: var(--admin-ink, var(--text-color));
  font-size: 13.5px;
  line-height: 1.5;
}

.detail-page .input::placeholder {
  color: color-mix(in srgb, var(--admin-muted, var(--text-secondary)) 78%, transparent);
}

.detail-page .input:focus {
  border-color: var(--admin-accent, var(--primary-color));
  box-shadow: 0 0 0 3px var(--admin-accent-soft, transparent);
  outline: none;
}

.detail-page .select {
  min-width: 12rem;
}

.detail-page .textarea {
  resize: vertical;
  font-family: inherit;
}

.detail-page .btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 14px;
  border: 1px solid var(--admin-accent, var(--primary-color));
  border-radius: 9px;
  background: var(--admin-accent, var(--primary-color));
  color: var(--admin-on-accent, #fff);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    border-color 150ms ease,
    color 150ms ease;
}

.detail-page .btn:hover:not(:disabled) {
  border-color: var(--admin-accent, var(--primary-color));
  background: color-mix(in srgb, var(--admin-accent, var(--primary-color)) 86%, var(--admin-ink, var(--text-color)));
  color: var(--admin-on-accent, #fff);
}

.detail-page .btn:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--admin-accent, var(--primary-color)));
  outline-offset: 2px;
}

.detail-page .btn:disabled {
  opacity: 0.46;
  cursor: not-allowed;
}

.detail-page .btn.ghost {
  border-color: var(--admin-line-strong, var(--border-color));
  background: transparent;
  color: var(--admin-ink, var(--text-color));
}

.detail-page .btn.ghost:hover:not(:disabled) {
  border-color: var(--admin-accent-strong, var(--primary-color));
  background: var(--admin-accent-soft, transparent);
}

.detail-page .btn.danger {
  border-color: var(--admin-danger-line, var(--error-color));
  background: var(--admin-danger-soft, transparent);
  color: var(--admin-danger, var(--error-color));
}

.detail-page .btn.danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--error-color) 16%, transparent);
}

.gov-actions {
  gap: 8px;
  margin-bottom: 0;
}

.mc-mini-list,
.ban-list {
  gap: 6px;
}

.mc-mini,
.ban-item {
  gap: 10px;
  padding: 9px 12px;
  border: 1px solid var(--admin-line, var(--border-color));
  border-radius: 10px;
  background: var(--admin-surface-soft, transparent);
}

.mc-mini-skin {
  width: 32px;
  height: 32px;
  border-radius: 6px;
}

.mc-mini-name {
  color: var(--admin-ink, var(--text-color));
  font-size: 13px;
  font-weight: 620;
}

.mc-mini-tag {
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 600;
}

.mc-mini-tag.main {
  border: 1px solid var(--admin-accent-strong, transparent);
  background: var(--admin-accent-soft, transparent);
  color: var(--admin-accent-ink, var(--primary-color));
}

.mc-mini-tag.banned {
  border: 1px solid var(--admin-danger-line, transparent);
  background: var(--admin-danger-soft, transparent);
  color: var(--admin-danger, var(--error-color));
}

.mc-mini-uuid {
  color: var(--admin-muted, var(--text-secondary));
  font-family: var(--admin-mono, var(--font-mono, monospace));
  font-size: 11px;
}

.mc-mini-unbind,
.ban-revoke {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 0 10px;
  border: 1px solid var(--admin-danger-line, var(--error-color));
  border-radius: 7px;
  background: transparent;
  color: var(--admin-danger, var(--error-color));
  font-size: 12px;
  font-weight: 560;
  white-space: nowrap;
  cursor: pointer;
  transition:
    border-color 140ms ease,
    background-color 140ms ease;
}

.mc-mini-unbind:hover:not(:disabled),
.ban-revoke:hover:not(:disabled) {
  border-color: var(--admin-danger, var(--error-color));
  background: var(--admin-danger-soft, transparent);
}

.mc-mini-unbind:disabled,
.ban-revoke:disabled {
  opacity: 0.46;
  cursor: not-allowed;
}

.type-badge {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 2px 8px;
  border: 1px solid var(--admin-line-strong, var(--border-color));
  border-radius: 6px;
  background: var(--admin-surface-soft, transparent);
  color: var(--admin-neutral, var(--text-secondary));
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

.type-badge[data-type='website'] {
  border-color: var(--admin-danger-line, var(--border-color));
  background: var(--admin-danger-soft, transparent);
  color: var(--admin-danger, var(--error-color));
}

.type-badge[data-type='minecraft'] {
  border-color: var(--admin-accent-strong, var(--border-color));
  background: var(--admin-accent-soft, transparent);
  color: var(--admin-accent-ink, var(--primary-color));
}

.type-badge[data-type='chat'] {
  border-color: var(--admin-warn-line, var(--border-color));
  background: var(--admin-warn-soft, transparent);
  color: var(--admin-warn, var(--warning-color));
}

.ban-target {
  color: var(--admin-ink, var(--text-color));
  font-size: 13px;
  font-weight: 620;
}

.ban-reason {
  color: var(--admin-muted, var(--text-secondary));
  font-size: 12.5px;
}

.ban-expires {
  color: var(--admin-muted, var(--text-secondary));
  font-size: 12px;
}

.ban-revoke {
  margin-left: 0;
}

.detail-page .dim {
  color: var(--admin-muted, var(--text-secondary));
  font-size: 13px;
}

.detail-page .field {
  gap: 6px;
  margin-bottom: 4px;
}

.detail-page .label {
  color: var(--admin-ink, var(--text-color));
  font-size: 13px;
  font-weight: 600;
}

.detail-page .hint {
  color: var(--admin-muted, var(--text-secondary));
  font-size: 12px;
  line-height: 1.6;
}

.detail-page .form-error,
.detail-page .page-error {
  margin: 12px 0 0;
  padding: 9px 11px;
  border: 1px solid var(--admin-danger-line, var(--border-color));
  border-radius: 8px;
  background: var(--admin-danger-soft, transparent);
  color: var(--admin-ink, var(--text-color));
  font-size: 12.5px;
  line-height: 1.6;
}

.detail-page .form-success {
  margin: 12px 0 0;
  padding: 9px 11px;
  border: 1px solid var(--admin-positive-line, transparent);
  border-radius: 8px;
  background: var(--admin-positive-soft, transparent);
  color: var(--admin-positive, var(--primary-color));
  font-size: 12.5px;
  line-height: 1.6;
}

.modal-scrim {
  background: rgb(0 0 0 / 0.56);
  backdrop-filter: blur(2px);
}

.modal {
  padding: 20px 22px;
  border: 1px solid var(--admin-line, var(--border-color));
  border-radius: var(--admin-radius, 12px);
  background: var(--admin-surface-solid, var(--card-bg));
  color: var(--admin-ink, var(--text-color));
  box-shadow: 0 30px 90px rgb(0 0 0 / 0.5);
}

.modal-title {
  margin: 0 0 1rem;
  color: var(--admin-ink, var(--text-color));
  font-size: 17px;
  font-weight: 640;
  letter-spacing: -0.015em;
}

.modal-body {
  margin: 0 0 1rem;
  color: var(--admin-muted, var(--text-secondary));
  font-size: 13px;
  line-height: 1.7;
}

@media (max-width: 640px) {
  .detail-head {
    align-items: flex-start;
    gap: 12px;
    padding: 14px;
  }

  .detail-title {
    font-size: 21px;
  }

  .detail-section {
    padding: 14px;
  }

  .mc-mini,
  .ban-item {
    flex-wrap: wrap;
  }

  .mc-mini-uuid {
    flex: 1 1 100%;
  }

  .mc-mini-unbind {
    margin-left: auto;
  }

  .role-badge {
    white-space: normal;
  }
}
</style>
