<template>
  <div class="admin-shell">
    <aside class="admin-sidebar" :class="{ open: sidebarOpen }" aria-label="管理后台导航">
      <RouterLink to="/admin/users" class="admin-brand">
        <span class="admin-brand__mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
            <path
              d="M12 3.4 5 6.6v5c0 4 2.8 7.3 7 8.9 4.2-1.6 7-4.9 7-8.9v-5l-7-3.2Z"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linejoin="round"
            />
            <path d="M9 11.8h6M12 8.8v6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          </svg>
        </span>
        <span class="admin-brand__copy">
          <span class="admin-brand__eyebrow">{{ t('admin.shellEyebrow') }}</span>
          <strong class="admin-brand__title">{{ t('admin.shellTitle') }}</strong>
        </span>
      </RouterLink>

      <RouterLink to="/settings/profile" class="admin-identity">
        <span class="admin-identity__avatar" aria-hidden="true">{{ operatorInitial }}</span>
        <span class="admin-identity__meta">
          <small>{{ t('admin.identityLabel') }}</small>
          <strong>{{ auth.me?.username ?? '—' }}</strong>
        </span>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
          <path d="m9 6 6 6-6 6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </RouterLink>

      <nav class="admin-nav">
        <div v-for="group in navGroups" :key="group.key" class="admin-nav-group">
          <p class="admin-nav-label">{{ group.label }}</p>
          <RouterLink
            v-for="item in group.items"
            :key="item.to"
            :to="item.to"
            class="admin-nav-item"
            :class="{ active: isActive(item.to) }"
            :aria-current="isActive(item.to) ? 'page' : undefined"
            @click="sidebarOpen = false"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                :d="item.icon"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <span>{{ item.label }}</span>
          </RouterLink>
        </div>
      </nav>

      <div class="admin-side-foot">
        <RouterLink to="/" class="admin-back">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
            <path d="M14 6.5 8.5 12l5.5 5.5M8.8 12H19" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          {{ t('admin.nav.backToSite') }}
        </RouterLink>
      </div>
    </aside>

    <div v-if="sidebarOpen" class="admin-scrim" @click="sidebarOpen = false" />

    <div class="admin-main">
      <header class="admin-topbar">
        <button
          type="button"
          class="admin-burger"
          :aria-expanded="sidebarOpen"
          :aria-label="t('admin.menuLabel')"
          @click="sidebarOpen = !sidebarOpen"
        >
          <span /><span /><span />
        </button>
        <p class="admin-topbar__crumb">
          <span>{{ t('admin.shellTitle') }}</span>
          <span class="admin-topbar__sep" aria-hidden="true">/</span>
          <strong>{{ currentLabel }}</strong>
        </p>
        <!-- <RouterLink to="/" class="admin-back-top">
          {{ t('admin.nav.backToSite') }}
          <span aria-hidden="true">↗</span>
        </RouterLink> -->
      </header>
      <div class="admin-content">
        <RouterView />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useGsap } from '@/composables/useGsap'

/**
 * 管理后台布局壳：分组侧边栏 + 吸顶面包屑顶栏 + 内容区。
 * ≤896px 侧边栏折叠为左侧抽屉；访问保证仍由父级路由 requiresPermission 完成。
 */
const { t } = useI18n()
const route = useRoute()
const auth = useAuthStore()
const { create, reduceMotion } = useGsap()

const sidebarOpen = ref(false)

const ICONS: Record<string, string> = {
  users:
    'M16 19v-1.6a3.4 3.4 0 0 0-3.4-3.4H6.4A3.4 3.4 0 0 0 3 17.4V19M9.5 10.6a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6ZM20.5 19v-1.6a3.4 3.4 0 0 0-2.5-3.3M15.6 4.2a3.3 3.3 0 0 1 0 6.4',
  bans: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM6 6l12 12',
  notifications: 'M4 5.5h16v11H8l-4 3v-14ZM8 9.5h8M8 12.5h5',
  sent: 'M20.2 4 3.6 10.4l6 2.3 2.1 6L20.2 4ZM9.6 12.7 20.2 4',
  audit: 'M7 3.8h7l4 4v12.4H7V3.8ZM14 3.8v4h4M10 12h5M10 15.4h5',
  security: 'M12 3.5 4.8 6.3v4.9c0 4 3 7.4 7.2 9.1 4.2-1.7 7.2-5.1 7.2-9.1V6.3L12 3.5ZM12 8.4v5.2M12 16.3v.3',
  tickets: 'M4 13.5 6.3 5h11.4L20 13.5v5.7H4v-5.7ZM4 13.5h4.8l1 2h4.4l1-2H20',
  stats: 'M5 19V11M12 19V5M19 19v-8M3.5 19h17',
}

const navGroups = computed(() => [
  {
    key: 'manage',
    label: t('admin.nav.groups.manage'),
    items: [
      { to: '/admin/users', label: t('admin.nav.users'), icon: ICONS.users },
      { to: '/admin/bans', label: t('admin.nav.bans'), icon: ICONS.bans },
    ],
  },
  {
    key: 'security',
    label: t('admin.nav.groups.security'),
    items: [
      { to: '/admin/security', label: t('admin.nav.security'), icon: ICONS.security },
      { to: '/admin/audit', label: t('admin.nav.audit'), icon: ICONS.audit },
    ],
  },
  {
    key: 'communications',
    label: t('admin.nav.groups.communications'),
    items: [
      { to: '/admin/notifications', label: t('admin.nav.notifications'), icon: ICONS.notifications },
      {
        to: '/admin/notifications/sent',
        label: t('admin.nav.sentNotifications'),
        icon: ICONS.sent,
      },
    ],
  },
  {
    key: 'tickets',
    label: t('admin.nav.groups.tickets'),
    items: [
      { to: '/tickets/manage', label: t('admin.nav.ticketQueue'), icon: ICONS.tickets },
      { to: '/admin/tickets/stats', label: t('admin.nav.ticketStats'), icon: ICONS.stats },
    ],
  },
])

const allNavItems = computed(() => navGroups.value.flatMap((group) => group.items))
const operatorInitial = computed(() => (auth.me?.username ?? '?').charAt(0).toUpperCase())
const currentLabel = computed(() => {
  const match = allNavItems.value.find((item) => isActive(item.to))
  return match?.label ?? t('admin.shellTitle')
})

function isActive(to: string) {
  // 用户详情页归属「用户」高亮
  if (to === '/admin/users' && route.name === 'AdminUserDetail') return true
  return route.path === to
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && sidebarOpen.value) sidebarOpen.value = false
}

watch(
  () => route.fullPath,
  () => {
    sidebarOpen.value = false
  },
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})

create((g) => {
  if (reduceMotion()) return
  g.from('.admin-sidebar', { autoAlpha: 0, x: -16, duration: 0.5, ease: 'power3.out' })
  g.from('.admin-topbar', { autoAlpha: 0, y: -8, duration: 0.4, ease: 'power3.out' })
  g.from('.admin-content', { autoAlpha: 0, y: 14, duration: 0.5, ease: 'power3.out', delay: 0.08 })
})
</script>

<style>
@import '@/components/admin/admin-ui.css';
</style>

<style scoped>
.admin-shell {
  display: grid;
  grid-template-columns: 15rem minmax(0, 1fr);
  min-height: 100dvh;
  background:
    radial-gradient(1100px 320px at 60% -140px, var(--admin-accent-soft), transparent 72%),
    var(--admin-canvas);
}

/* ---------- 侧边栏 ---------- */
.admin-sidebar {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  height: 100dvh;
  padding: 1.15rem 0.9rem 1rem;
  overflow-y: auto;
  border-right: 1px solid var(--admin-line);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--admin-accent) 7%, var(--admin-canvas)),
    var(--admin-canvas) 38%
  );
  scrollbar-width: thin;
}

.admin-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 4px;
  border-radius: 10px;
  color: inherit;
  text-decoration: none;
}

.admin-brand:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--admin-accent));
  outline-offset: 3px;
}

.admin-brand__mark {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  border: 1px solid var(--admin-accent-strong);
  border-radius: 11px;
  background: var(--admin-accent-soft);
  color: var(--admin-accent-ink);
}

.admin-brand__copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.admin-brand__eyebrow {
  color: var(--admin-muted);
  font: 600 9.5px/1.4 var(--admin-mono);
  letter-spacing: 0.12em;
  white-space: nowrap;
}

.admin-brand__title {
  color: var(--admin-ink);
  font-size: 15px;
  font-weight: 660;
  letter-spacing: -0.01em;
  line-height: 1.35;
}

.admin-identity {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border: 1px solid var(--admin-line);
  border-radius: 11px;
  background: color-mix(in srgb, var(--admin-surface) 72%, transparent);
  color: inherit;
  text-decoration: none;
  transition:
    border-color 150ms ease,
    background-color 150ms ease;
}

.admin-identity:hover {
  border-color: var(--admin-accent-strong);
  background: var(--admin-accent-soft);
}

.admin-identity:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--admin-accent));
  outline-offset: 2px;
}

.admin-identity__avatar {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--admin-accent);
  color: var(--admin-on-accent);
  font-size: 13px;
  font-weight: 680;
}

.admin-identity__meta {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
}

.admin-identity__meta small {
  color: var(--admin-muted);
  font-size: 10.5px;
  line-height: 1.4;
}

.admin-identity__meta strong {
  overflow: hidden;
  color: var(--admin-ink);
  font-size: 13px;
  font-weight: 620;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.admin-identity > svg {
  flex: 0 0 auto;
  color: var(--admin-muted);
}

.admin-nav {
  display: flex;
  flex-direction: column;
  gap: 15px;
  margin-top: 1px;
}

.admin-nav-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.admin-nav-label {
  margin: 0 0 5px 10px;
  color: color-mix(in srgb, var(--admin-muted) 86%, transparent);
  font: 600 10.5px/1.4 var(--admin-mono);
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.admin-nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 38px;
  padding: 0 10px;
  border-radius: 8px;
  color: var(--admin-muted);
  font-size: 13.5px;
  font-weight: 520;
  text-decoration: none;
  transition:
    color 140ms ease,
    background-color 140ms ease;
}

.admin-nav-item svg {
  flex: 0 0 auto;
  width: 17px;
  height: 17px;
  opacity: 0.82;
}

.admin-nav-item:hover {
  background: color-mix(in srgb, var(--admin-ink) 5%, transparent);
  color: var(--admin-ink);
}

.admin-nav-item.active {
  background: var(--admin-accent-soft);
  box-shadow: inset 0 0 0 1px var(--admin-accent-strong);
  color: var(--admin-ink);
  font-weight: 600;
}

.admin-nav-item.active::before {
  position: absolute;
  top: 9px;
  bottom: 9px;
  left: 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--admin-accent);
  content: '';
}

.admin-nav-item.active svg {
  color: var(--admin-accent-ink);
  opacity: 1;
}

.admin-nav-item:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--admin-accent));
  outline-offset: 2px;
}

.admin-side-foot {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--admin-line);
}

.admin-back {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 0 8px;
  border-radius: 8px;
  color: var(--admin-muted);
  font-size: 13px;
  text-decoration: none;
  transition:
    color 140ms ease,
    background-color 140ms ease;
}

.admin-back:hover {
  background: var(--admin-surface-soft);
  color: var(--admin-ink);
}

.admin-back:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--admin-accent));
  outline-offset: 2px;
}

/* ---------- 主区 ---------- */
.admin-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 100dvh;
}

.admin-topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 54px;
  padding: 0 clamp(1.1rem, 2.6vw, 2.4rem);
  border-bottom: 1px solid var(--admin-line);
  background: color-mix(in srgb, var(--admin-canvas) 84%, transparent);
  backdrop-filter: blur(12px);
}

.admin-topbar__crumb {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin: 0;
  color: var(--admin-muted);
  font-size: 13px;
  line-height: 1.4;
}

.admin-topbar__crumb > span:first-child {
  white-space: nowrap;
}

.admin-topbar__sep {
  opacity: 0.45;
}

.admin-topbar__crumb strong {
  overflow: hidden;
  color: var(--admin-ink);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.admin-back-top {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: 0 0 auto;
  margin-left: auto;
  color: var(--admin-muted);
  font-size: 12.5px;
  text-decoration: none;
  white-space: nowrap;
  transition: color 140ms ease;
}

.admin-back-top:hover {
  color: var(--admin-accent-ink);
}

.admin-back-top:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--admin-accent));
  outline-offset: 3px;
  border-radius: 4px;
}

.admin-burger {
  display: none;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 5px;
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1px solid var(--admin-line);
  border-radius: 9px;
  background: transparent;
  cursor: pointer;
  transition: border-color 140ms ease;
}

.admin-burger:hover {
  border-color: var(--admin-accent);
}

.admin-burger span {
  width: 18px;
  height: 2px;
  border-radius: 1px;
  background: var(--admin-ink);
}

.admin-burger:focus-visible {
  outline: 2px solid var(--focus-ring-color, var(--admin-accent));
  outline-offset: 2px;
}

.admin-content {
  flex: 1;
  width: 100%;
  max-width: 1500px;
  min-width: 0;
  margin: 0 auto;
  padding: clamp(1.2rem, 2.4vw, 2.1rem) clamp(1.1rem, 2.6vw, 2.4rem) 3.2rem;
}

.admin-scrim {
  display: none;
}

/* ---------- 移动端：左侧抽屉 ---------- */
@media (max-width: 896px) {
  .admin-shell {
    grid-template-columns: minmax(0, 1fr);
  }

  .admin-sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    width: min(17rem, 82vw);
    transform: translateX(-104%);
    transition: transform 0.22s ease;
    box-shadow: 0 0 48px rgb(0 0 0 / 0.34);
  }

  .admin-sidebar.open {
    transform: translateX(0);
  }

  .admin-scrim {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 25;
    background: rgb(0 0 0 / 0.5);
  }

  .admin-burger {
    display: flex;
  }

  .admin-topbar {
    padding: 0 1rem;
  }

  .admin-content {
    padding: 1.05rem 1rem 2.4rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .admin-sidebar {
    transition: none;
  }
}
</style>
