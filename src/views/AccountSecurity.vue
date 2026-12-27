<template>
  <div class="security-page">
    <div v-if="loading" class="security-loading">{{ t('auth.security.loading') }}</div>

    <template v-else>
      <LinkedAccounts />

      <!-- 区块 C：修改密码（仅已有邮箱密码的账号；无密码的 OAuth 账号走
           LinkedAccounts 的「设置密码」区块，两者互补不重叠） -->
      <ChangePassword v-if="hasCredential" />

      <section class="security-section">
        <h2 class="security-section-title">{{ t('auth.security.currentDevice') }}</h2>
        <SessionListItem
          v-for="s in currentSessions"
          :key="s.id"
          :session="s"
          :revoking="revokingId === s.id"
          :disabled="revokingAll || (revokingId !== '' && revokingId !== s.id)"
          @revoke="onRevoke"
        />
        <p v-if="currentSessions.length === 0" class="security-empty">{{ t('auth.security.empty') }}</p>
      </section>

      <section v-if="otherSessions.length > 0" class="security-section">
        <h2 class="security-section-title">{{ t('auth.security.otherDevices') }}</h2>
        <SessionListItem
          v-for="s in otherSessions"
          :key="s.id"
          :session="s"
          :revoking="revokingId === s.id"
          :disabled="revokingAll || (revokingId !== '' && revokingId !== s.id)"
          @revoke="onRevoke"
        />
        <button
          type="button"
          class="security-revoke-all"
          :disabled="revokingAll || revokingId !== ''"
          @click="onRevokeAll"
        >
          {{ revokingAll ? t('auth.security.revoking') : t('auth.security.revokeAll') }}
        </button>
      </section>

      <DangerZone />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import LinkedAccounts from '@/components/auth/LinkedAccounts.vue'
import SessionListItem from '@/components/auth/SessionListItem.vue'
import ChangePassword from '@/components/account/ChangePassword.vue'
import DangerZone from '@/components/account/DangerZone.vue'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { useGsap } from '@/composables/useGsap'

const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const toast = useToastStore()
const { create, reduceMotion } = useGsap()

const loading = ref(true)
const revokingId = ref('')
const revokingAll = ref(false)

const currentSessions = computed(() => auth.sessions.filter((s) => s.current))
const otherSessions = computed(() => auth.sessions.filter((s) => !s.current))
/** 已有邮箱密码登录方式（判定与 DangerZone.vue 同口径）→ 显示「修改密码」区块 */
const hasCredential = computed(() =>
  auth.linkedAccounts.some((a) => a.providerId === 'credential'),
)

async function onRevoke(id: string) {
  // 同一时间只允许一个撤销操作在途：忽略重复点击与其他按钮的并发触发
  if (revokingId.value || revokingAll.value) return
  revokingId.value = id
  try {
    const result = await auth.revokeSession(id)
    if (result?.alreadyRevoked) {
      toast.success(t('auth.security.alreadyRevoked'))
    } else {
      toast.success(t('auth.security.revokeSuccess'))
    }
    // 撤销的是当前会话 → 登录态已失效，回登录页
    if (!auth.isAuthenticated) router.replace('/login')
  } catch {
    if (!auth.isAuthenticated) {
      // 会话本身已失效（401 已清态）：只回登录页，不误报"操作失败"
      router.replace('/login')
    } else {
      toast.error(t('auth.security.revokeFailed'))
    }
  } finally {
    revokingId.value = ''
  }
}

async function onRevokeAll() {
  if (revokingAll.value || revokingId.value) return
  revokingAll.value = true
  try {
    // 退出所有设备（含当前）：登录态随之失效，回登录页
    await auth.revokeAllSessions()
    toast.success(t('auth.security.revokeAllSuccess'))
    router.replace('/login')
  } catch {
    if (!auth.isAuthenticated) {
      router.replace('/login')
    } else {
      toast.error(t('auth.security.revokeFailed'))
    }
  } finally {
    revokingAll.value = false
  }
}

/** 后台静默刷新设备列表（回到页面/窗口重新聚焦时）；失败保留现有列表，不打扰用户 */
let silentRefreshing = false
async function refreshSessionsSilently() {
  if (loading.value || revokingId.value || revokingAll.value) return
  if (silentRefreshing || !auth.isAuthenticated) return
  silentRefreshing = true
  try {
    await auth.fetchSessions()
  } catch {
    if (!auth.isAuthenticated) router.replace('/login')
  } finally {
    silentRefreshing = false
  }
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible') void refreshSessionsSilently()
}

function onWindowFocus() {
  void refreshSessionsSilently()
}

onMounted(async () => {
  create((g) => {
    if (reduceMotion()) return
    g.from('.security-section', {
      autoAlpha: 0,
      y: 24,
      duration: 0.6,
      ease: 'power3.out',
      stagger: 0.12,
      clearProps: 'all',
    })
  })

  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('focus', onWindowFocus)

  try {
    await auth.fetchSessions()
  } catch {
    if (!auth.isAuthenticated) {
      router.replace('/login')
    } else {
      toast.error(t('auth.security.loadFailed'))
    }
  } finally {
    loading.value = false
  }
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  window.removeEventListener('focus', onWindowFocus)
})
</script>

<style scoped>
/* 迁入 /settings 布局壳：去页面级头部，容器由壳提供，仅保留内容间距 */
.security-page {
  max-width: 46rem;
  padding-top: 0.5rem;
}

.security-section {
  margin-bottom: 2.2rem;
}
.security-section-title {
  font-size: 0.85rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-secondary);
  margin: 0 0 0.4rem;
}

.security-loading,
.security-empty {
  font-size: 0.9rem;
  color: var(--text-secondary);
  padding: 1.4rem 0.25rem;
}

.security-revoke-all {
  margin-top: 1.2rem;
  padding: 0.55rem 1.2rem;
  /* 触及全局 ≤768px 触控规则之外的 769-896px 段：显式给足触控高度 */
  min-height: 44px;
  background: transparent;
  border: 1px solid color-mix(in srgb, var(--error-color, #e5484d) 40%, transparent);
  border-radius: 6px;
  color: var(--error-color, #e5484d);
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    transform 0.15s ease;
}
.security-revoke-all:hover:not(:disabled) {
  background: color-mix(in srgb, var(--error-color, #e5484d) 8%, transparent);
  transform: translateY(-1px);
}
.security-revoke-all:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.security-revoke-all:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--vercel-focus-blue));
  outline-offset: 2px;
}
</style>
