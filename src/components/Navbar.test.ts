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

describe('Navbar drawer navigation', () => {
  it('guests get the 5 public entries and the theme toggle, but no account section', () => {
    const wrapper = mountNavbar()
    const drawer = wrapper.find('#side-nav')

    expect(drawer.exists()).toBe(true)
    expect(drawer.attributes('role')).toBe('dialog')
    expect(drawer.attributes('aria-modal')).toBe('true')

    const text = drawer.text()
    expect(text).toContain('首页')
    expect(text).toContain('服务器规则')
    expect(text).toContain('支持我们')
    expect(text).toContain('新闻')
    expect(text).toContain('社区助手')

    // 未登录不渲染身份卡 / 账户组 / 退出
    expect(drawer.find('.side-nav__id').exists()).toBe(false)
    expect(drawer.find('.side-nav__account').exists()).toBe(false)
    expect(text).not.toContain('通知中心')
    expect(text).not.toContain('工单')
    expect(text).not.toContain('退出')

    // 主题切换在抽屉底部（顶栏那份在 ≤896 由 CSS 隐藏）
    expect(drawer.find('.side-nav__toggles').exists()).toBe(true)
  })

  it('guests have no desktop drawer trigger', () => {
    const wrapper = mountNavbar()
    expect(wrapper.find('.nav-drawer-trigger').exists()).toBe(false)
  })

  it('guests keep the top-bar TocToggles (desktop guest has no drawer entry)', () => {
    const wrapper = mountNavbar()
    const actions = wrapper.find('.nav-actions')
    expect(actions.find('.nav-login-btn').exists()).toBe(true)
    expect(actions.html()).toContain('toc-toggles-stub')
  })

  it('signed-in users get the drawer trigger, identity card and account groups without a duplicate profile row', () => {
    authState.isAuthenticated = true
    authState.me = { username: 'player' }
    authorizationState.canManageReports = true

    const wrapper = mountNavbar()
    const drawer = wrapper.find('#side-nav')

    expect(wrapper.find('.nav-drawer-trigger').exists()).toBe(true)
    expect(drawer.find('.side-nav__id').exists()).toBe(true)
    expect(drawer.find('.side-nav__account').exists()).toBe(true)

    const text = drawer.text()
    expect(text).toContain('通知中心')
    expect(text).toContain('Minecraft')
    expect(text).toContain('账号与安全')
    expect(text).toContain('举报')
    expect(text).toContain('我的举报')
    expect(text).toContain('退出')
    // 身份卡已覆盖个人资料，列表里不再有独立的「个人资料」行
    expect(text).not.toContain('个人资料')
  })

  it('admin console entry only shows for admin console roles', () => {
    authState.isAuthenticated = true
    authState.me = { username: 'player' }

    authorizationState.roles = ['admin']
    expect(mountNavbar().find('#side-nav').text()).toContain('管理后台')

    authorizationState.roles = ['user']
    expect(mountNavbar().find('#side-nav').text()).not.toContain('管理后台')
  })

  it('renders the notification bell before the user link in .nav-actions', () => {
    authState.isAuthenticated = true
    authState.me = { username: 'player' }

    const actions = mountNavbar().find('.nav-actions')
    const html = actions.html()
    const bellIndex = html.indexOf('notification-bell-stub')
    const userIndex = html.indexOf('nav-user')

    expect(bellIndex).toBeGreaterThan(-1)
    expect(userIndex).toBeGreaterThan(-1)
    expect(bellIndex).toBeLessThan(userIndex)
  })
})
