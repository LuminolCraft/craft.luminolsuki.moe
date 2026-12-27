import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import Navbar from './Navbar.vue'
import zh from '@/i18n/locales/zh'

const { authState, authorizationState, pushMock } = vi.hoisted(() => ({
  authState: { isAuthenticated: false, me: null as { username: string } | null },
  authorizationState: { canManageReports: false, roles: [] as string[] },
  pushMock: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    ...authState,
    signOut: vi.fn(),
  }),
}))

vi.mock('@/stores/authorization', () => ({
  ADMIN_CONSOLE_ROLES: ['admin', 'owner'],
  useAuthorizationStore: () => ({
    canManageReports: () => authorizationState.canManageReports,
    hasAnyRole: (roles: string[]) => roles.some((role) => authorizationState.roles.includes(role)),
  }),
}))

vi.mock('@/composables/useSelfMinecraftName', () => ({
  useSelfMinecraftName: () => 'Player_1',
}))

vi.mock('@/composables/useGsap', () => ({
  useGsap: () => ({ create: () => {}, reduceMotion: () => true }),
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/', fullPath: '/' }),
  useRouter: () => ({ currentRoute: { value: { path: '/', fullPath: '/' } }, push: pushMock }),
}))

const i18n = createI18n({ legacy: false, locale: 'zh', messages: { zh } })

const RouterLinkStub = { props: ['to'], template: '<a><slot /></a>' }

function mountNavbar() {
  return mount(Navbar, {
    global: {
      plugins: [i18n],
      components: { RouterLink: RouterLinkStub },
      stubs: { UserAvatar: true, NotificationBell: true, TocToggles: true },
    },
  })
}

afterEach(() => {
  authState.isAuthenticated = false
  authState.me = null
  authorizationState.canManageReports = false
  authorizationState.roles = []
  pushMock.mockReset()
})

describe('Navbar community report links', () => {
  it('signed-in players see report links; staff additionally sees the queue', () => {
    authState.isAuthenticated = true
    authState.me = { username: 'reviewer' }
    authorizationState.canManageReports = true
    authorizationState.roles = ['staff']

    const wrapper = mountNavbar()

    expect(wrapper.text()).toContain('举报')
    expect(wrapper.text()).toContain('我的举报')
    expect(wrapper.text()).toContain('社区管理')
  })

  it('ordinary signed-in users do not see the community queue link', () => {
    authState.isAuthenticated = true
    authState.me = { username: 'player' }

    const wrapper = mountNavbar()

    expect(wrapper.text()).toContain('举报')
    expect(wrapper.text()).toContain('我的举报')
    expect(wrapper.text()).not.toContain('社区管理')
  })
})
