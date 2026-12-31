// src/router/index.ts
import { createRouter, createWebHistory } from 'vue-router'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useAuthorizationStore } from '@/stores/authorization'
import { ADMIN_ACCESS_PERMISSION } from '@/types/nexus'
import { TICKET_HANDLER_ROLES } from '@/lib/tickets'
// 首页静态导入：与导航栏/页脚同帧渲染，消除懒加载导致的二次请求白屏等待
import Home from '../views/Home.vue'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: Home,

    meta: {
      og: {
        title: 'LuminolCraft 服务器 - 加入我们的冒险',
        description: 'LuminolCraft 是 LuminolMC 附属的 Minecraft 服务器，拥有综合生存与纯净生存两个子服，管理活跃，欢迎加入我们!',
        image: {
          url: 'https://img.luminolcraft.com/images/c25a955166388e1257c23d01c78a62e6.webp',
          width: 1200,
          height: 630,
          alt: 'LuminolCraft 服务器游戏截图'
        }
      }
    }
  },
  {
    path: '/SimpleRules',
    name: 'SimpleRules',
    component: () => import('../views/SimpleRules.vue'),
    meta: {
      og: {
        title: 'LuminolCraft 服务器规则(简洁版)',
        description: 'LuminolCraft 服务器的简洁规则说明，确保游戏环境公平和谐，包含行为准则与生存规则。',
        image: {
          url: 'https://img.luminolcraft.com/images/c25a955166388e1257c23d01c78a62e6.webp',
          width: 1200,
          height: 630,
          alt: 'LuminolCraft 服务器规则说明'
        }
      }
    }
  },
  {
    path: '/Support',
    name: 'support',
    component: () => import('../views/Support.vue'),
    meta: {
      og: {
        title: '支持我们 - LuminolCraft 服务器',
        description: '通过捐赠和支持帮助 LuminolCraft 服务器维持运营，解锁更多游戏福利与活动，感谢您的贡献！',
        image: {
          url: 'https://img.luminolcraft.com/images/c25a955166388e1257c23d01c78a62e6.webp',
          width: 1200,
          height: 630,
          alt: 'LuminolCraft 服务器支持页面'
        }
      }
    }
  },
  {
    // Luminol 聊天页：与全局悬浮弹窗共用 AI 链路，区别是整页沉浸式对话
    path: '/Luminol',
    name: 'luminol',
    component: () => import('../views/LuminolChat.vue'),
    meta: {
      title: 'Luminol - LuminolCraft 社区助手',
      description: '和 LuminolCraft 社区的 Luminol 聊聊：进服流程、服务器规则、常用指令、最近公告。',
      og: {
        title: 'Luminol - LuminolCraft 社区助手',
        description: '和 LuminolCraft 社区的 Luminol 聊聊：进服流程、服务器规则、常用指令、最近公告。',
        image: {
          url: 'https://img.luminolcraft.com/images/c25a955166388e1257c23d01c78a62e6.webp',
          width: 1200,
          height: 630,
          alt: 'LuminolCraft 社区助手 Luminol'
        }
      }
    }
  },
  {
    path: '/news',
    name: 'news',
    alias: ['/News'],
    component: () => import('../views/News.vue'),
    meta: {
      og: {
        title: 'LuminolCraft 服务器 - 最新新闻与公告',
        description: '了解 LuminolCraft 服务器的最新动态、活动和更新，第一时间获取游戏内重要信息。',
        image: {
          url: 'https://img.luminolcraft.com/images/c25a955166388e1257c23d01c78a62e6.webp',
          width: 1200,
          height: 630,
          alt: 'LuminolCraft 服务器新闻公告'
        }
      }
    }
  },
  {
    path: '/NewsDetail',
    name: 'newsdetail',
    component: () => import('../views/NewsDetail.vue'),
    meta: {
      og: {
        title: 'LuminolCraft 服务器 - 最新新闻与公告',
        description: '了解 LuminolCraft 服务器的最新动态、活动和更新，第一时间获取游戏内重要信息。',
        image: {
          url: 'https://img.luminolcraft.com/images/c25a955166388e1257c23d01c78a62e6.webp',
          width: 1200,
          height: 630,
          alt: 'LuminolCraft 服务器新闻公告'
        }
      }
    },
    props: (route: RouteLocationNormalizedLoaded) => ({ id: route.query.id }),
    alias: ['/news-detail', '/news-detail.html', '/NewsDetail.html']
  },
  {
    // 归档时间线：静态段必须排在 /news/:slug 之前，否则 archive 会被当成 slug
    path: '/news/archive',
    name: 'news-archive',
    component: () => import('../views/NewsArchive.vue'),
    meta: {
      og: {
        title: 'LuminolCraft 服务器 - 新闻归档',
        description: '按月份浏览 LuminolCraft 的全部新闻与公告。',
        image: {
          url: 'https://img.luminolcraft.com/images/c25a955166388e1257c23d01c78a62e6.webp',
          width: 1200,
          height: 630,
          alt: 'LuminolCraft 新闻归档'
        }
      }
    }
  },
  {
    // 详情页永久链接：slug 由服务端生成，发布后只读
    path: '/news/:slug',
    name: 'news-detail',
    component: () => import('../views/NewsDetail.vue'),
    meta: {
      og: {
        title: 'LuminolCraft 服务器 - 最新新闻与公告',
        description: '了解 LuminolCraft 服务器的最新动态、活动和更新，第一时间获取游戏内重要信息。',
        image: {
          url: 'https://img.luminolcraft.com/images/c25a955166388e1257c23d01c78a62e6.webp',
          width: 1200,
          height: 630,
          alt: 'LuminolCraft 服务器新闻公告'
        }
      }
    }
  },
  {
    path: '/Archive',
    name: 'Archive',
    component: () => import('../views/Archive.vue'),
    meta: {
      og: {
        title: 'LuminolCraft 服务器监控',
        description: '实时监控 LuminolCraft 服务器的状态、玩家数量与性能指标，确保游戏体验流畅稳定。',
        image: {
          url: 'https://img.luminolcraft.com/images/c25a955166388e1257c23d01c78a62e6.webp',
          width: 1200,
          height: 630,
          alt: 'LuminolCraft 服务器监控面板'
        }
      }
    }
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue'),
    meta: { hideChrome: true, anonOnly: true }
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('../views/Register.vue'),
    meta: { hideChrome: true, anonOnly: true }
  },
  {
    path: '/forgot-password',
    name: 'ForgotPassword',
    component: () => import('../views/ForgotPassword.vue'),
    meta: { hideChrome: true, anonOnly: true }
  },
  {
    path: '/reset-password',
    name: 'ResetPassword',
    component: () => import('../views/ResetPassword.vue'),
    // 不设 anonOnly：重置凭证是邮件里的 token，与浏览器会话无关——
    // 已登录其他账号时打开重置链接也必须能进表单（否则流程被守卫拦死）
    meta: { hideChrome: true }
  },
  {
    path: '/verify-email',
    name: 'VerifyEmail',
    component: () => import('../views/VerifyEmail.vue'),
    meta: { hideChrome: true }
  },
  {
    // QQ 关联失败落地页：后端 Better Auth genericOAuth 302 到 /auth/link-error?error=<code>
    path: '/auth/link-error',
    name: 'AuthLinkError',
    component: () => import('../views/auth/LinkAccountError.vue'),
    meta: { hideChrome: true }
  },
  {
    path: '/notifications',
    name: 'Notifications',
    component: () => import('../views/NotificationsView.vue'),
    meta: {
      requiresAuth: true,
      og: {
        title: '通知中心 - LuminolCraft 服务器',
        description: '查看站内公告与提醒，掌握服务器最新动态。'
      }
    }
  },
  // ---------- 用户中心（侧边栏布局壳） ----------
  {
    path: '/settings',
    component: () => import('../components/settings/SettingsLayout.vue'),
    redirect: { name: 'SettingsProfile' },
    meta: { requiresAuth: true },
    children: [
      {
        path: 'profile',
        name: 'SettingsProfile',
        component: () => import('../views/settings/ProfileView.vue'),
        meta: {
          og: { title: '个人资料 - LuminolCraft 服务器', description: '管理你的公开身份与账号信息。' }
        }
      },
      {
        path: 'minecraft',
        name: 'SettingsMinecraft',
        component: () => import('../views/settings/MinecraftView.vue'),
        meta: {
          og: { title: 'Minecraft 绑定 - LuminolCraft 服务器', description: '绑定你的游戏身份。' }
        }
      },
      {
        path: 'security',
        name: 'AccountSecurity',
        component: () => import('../views/AccountSecurity.vue'),
        meta: {
          og: { title: '账号与安全 - LuminolCraft 服务器', description: '查看并管理你的登录设备与会话。' }
        }
      }
    ]
  },
  // ---------- 举报（玩家侧 + 社区管理） ----------
  {
    path: '/report',
    name: 'ReportCreate',
    component: () => import('../views/reports/ReportCreateView.vue'),
    meta: {
      requiresAuth: true,
      hideAiAssistant: true,
      nativeCursor: true,
      og: {
        title: '举报违规 - LuminolCraft',
        description: '写清举报对象与经过，上传截图或补充外链，提交后可在「我的举报」查看处理进度。',
      },
    },
  },
  {
    path: '/me/reports',
    name: 'MyReports',
    component: () => import('../views/reports/MyReportsView.vue'),
    meta: {
      requiresAuth: true,
      hideAiAssistant: true,
      nativeCursor: true,
      og: {
        title: '我的举报记录 - LuminolCraft',
        description: '查看自己提交过的举报记录：处理进度、证据附件与管理组的答复。',
      },
    },
  },
  {
    // 独立于 /admin 布局：staff 可访问举报队列，但不能因此进入整个管理后台。
    path: '/community/reports',
    name: 'CommunityReports',
    component: () => import('../views/reports/CommunityReportsView.vue'),
    meta: {
      requiresAuth: true,
      requiresRoles: ['staff', 'admin', 'owner'],
      hideAiAssistant: true,
      nativeCursor: true,
      og: {
        title: '举报值班台 - LuminolCraft',
        description: '社区举报值班台：筛选队列、阅读案卷与证据、记录协管意见，管理组可执行封禁或驳回。',
      },
    },
  },
  // ---------- 管理后台（独立控制台布局壳，沉浸式无站点导航） ----------
  {
    path: '/admin',
    component: () => import('../components/admin/AdminLayout.vue'),
    redirect: { name: 'AdminUsers' },
    meta: {
      requiresAuth: true,
      requiresPermission: ADMIN_ACCESS_PERMISSION,
      hideChrome: true
    },
    children: [
      {
        path: 'users',
        name: 'AdminUsers',
        component: () => import('../views/admin/UsersView.vue'),
        meta: { og: { title: '用户管理 - LuminolCraft', description: '管理站内用户与角色。' } }
      },
      {
        path: 'users/:id',
        name: 'AdminUserDetail',
        component: () => import('../views/admin/UserDetail.vue'),
        meta: { og: { title: '用户详情 - LuminolCraft', description: '查看用户资料、角色与 Minecraft 账号。' } }
      },
      {
        path: 'notifications',
        name: 'AdminNotifications',
        component: () => import('../views/admin/NotificationComposeView.vue'),
        meta: { og: { title: '发布通知 - LuminolCraft', description: '向全员或指定用户发送站内公告与警示。' } }
      },
      {
        path: 'notifications/sent',
        name: 'AdminSentNotifications',
        component: () => import('../views/admin/SentNotificationsView.vue'),
        meta: { og: { title: '已发公告 - LuminolCraft', description: '查看并删除已发布的站内公告。' } }
      },
      {
        path: 'bans',
        name: 'AdminBans',
        component: () => import('../views/admin/BansView.vue'),
        meta: { og: { title: '封禁管理 - LuminolCraft', description: '查看、修改与撤销站内封禁。' } }
      },
      {
        path: 'audit',
        name: 'AdminAudit',
        component: () => import('../views/admin/AuditView.vue'),
        meta: { og: { title: '审计日志 - LuminolCraft', description: '追踪站内敏感操作。' } }
      },
      {
        path: 'security',
        name: 'AdminSecurity',
        component: () => import('../views/admin/SecurityView.vue'),
        meta: { og: { title: '安全事件 - LuminolCraft', description: '查看认证预警并复核临时来源隔离与账号冻结。' } }
      },
      {
        path: 'tickets/stats',
        name: 'AdminTicketStats',
        component: () => import('../views/admin/TicketStatsView.vue'),
        meta: { og: { title: '工单统计 - LuminolCraft', description: '查看工单的匿名月度统计。' } }
      }
    ]
  },
  // Three.js 头图对照页（临时，不进导航；选定后删除本路由与 src/components/hero-lab3d）
  {
    path: '/lab/hero3d',
    name: 'HeroLab3D',
    component: () => import('../views/HeroLab3D.vue'),
    meta: { title: 'Three.js 头图示例 - LuminolCraft', description: 'Three.js 头图的三个方向。' }
  },
  // 浅色头图对照页（临时，不进导航；选定后删除本路由与 src/components/hero-lab）
  {
    path: '/lab/hero',
    name: 'HeroLab',
    component: () => import('../views/HeroLab.vue'),
    meta: { title: '浅色头图示例 - LuminolCraft', description: '浅色主题头图的三个方向。' }
  },
  {
    // 工单中心：沿用已确认的最终版式，三个场景在站内完整页面中切换。
    path: '/tickets',
    name: 'Tickets',
    component: () => import('../views/TicketsView.vue'),
    meta: {
      title: '工单中心 - LuminolCraft',
      description: '查看我的工单、跟进处理进度与提交支持请求。',
      requiresAuth: true,
      hideAiAssistant: true,
      nativeCursor: true
    }
  },
  {
    path: '/tickets/manage',
    name: 'TicketManage',
    component: () => import('../views/TicketsView.vue'),
    meta: { title: '工单处理队列 - LuminolCraft', description: '查看当前负责组的工单并跟进处理。', requiresAuth: true, requiresRoles: ['admin', 'owner', 'ticket_vanilla', 'ticket_lobby', 'ticket_synthesis', 'ticket_website'], hideAiAssistant: true, nativeCursor: true }
  },
  {
    path: '/tickets/manage/:id',
    name: 'TicketManageDetail',
    component: () => import('../views/TicketsView.vue'),
    meta: { title: '处理工单 - LuminolCraft', requiresAuth: true, requiresRoles: ['admin', 'owner', 'ticket_vanilla', 'ticket_lobby', 'ticket_synthesis', 'ticket_website'], hideAiAssistant: true, nativeCursor: true }
  },
  {
    path: '/tickets/:id',
    name: 'TicketDetail',
    component: () => import('../views/TicketsView.vue'),
    meta: { title: '工单详情 - LuminolCraft', requiresAuth: true, hideAiAssistant: true, nativeCursor: true }
  },
  // 403 视图：独立于 /admin 布局，不带 requiresPermission，避免守卫循环
  {
    path: '/admin/forbidden',
    name: 'AdminForbidden',
    component: () => import('../views/admin/ForbiddenView.vue'),
    meta: { requiresAuth: true, hideChrome: true }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('../views/NotFound.vue'),
    meta: {
      title: '找不到页面喵qwq - LuminolCraft',
      description: '访问不到页面喵~。'
    }
  }

]



const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  // 换页首帧前完成定位：直接返回结果，不再 setTimeout 抖一拍。
  // 后退/前进恢复 savedPosition、hash 平滑滚动，其余前进导航 instant 置顶。
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return { ...savedPosition, behavior: 'instant' }
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return { left: 0, top: 0, behavior: 'instant' }
  }
})

// ---------- 登录态守卫 ----------
// 登录态 Source of Truth 是服务端 Better Auth Session（get-session + GET /me），store 只是 UI 缓存。
// 公开路由绝不阻塞导航：initialize 后台静默执行（导航栏等 UI 会在就绪后自动更新），
// 否则初始化慢时会卡住整个导航，导致 router-view 迟迟不渲染（首屏只剩导航栏/页脚）。
// 仅受保护路由必须先确认登录态。
router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.initialized) {
    if (to.meta.requiresAuth || to.meta.anonOnly) {
      // 受保护路由与仅未登录页（登录/注册等）都必须先确认真实登录态；
      // 仅未登录页等待是可接受的（独立页无首屏压力），否则已登录用户刷新登录页会闪现表单。
      try {
        await auth.initialize()
      } catch {
        /* 网络/服务端异常：不清登录态、放行，由页面内部自行处理 */
      }
    } else {
      auth.initialize().catch(() => {})
    }
  }
  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  // 已登录用户访问登录/注册等仅未登录页 → 重定向回首页（含另一标签页登录后刷新的场景）
  if (to.meta.anonOnly && auth.isAuthenticated) {
    return { path: '/' }
  }

  // 工单处理人员（admin/owner/ticket_*）访问 /tickets 时默认进入处理队列，
  // 避免“我的工单”只显示本人、管理员误以为新工单没有落库；
  // 需要查看本人提交记录时显式访问 /tickets?mine=1（处理队列页提供入口）。
  if (to.name === 'Tickets' && auth.isAuthenticated && to.query.mine !== '1') {
    const authz = useAuthorizationStore()
    if (!authz.loaded) {
      await authz.fetchAuthorization()
      if (!authz.loaded) {
        await new Promise((resolve) => setTimeout(resolve, 300))
        await authz.fetchAuthorization()
      }
    }
    if (authz.hasAnyRole(TICKET_HANDLER_ROLES)) {
      return { name: 'TicketManage' }
    }
  }

  // ---------- 权限守卫（仅前端体验优化，真实裁决永远在后端 API） ----------
  // 角色型守卫独立于 /admin 权限门禁：staff 可进入社区队列，但不会获得 admin:access。
  const requiredRoles = to.meta.requiresRoles as string[] | undefined
  if (requiredRoles?.length) {
    const authz = useAuthorizationStore()
    if (!authz.loaded) {
      await authz.fetchAuthorization()
      if (!authz.loaded) {
        await new Promise((resolve) => setTimeout(resolve, 300))
        await authz.fetchAuthorization()
      }
    }
    if (!authz.hasAnyRole(requiredRoles)) {
      return { path: '/admin/forbidden', query: { from: to.fullPath } }
    }
  }

  // authorization 未就绪时拉取；网络失败（store 保持 loaded=false）隔 300ms 重试一次；
  // 仍失败或无权限 → 403 视图，不踢回登录。
  const requiredPermission = to.meta.requiresPermission as string | undefined
  if (requiredPermission) {
    const authz = useAuthorizationStore()
    if (!authz.loaded) {
      await authz.fetchAuthorization()
      if (!authz.loaded) {
        await new Promise((resolve) => setTimeout(resolve, 300))
        await authz.fetchAuthorization()
      }
    }
    if (
      requiredPermission === ADMIN_ACCESS_PERMISSION
        ? !authz.hasAnyRole(['admin', 'owner']) // 管理后台 = 角色判定（后端 RBAC 权限键无 admin:access）
        : !authz.hasPermission(requiredPermission)
    ) {
      return { path: '/admin/forbidden', query: { from: to.fullPath } }
    }
  }
})

export default router
