# AGENTS.md — LuminolCraft 前端（craft.luminolsuki.moe）

本文件是给 AI 编码代理看的仓库约束。全部内容对应当前源码，更新于 2026-12-31；基准是当前工作树（HEAD `94e4e65` + 未提交改动，含管理后台改版与安全事件处置台实时化等；未提交部分在文中单独标注）。源码与本文件冲突时以源码为准，并顺手修正本文件。

## 1. 项目定位

- 包名 `luminolcraft-vue`，Vue 3 + TypeScript + Vite 单页应用，是 LuminolCraft Minecraft 服务器的官网。
- 承担：首页、新闻（列表 / 详情 / 归档）、账号与用户中心（`/settings`）、Minecraft 绑定、管理后台（`/admin`，含安全事件处置台 `/admin/security`）、通知（SSE）、社区举报（`/report`、`/me/reports`、`/community/reports`）、工单中心（`/tickets`、`/tickets/manage`、`/tickets/:id`、`/tickets/manage/:id`、`/admin/tickets/stats`）、Luminol 社区助手（`/Luminol`）、中英双语、亮暗双主题。
- 后端是**私有仓库**，对外 API 为同源 `/api/*`。前端只消费 API，不实现鉴权；后端实现细节、内部路径与部署拓扑不得写进本仓库。
- 本仓库是 **PUBLIC 仓库**，见第 3 节保密红线。

## 2. 环境与命令

- Node：`^20.19.0 || >=22.12.0`（`package.json` 的 engines）。包管理器只用 **pnpm**（有 `pnpm-lock.yaml`，不要用 npm/yarn 生成新锁文件）。
- 常用命令：

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | Vite 开发服务器 |
| `pnpm type-check` | `vue-tsc --build` |
| `pnpm lint` | ESLint，**带 `--fix` 且写缓存**，会直接改文件 |
| `pnpm format` | Prettier，只处理 `src/`（`semi: false`、`singleQuote: true`、`printWidth: 100`） |
| `pnpm test:unit -- --run` | Vitest 单次全量 |
| `pnpm exec vitest run <path>` | 只跑指定测试，验证改动优先用这个 |
| `pnpm build` | 完整构建（见下） |
| `pnpm preview` | 预览 `dist/` |
| `pnpm build-only && pnpm check:budget` | 只构建不跑 type-check/sitemap，然后检查首屏 JS 体积预算 |

- `pnpm build` 流程：`prebuild`（`scripts/fetch-ffmpeg-core.mjs`，缺失时下载 ffmpeg wasm 核心）→ `type-check` → `vite build` → `build:shell`（SSR 首屏壳 + `scripts/inject-shell.mjs` 注入）→ `generate-sitemap.ts` → `generate-meta-pages.ts`。所以 **build 失败先跑 `pnpm type-check`**。
- 仓库**没有跑测试的 CI**。唯一 workflow 是按需编译 ffmpeg wasm，不是验证门禁。提交前必须本地验证。
- `vite.config.ts` 的默认浏览器路径可能是维护者本机路径；在别的机器上 dev 打不开浏览器时用 `BROWSER=none pnpm dev` 或自行覆盖。
- 测试用 Vitest 4 + jsdom + `@vue/test-utils`，`vitest.config.ts` 合并 Vite 配置，`exclude: e2e/**`，setup 在 `vitest.setup.ts`。测试文件与源码同目录，命名 `*.test.ts`，自动发现，无需注册。

## 3. 公开仓库红线（最高优先级）

写进本仓库的任何内容（代码、注释、commit message、文档、示例、测试数据）都会公开。**绝对禁止**：

- 任何密钥、secret、token、会话凭证、HMAC 签名、`BETTER_AUTH_SECRET`、OAuth client secret。
- 后端真实域名、内网域名、上游服务私有细节（绑定方式、签名头、上游协议、反代实现方式）。
- Minecraft 服务器真实地址；文档/示例用 `$SERVER_ADDR` 占位。
- 带 token 的 QQ 入群链接（`qun.qq.com` 的 `authKey` / `busi_data` 等）；只放群号或 `/Support` 页面。
- 后端私有仓库路径、私有文档名、内部部署拓扑。

其他公开数据约束：

- 公开封禁视图只展示脱敏字段：用户名 + 头像 / 类型 / 理由 / 状态。`uuid`、账号 id、处罚人、内部命令、到期时间不得出现在公开页面或公开接口渲染中（管理后台 `/admin/bans` 才可看）。
- `.env.*` 里只允许 `VITE_API_BASE_URL` 与 `VITE_SECURITY_WS_URL`。`.env.production` 保持留空（同源 `/api/*` 反代，Cookie 才是第一方）；未配置时 `src/lib/api-base.ts` 自动回退：dev → `http://127.0.0.1:8787`，生产构建 → `window.location.origin`。`VITE_SECURITY_WS_URL` 填安全实时通道的 Worker 源（如 `wss://api.example.com`），因为反代会剥离 `Upgrade` 头；未配置时安全页自动退回 30 秒轮询兜底，不会坏。
- 本地联调必须用 `127.0.0.1` 而不是 `localhost`：Windows 上 `localhost` 先解析到 `::1`，而 wrangler dev 只监听 IPv4，表现为 CORS 失败或数据层静默失败。

## 4. 目录结构

```text
src/
  main.ts / bootstrap.ts / App.vue / shell/   入口、启动与首屏 SSR 壳
  views/                 路由页面（Home、News、Login、admin/、settings/、reports/、auth/…）
  components/            可复用组件，按域分子目录（account/ admin/ ai/ auth/ birthday/ bits/ common/
                         home/ news/ reports/ settings/ tickets/）
  components/bits/       移植/实验性交互组件（保留动画、拖拽、计时逻辑）
  composables/           use* 组合式逻辑
  stores/                Pinia store（auth、authorization、nexus、notifications…）
  lib/                   无 UI 客户端层（api.ts、api-base.ts、auth-client.ts、各业务纯函数）
  router/                路由表与守卫
  i18n/                  vue-i18n，locales/zh.ts（主包）、locales/en.ts（懒加载）
  styles/                全局样式；desktop/ 与 mobile/ 分开；主题 token 在 theme-colors.css
  gsap/                  GSAP 插件注册、配置（plugin-setup.ts 等）
  config/                站点配置（app-config、home-content、team-members、ui-fx…）
  utils/                 sitemap/meta 生成、markdown/news 工具
  types/                 TS 类型（含 nexus 契约类型）
  directives/            自定义指令
  vendor/                第三方垫片/内联代码
```

工单页面落点：`src/views/TicketsView.vue`、`src/views/admin/TicketStatsView.vue`、`src/components/tickets/` 与 `src/lib/tickets.ts`；举报实时客户端在 `src/lib/report-stream.ts`。生产路由均使用真实 API，fixtures 只允许存在于测试文件或明确的 lab 环境，不得被生产页面 import。

安全事件处置台落点：`src/views/admin/SecurityView.vue`（路由 `/admin/security`，仅 admin/owner 可见）、`src/views/admin/security-view.css`、`src/lib/security.ts`、`src/lib/security-view.ts`、`src/composables/useSecurityRealtime.ts`、`src/composables/useSecurityActions.ts`。实时同步走一次性 ticket 直连 Worker 域 WebSocket（信号只表示“有变化”，收到后重新 GET 权威快照；在线时 5 分钟低频对账，断线 30 秒可见轮询，隐藏暂停）。可见文案全部走 i18n；当前密码只存在于处置弹层表单内存，不写 Pinia、URL、存储或日志。

管理后台改版落点（工作树未提交）：`src/components/admin/AdminLayout.vue`（分组侧边栏 + 吸顶面包屑 + 移动抽屉）、`src/components/admin/admin-ui.css`（由 AdminLayout 全局加载，`.admin-shell` 内定义 `--admin-*` 变量与 `.admin-*` 基础组件层）、`src/views/admin/admin-shared.css`（旧后台页的兼容共享类，由各页 scoped `<style>` `@import`）、`src/views/admin/security-view.css` 与 `src/composables/useSecurityActions.ts`（见 §6.3）。相关页面：`UsersView`、`UserDetail`、`BansView`、`AuditView`、`NotificationComposeView`、`SentNotificationsView`、`TicketStatsView`、`SecurityView`。注意 `src/views/admin/UserDetail.vue` **不** `@import` 共享样式，其视觉规则内联在自身 scoped 样式里；`--admin-*` 只在 `AdminLayout` 引入的 `admin-ui.css` 里定义一次，不要在页面内重复声明。

命名约定：组件 PascalCase `.vue`；composable `useXxx.ts`；配置/普通模块 kebab-case `.ts`；CSS 类 kebab-case；TS 类型 PascalCase；常量 UPPER_SNAKE_CASE；`src/views/**` 页面组件允许单词名（ESLint 已对该目录关闭 `vue/multi-word-component-names`）。

## 5. 数据层与认证（最容易踩错）

### 5.1 两套客户端，严格分离

| 路径 | 客户端 | 格式 |
| --- | --- | --- |
| `/api/v1/*` | `src/lib/api.ts` 的 `api` / `apiClient`（axios，`withCredentials: true`，超时 15s） | Nexus 统一 Envelope，拦截器成功拆 `data`，失败抛结构化 `AppError`（`{ code, message, details, requestId }`，网络错误归 `NETWORK_ERROR`） |
| `/api/auth/*` | `src/lib/auth-client.ts`（better-auth Vue client） | Better Auth 原生格式，经 `toAppError()` 归一 |

**不得混用**：`/api/auth/*` 响应不要用 `apiClient` 解析，`/api/v1/*` 也不要走 `authClient`。页面按 `error.code` 分支，不比较 `message` 文案；错误文案通过 i18n key 映射。

### 5.2 认证模型

- 状态载体是后端下发的 **HttpOnly Cookie**；前端 JS **不读、不写、不存任何 token**。Pinia `auth` store 只是 UI 缓存，页面刷新后以服务端为准（`GET /api/v1/me` 初始化）。
- 双令牌静默续期：`api.ts` 只在 401 且 `code === 'AUTH_SESSION_EXPIRED'` 时调用 `refreshSessionTokens()`（single-flight，并发 401 共用同一个 Promise，成功后重放原请求，带 `_retry` 防死循环）。仅当错误 `details.retryable === true` 时等待 120ms 重试一次。**匿名访客的普通 401（如 `UNAUTHORIZED`）绝不能触发 `/auth/refresh`**——曾因此产生刷新风暴。
- `UNAUTH_CODES`（`AUTH_REQUIRED`、`UNAUTHORIZED`、`AUTH_SESSION_EXPIRED`、`AUTH_SESSION_REVOKED`）统一视为未登录并清本地用户态。
- 登出走 `POST /api/v1/auth/logout`。跨标签页登录态同步用 `localStorage` 的 `AUTH_SYNC_KEY`（`nexus-auth-event`）时间戳信号，其他标签页收到 `storage` 事件后重新校验会话。
- **游客身份机制已彻底删除**（2026-12 删除 guest 登录、guest code、自动绑定、i18n 文案等）。不要重新引入 `guestOnly`、`isGuest`、guest API；路由游客例外统一叫 `anonOnly`。仓库里仅剩保留用户名「游客」（防抢注保留词）。
- OAuth（GitHub / QQ 关联）用整页跳转，禁止改成弹窗或自造回调；`sessionStorage` 的 `oauth-provider-label` 记录最近 provider。

## 6. 路由与权限

- 路由集中在 `src/router/index.ts`，`createWebHistory`。
- `Home` 是静态导入（与导航/页脚同帧渲染，刻意不懒加载）；其他页面全部 `() => import()`。
- 路由 `meta` 约定：`og`（按路由 Open Graph：title/description/image/url/type）、`title`/`description`、`requiresAuth`、`requiresPermission`（管理后台用 `ADMIN_ACCESS_PERMISSION` = `admin:access`）、`requiresRoles`（角色集合可见的独立路由，如 `/community/reports` 要求 `staff / admin / owner`）、`anonOnly`（仅未登录可进：登录/注册等，`hideChrome: true`）、`hideChrome`、`hideAiAssistant`、`nativeCursor`。
- `hideAiAssistant` 不只是隐藏 DOM：不允许 AI 的路由首次进入时不能加载 AI chunk，离开后按既有 load+idle 策略恢复。`nativeCursor` 只对声明路由生效：隐藏自绘层并取消 `cursor:none`，离开恢复；不要改全站 `UI_FX.cursor.enabled` 默认值。
- 角色守卫与权限守卫分开：`requiresRoles` 用 `authorization.hasAnyRole()`，`requiresPermission` 走 `hasPermission()`；authorization 未就绪时拉取、失败 300ms 后重试一次，不满足或拿不到结果统一落 `/admin/forbidden?from=fullPath`。`/community/reports` 故意不在 `/admin` 父路由内，避免把 `staff` 权限扩散到整个管理后台。
- **前端守卫只做 UX 与入口可见性，真正鉴权由后端强制执行**。不要在前端伪造权限判断或把权限当安全边界。
- 新增页面记得同步：路由 meta、`generate-sitemap.ts` 的静态路由清单（如适用）、`generate-meta-pages.ts`、i18n 文案。
- 新闻列表状态只存 URL（`page/category/tag/q/important`），刷新与分享可复现；不要改成组件内部 state。

## 6.1 全局 Toast（全站消息提示）

- 唯一实现：Pinia store `src/stores/toast.ts`（`useToastStore`）+ 宿主组件 `src/components/common/ToastHost.vue`，后者在 `App.vue` 根部挂载一次（`<ToastHost />`）。**不要在页面或组件里自建 toast 容器、引入其他 toast 库或直接写固定定位提示**。
- 业务侧只调 `useToastStore()`：
  - 快捷方法：`info(title, description?, duration?)`、`success(...)`、`error(...)`，返回自增 `id`。
  - 通用：`push({ title, description?, variant?, duration?, actionLabel?, onAction? })`。
  - `variant`：`info | success | error`（默认 `info`）；`duration` 毫秒，默认 `4000`，`0` 表示不自动消失、只能手动关闭（例如「继续上次」提示）。
  - 可带单个动作按钮 `actionLabel` + `onAction`，点击后先执行回调再自动移除该条。
  - 队列行为：同屏最多 3 条（`MAX_VISIBLE = 3`），超出挤掉最旧的一条；`remove(id)` 单删，`clear()` 清空。
- 渲染：宿主用 `src/components/bits/SwipeToast.vue`，从右上角导航栏下方滑入/滑出，`aria-live="polite"`；颜色全部映射到主题 CSS 变量（`--card-bg`、`--text-color`、`--primary-color`、`--success-color`、`--error-color`），深浅色自动跟随，**不要在调用方传颜色或写死 hex**。
- 位置与动效：固定在导航栏下方右上（`top: calc(64px + 16px)`，窄屏 `56px + 12px`；新条目在上）——**不要挪回右下**，右下是 AI 悬浮按钮及展开面板，会挡住。卡片从右侧滑入、向右侧滑出，拖拽关闭也是水平方向（向右滑走，向左阻尼回弹）。进度条 3px、从右往左消耗（`transform-origin: right`），颜色按 `variant`：info 紫 / success 绿 / error 红；方向和色差都要保持，不要改回左起或统一颜色。
- 文案走 i18n（调用方传入 `t(...)` 结果），不要硬编码中文/英文；具体业务错误先把 `error.code` 映射成对应文案再提示。
- 测试坑：任何调用 `useToastStore()` 的组件在测试里 mount 时必须装 Pinia（`plugins: [createPinia()]`），否则 setup 直接抛 no active Pinia。
- 参考现有用法：`src/composables/useResumeOnReturn.ts`（`duration: 0` + 动作按钮）、`ChangePassword.vue`、`MinecraftView.vue`、`ReportCreateView.vue`、`admin/AuditView.vue` 等。

## 6.2 其他全局挂载组件与全局行为

全站只应在 `src/App.vue` 根部（以及 `src/bootstrap.ts` 的全局安装）挂载一次，**页面/组件不要重复实现以下能力**：

| 能力 | 位置 | 约定 |
| --- | --- | --- |
| 全局 Toast | `App.vue` `<ToastHost />`（`components/common/ToastHost.vue` + `stores/toast.ts`） | 见 §6.1。认证页（`hideChrome`）也显示 |
| 全局点击火花 | `App.vue` `<ClickSpark fixed />`（`components/bits/ClickSpark.vue`） | 固定画布 + window 级监听，颜色走 `--primary-color`），不要另加点击特效 |
| 导航栏 / 页脚 | `Navbar.vue` 与 `AsyncSection` 延迟加载的 `Footer.vue` | 受 `route.meta.hideChrome` 控制；认证分屏页隐藏；页脚 `trigger="idle"` 异步补入，改页脚只改组件 |
| Cookie 同意条（**注意：未提交 WIP**） | `components/CookieConsentBanner.vue` + `composables/useCookieConsent.ts` | **已提交的 `App.vue`（截至 `5359d40`）并未挂载它**；当前未提交工作树把新版的 `CookieConsentBanner` 挂到了 `App.vue` 根部（`v-if="!route.meta.hideChrome"`，`Teleport to="body"`，新版样式/结构）。这只是工作树 WIP，未进提交，不要把它的 DOM 结构、`hideChrome` 行为当作已定约定；原组件与 `useCookieConsent` 的存储语义（`accepted` → `localStorage.cookie_consent`，`declined` → `sessionStorage.cookie_consent`，清理旧 localStorage declined）在已提交代码里存在 |
| 生日祝福弹窗 | `components/birthday/BirthdayGreeting.vue` | `App.vue` 在 load+idle 且 500ms 无输入/滚动后延迟挂载（8s 上限强制补），`hideChrome` 不弹；`Teleport to="body"`，`role="dialog" aria-modal="true"`；客户端按本地日期比对生日，向后端领年度名额，一年只弹一次。逻辑在 `lib/birthday.ts`，不要改判定或重复弹 |
| 全局 AI 助手弹窗 | `components/ai/AiChatPopover.vue` | 与 `/Luminol` 页共用 `composables/useAiChat.ts` → `lib/ai-chat.ts`，流式请求同源 `/api/v1/ai/chat`，**前端不持有任何密钥**；同为延迟挂载，`hideChrome` 不显示；还可由路由 `hideAiAssistant` 同时禁止加载和渲染；对话状态不放 Pinia（页面级临时状态） |
| 回到站点「继续上次」 | `App.vue` 调用 `composables/useResumeOnReturn.ts` | 仅已登录且离开 ≥30 分钟触发；优先级：未发布草稿 > 最近操作 > 未读通知；用全局 Toast，`duration: 0` + 「继续」按钮，只推一条 |
| 全站微交互（自定义光标 + Magnetic Corner Brackets 角标） | `bootstrap.ts` 的 `app.use(uiFxPlugin)`，实现在 `composables/useUiFx.ts` | **唯一全站开关入口是 `src/config/ui-fx.ts`**：`enabled` / `cursor.enabled` / `frames.enabled`；新组件要加角标框就把类名加进 `frames.selectors` 白名单（别写通配），不要就加 `frames.offSelectors` 或在元素上写 `data-fx="off"`；单页超过 `maxFrames: 120` 丢弃并 warn；自绘光标 `CursorLayer` 的 `z-index: 2147483000` 必须压在所有浮层之上且保持 `pointer-events: none`，不要降回去。个别路由需要原生指针时用路由 meta/html 门禁临时隐藏自绘层并取消 `cursor:none`，不得改全站默认或影响角标；不要在页面里另挂光标/角标逻辑 |
| 全局 Lenis 惯性滚动 | `bootstrap.ts` 创建，经 `gsap.matchMedia` | 仅 `(min-width: 769px) and (pointer: fine)` 且非 `prefers-reduced-motion` 启用；全局 Lenis 会避让内部可滚动容器与 `[data-lenis-scroll]` 元素；内部容器用 `v-lenis-scroll` 指令注册自己的实例；所有实例由**同一个 `gsap.ticker`** 驱动，不要另建 raf/ticker |
| 全局 SEO / 标题 | `App.vue` 的 `useHead` + 路由 `meta.og` / `meta.title` / `meta.description` | 优先级 `meta.og.title` → `meta.title` → `LuminolCraft`；描述回退 `hero.subtitle`；`bootstrap.ts` 另外注入 OG/Twitter/canonical 等 |
| 跨标签页登录同步 | `App.vue` 的 `storage` 监听 `AUTH_SYNC_KEY` | 见 §5.2；登录/登出后按当前路由 `anonOnly` / `requiresAuth` 校正跳转 |
| 旧域名分流 | `src/main.ts` + `src/legacy-notice.ts` | 旧域名只渲染迁移说明、不加载业务 chunk（`bootstrap` 动态 import），不要改回同步 import 或删掉 `data-legacy-host` 守卫 |
| 首屏静态壳接管 | `index.html` `#shell` + `App.vue` 双 rAF 移除 + `src/shell/` | 首屏骨架移除保持零 CLS；改首屏骨架文案/结构要同步 `src/shell/entry.ts` 与注入脚本 |
| 导航 UX | `src/router/navigation-ux.ts`（`App.vue` 安装，unmount 释放） | hover/focus 预取懒加载 chunk、>1500ms 点击内联提示、换页后焦点与标题同步；不要在页面里重复写预取/焦点逻辑 |

## 6.3 已接入的业务模块与约定（含工作树未提交改动）

### 管理后台（`/admin`，工作树未提交改版）

- 路由壳：`/admin` 父路由（`src/components/admin/AdminLayout.vue`）带 `requiresAuth + requiresPermission(admin:access) + hideChrome`，`redirect` 到 `AdminUsers`；子路由 `users`、`users/:id`、`bans`、`audit`、`security`（`AdminSecurity`）、`notifications`、`notifications/sent`、`tickets/stats`，全部懒加载并各自带 `meta.og`。新增后台页面记得同时加路由子项、`AdminLayout` 的 `navGroups` 项、`admin.*` 的 zh/en 文案与页面测试。
- 布局壳 `AdminLayout.vue`：左侧分组导航——管理（用户 / 封禁）、安全（安全事件 / 审计）、公告（通知发布 / 已发公告）、工单（工单处理队列 `/tickets/manage` + 工单统计）；每项带 SVG 图标、当前项高亮（`AdminUserDetail` 归属「用户」）；顶部操作者卡（头像首字母 + 用户名，链到 `/settings/profile`）与底部「返回前台」；主区吸顶栏为「管理后台 / 当前页」面包屑 + 返回前台。≤896px 折叠为左侧抽屉：汉堡按钮（`aria-expanded`）、遮罩点击、Esc、路由切换自动收起；GSAP 入场动画（`useGsap`）在 `reduceMotion` 下直接跳过。`hideChrome` 由父路由保证，后台页不得漏出公共 Navbar / Footer；不要把布局改回旧的纯顶部横向导航。
- 样式分层：`src/components/admin/admin-ui.css` 由 `AdminLayout` 的全局 `<style>` `@import` 引入一次，作用域限定 `.admin-shell`，定义 `--admin-canvas/surface/surface-solid/surface-soft/ink/muted/line/line-strong/accent/accent-soft/accent-strong/positive/danger/warn/neutral/radius/shadow/mono` 等变量（全部由站点主题 token `color-mix` 派生，深浅色自动）；并提供 `.admin-panel`、`.admin-page-head/-title/-lead/-actions`、`.admin-section-title`、`.admin-btn`（`--primary/--ghost/--danger/--warn/--small/--wide`）、`.admin-input`、`.admin-badge`（`--accent/--positive/--warn/--danger/--plain`）、`.admin-notice`（`--danger/--warn/--success`）、`.admin-skeleton`、`.admin-link`、`.admin-eyebrow`、`.admin-mono` 等通用类；`.admin-shell section { padding-block: 0 }` 抵消 `App.vue` 的全局 section 内边距。`src/views/admin/admin-shared.css` 是旧后台模板的兼容共享层（`.page-head`、`.page-title`、`.data-table`、`.table-wrap` 等），由各页 scoped `<style>` `@import`（`UsersView` / `AuditView` / `SentNotificationsView` / `BansView` / `NotificationComposeView` / `TicketStatsView`）。`UserDetail.vue` 不 `@import` 共享样式，其视觉规则在自身 scoped 样式内联；`SecurityView.vue` 用 `<style scoped src="./security-view.css">`。不要在新样式里写死 hex；优先用 `--admin-*`，并保持 `prefers-reduced-motion` 降级。
- 已改造的相关页面：`BansView.vue`、`NotificationComposeView.vue`、`TicketStatsView.vue`、`UserDetail.vue` 仅在原逻辑之外追加「控制台视觉统一」样式块（业务逻辑、接口调用与测试不变）；`UsersView`、`AuditView`、`SentNotificationsView` 通过新版 `admin-shared.css` 继承统一视觉。改这些页面时只在现有 scoped 样式末尾加覆盖，不动既有请求/权限/表单逻辑；后台有对应行为测试：`UsersView.test.ts`、`UserDetail.test.ts`、`BansView.test.ts`、`NotificationComposeView.test.ts`、`TicketStatsView.test.ts`。
- 安全事件处置台（`/admin/security` → `SecurityView.vue`）：接口层 `src/lib/security.ts`，纯工具 `src/lib/security-view.ts`（状态枚举 `SECURITY_STATUSES = open|false_positive|resolved|closed`、ID 白名单 `^[A-Za-z0-9_-]{1,100}$`、时长选项 30/60/1440 分钟、`SECURITY_ERROR_CODE_KEYS`、时间格式化、到期判断），动作弹层 `src/composables/useSecurityActions.ts`，实时 `src/composables/useSecurityRealtime.ts`。
  - 读（真实 API，无 fixtures）：`GET /security/incidents?limit=1&status=<status>` 四路分别取计数（`allTotal` 为四者之和；任一未返回为 `null` 显示 `—`；某一路失败保留已取得的真实值）；`GET /security/incidents?limit=50[&status]` 取队列与后端返回的 `total`（筛选必须走后端，不在前端过滤）；`GET /security/incidents/:id` 取详情（`subjects`、`deliveries`）；`GET /security/controls` 取控制面记录。页面结构为：指标卡（待复核 / 误报 / 已确认并处置 / 已结束）→ 事件队列（状态筛选 + 真实计数）→ 事件详情（主体、通知投递、按角色可用的操作）→「来源隔离与账号冻结」控制面。
  - 权限与写操作：前端 `canManage = hasAnyRole(['admin','owner'])` 决定是否渲染处置动作；`isOwner` 只用于角色徽标文案（owner / admin / 只读）；非 `canManage` 显示只读提示。写操作仅 `canManage` 可见：`POST /security/controls/source`（`action: isolate|unblock|extend`，`subjectHash`，`durationMinutes`）、`POST /security/accounts/:id/freeze`（`durationMinutes`）、`POST /security/accounts/:id/unfreeze`、`POST /security/accounts/:id/revoke-sessions`、`POST /security/incidents/:id/triage`（`status`，可选 `note`）。**所有写操作都携带 `reason` + `currentPassword`（可带 `incidentId`）**，由后端重新验密并做最终权限判断；失败一律按 `error.code` 映射（`SECURITY_REAUTH_FAILED`、`RATE_LIMITED`、`SECURITY_CONFLICT`、`SECURITY_TARGET_PROTECTED`、`SECURITY_NOT_FOUND`、`FORBIDDEN`、`VALIDATION_ERROR`、`NETWORK_ERROR` → `admin.security.errors.*`），不比较 message。前端角色判断只是 UX，不是安全边界。
  - 验密弹层 `useSecurityActions`：原生 `<dialog>` + 表单 `{ reason, password, duration }` 只保存在 composable 的 reactive 内存；打开/关闭/成功/失败均清空密码（`onDialogClosed` 再兜底清空与复位），不写 Pinia、URL、storage 或日志；`busy` 期间不可关闭或重复提交；提交期间 `onRefresh` 由 `realtime.isPaused` 暂停；成功后 `toast.success(admin.security.actionDone)` 并 `refreshAll()`；弹层在每次操作构造（来源隔离/解除/延长、冻结/解冻/撤销会话、定性）时通过 `openAction` 统一入口打开，`optionalReason`/`withDuration`/`tone` 控制字段与样式。
  - 实时 `useSecurityRealtime`：挂载后触发 `onRefresh('initial')` 并获取一次性 ticket（`POST /security/ws-ticket`）直连 `VITE_SECURITY_WS_URL` 的 `/api/v1/security/ws?ticket=...`（开发环境未配置时从 `API_BASE_URL` 推导 ws；生产未配置或非 ws 协议返回 `null` → 进入 `fallback` 30 秒轮询兜底，不能坏页）；只接受 `parseSecurityRealtimeSignal` 白名单信号（`v===1`、`type==='security.changed'`、`resource ∈ incident|control|delivery`、`event` 白名单、`occurredAt` 为有限数，其他字段一律忽略），推送只代表「有变化」，200ms 合并后重新 GET 权威快照，绝不把推送当业务数据。状态 `idle | connecting | connected | reconnecting | fallback | disabled`，页面用 `[data-test="security-realtime"]` 徽标展示；`connected` 时每 5 分钟低频 reconcile，`document.hidden` 时暂停轮询/对账，`focus`/`visibility` 有 5 秒防抖保护；重连指数退避 1s→30s 带 jitter；鉴权类失败进入 `disabled` 并停掉轮询；卸载关闭 socket、清 timer/listener 并递增 generation 丢弃旧回调。另在页面每 5s 做本地到期 tick（`tickExpiries` / `hasNewlyExpired` 语义），控制或自动隔离跨越到期点即 `refreshForExpiry()` 刷新权威状态；倒计时只是展示，是否生效仍以后端为准。
  - 防「闪一下」约定（见 §16.6 第 36 条）：**首屏（列表/控制面尚无已渲染内容）才用骨架屏**（`listLoading` / `controlsLoading` / 详情无 `selected` 时的 `detailLoading`）；切筛选 `setFilter`、手动「同步数据」/重试 `refreshAll`、实时刷新等已有内容时的重新取数一律**软刷新**：`loadIncidents({ soft: true })` / `loadControls({ soft: true })` 保留原 DOM 与高度，加 `is-refreshing` 使队列/控制面 `opacity: .55; pointer-events: none`、`aria-busy="true"`，新结果返回原地替换。错误文案（`listError` / `controlsError`）不在请求开始时清空，成功才清，避免「错误 → 骨架/空态 → 内容」的中间闪动。请求序号 `listSeq/detailSeq/countsSeq/controlsSeq/refreshSeq` 丢弃过期响应。**不要**把筛选/刷新改回整块骨架屏：队列空态（226px）↔ 4 条骨架（约 400px）的高度差会把下方「来源隔离与账号冻结」顶下去再弹回来（真实事故）。`SecurityView.test.ts` 已含对应用例：在途期间无 `.security-list-loading`、旧列表/管控卡片仍在、`is-refreshing` 与 `aria-busy` 为真，完成后原地替换。
  - 详情与 URL：选中事件用 `?incident=<id>` 表示（用 `router.replace` 同步，不污染历史栈）；`watch(incidentQuery, { immediate: true })` 处理直达/前进后退；移动端（≤900px）选中后 `mobileDetail = true` 隐藏队列、显示详情并 `scrollDetailIntoView()`，带「返回列表」；列表/详情/控制面的加载、错误、空态严格分开，列表失败时绝不能显示「暂无安全事件」的假空态。
  - 测试：`src/views/admin/SecurityView.test.ts`（接口契约 mock：四状态计数、筛选走后端与过滤空态、软刷新不切骨架/不清控制面、错误按 code 映射且列表/详情/控制面错误互不混淆、各动作正确 payload 与重验密、owner 与 admin 视角、到期 tick）；`src/composables/useSecurityRealtime.test.ts`（信号白名单解析、ticket、指数退避重连、轮询/对账与暂停、清理）。真实后端联调时若本地没有事件/控制记录或没有 owner 账号，页面应如实显示空态与只读提示；owner 写操作只能在有数据且有权限时做真实链路验收，不拿 mock 当已验。

### 社区举报（`8f6b571`起步，实时化见下方）

- 路由：`/report`（`ReportCreate`，`requiresAuth`）、`/me/reports`（`MyReports`，`requiresAuth`）、`/community/reports`（`CommunityReports`，`requiresAuth` + `requiresRoles: ['staff','admin','owner']`）。举报路由需要登录，**不要加入公开 sitemap/meta 页**。
- 提交顺序固定：先 `POST /api/v1/me/reports` 建单，再逐个 `POST /api/v1/me/reports/:id/evidence`（multipart，可带 `setId` / `setIndex`）。附件上传失败**不回滚已建举报**；表单保留失败附件，只重试失败项，不重复建单、不重传成功项。
- 类别：`cheat | steal | grief | insult | spam | exploit | other`；状态：`pending | banned | rejected`。最多 3 个附件 + 可选外链。
- 权限分层：`staff` 看队列/详情/附件并投票（`POST /reports/:id/vote`，仅供参考，不自动处罚）；仅 `admin` / `owner` 显示处置控件（`POST /admin/reports/:id/resolve`，封禁或驳回），前端用 `canResolveReports()` 判断。旧 `moderator` 角色已移除，不得再出现在路由、角色选项或文案中。
- 字段可见性：`staff` 响应不含目标 UUID、内部备注、逐票明细；仅 `admin` / `owner` 才含处置所需字段。附件通过带会话 Cookie 的 `GET /api/v1/media/report-evidence/:id` 读取（blob），不持久化到浏览器。**字段过滤与最终权限由后端执行，前端不要绕过或缓存成公开数据。**
- **实时队列与详情（工作树已接入）**：`src/lib/report-stream.ts` 负责 `EventSource`、事件白名单解析、指数退避重连和断开时的低频兜底刷新；`CommunityReportsView.vue` 订阅 `GET /api/v1/reports/queue/stream`（staff 队列）与 `GET /api/v1/reports/:id/stream`（当前选中举报详情）。服务端只推送最小变化信号（`reportId` / `revision` / `event` / `occurredAt`），不包含举报正文、证据、投票理由或内部备注；页面收到信号后合并 debounce 重新 `GET /reports` 与 `/reports/:id`，按响应 `revision` 接受更新。其他协管投票或管理员处置后，票数、状态和按钮无需手动刷新即更新；投票/处置遇到 `REPORT_STATE_CONFLICT` 会自动重取最新状态。列表 `counts` 若由后端返回则一次请求更新全部统计，旧响应无 `counts` 时仍需兼容降级。SSE 断开或不可用时自动降级低频轮询，不能把页面置为不可用。
- 实现位置：`src/views/reports/`、`src/components/reports/`、`src/lib/report-stream.ts`、`src/types/nexus.ts`。测试：`ReportCreateView.test.ts`、`ReportsReadViews.test.ts`、`CommunityReportsView.test.ts`、`MyReportDetail.test.ts`、`ReportResolutionForm.test.ts`。

### 玩家登录密码重置（`09d4805`，`/settings/minecraft`）

- 重置的是 **Minecraft 玩家登录密码**（8–128 字符），不是网站密码；入口在每个已绑定账号上，弹窗 `src/components/settings/PlayerPasswordResetDialog.vue`，纯工具在 `src/lib/player-password-reset.ts`，网络动作在 `stores/nexus.ts`（store 只转发，不缓存流程状态或凭据）。
- 流程与接口（`id` 是绑定记录 id `mc_...`，不是玩家 UUID）：
  1. `idle` → `POST /me/minecraft/:id/password-reset/otp`（无请求体；200 只表示已受理发信，不保证送达），返回 `resetId`（`mcp_` 前缀）。
  2. `confirm` → `POST /me/minecraft/:id/password-reset/confirm`：6 位邮箱验证码 + 存在 credential 登录方式时必填网站登录密码；仅纯 OAuth 账号不传。
  3. `password` → 持有一次性 `ticket` 才能设置新密码；`POST /me/minecraft/:id/password-reset/complete`，成功是 **202 仅表示已受理并开始异步下发**，不是最终成功。
  4. `dispatching` → `result`：每 5s 轮询 `GET /me/minecraft/password-resets/:resetId`（路径参数是 `resetId`）；被限流时按 `resetAt` 退避，最长 60s。终态：`succeeded | failed | expired | cancelled`（`expired` 可能是状态接口按有效期推导，不要求 D1 已落终态）。
- **凭据绝不落盘**：OTP、ticket、网站密码、新密码只在组件内存；不得写入 `localStorage` / `sessionStorage` / Pinia / URL / console。唯一持久化的是 `localStorage` 键 `mc-player-password-reset:<accountId>`，值严格只有 `{ accountId, resetId }`，按账号分槽；解析严格，损坏或多余字段视为损坏并清理。
- `ticketLost` 态：后端已 `confirmed` 但内存 ticket 因刷新/关闭丢失时，只读展示，**不伪造凭据、不绕过确认**；可重新查询状态或重新发起。内存仍握有 ticket 时关闭要先弹确认。
- OTP 与 ticket 当前有效期均为 600s；ticket 用后即废，`complete` 后不得重复提交。

### 设备会话撤销（`9ccd3b1` / `f354e70` / `3cff8de`）

- `stores/auth.ts` 用请求代际 `sessionsSeq` 控制 `GET /me/sessions` 写回：只有最新请求、且期间未清态/撤销时才更新列表；任何 `clearAuthState()`、撤销动作都会让在途旧请求作废，防止慢响应把已撤销设备「复活」。
- `revokeSession(id)` 具幂等语义：200（含 `alreadyRevoked: true`）与旧后端的 `404 NOT_FOUND` 都视为已失效，本地移行并返回 `{ alreadyRevoked }`；**403 / 5xx / 网络错误原样上抛，不改列表、不清登录态、不假成功**。
- 撤销当前会话：清空全部本地登录态并 `broadcastAuthChange()`，通知其他标签页。撤销其他设备：广播后尽力 `fetchSessions()` 刷新权威列表，刷新失败不推翻已成功的撤销。
- `revokeAllSessions()` 与 `fetchSessions()` 遇 `UNAUTH_CODES`：清态并在原先已登录时广播；其他错误保持登录态并上抛。跨标签页 `resyncSession()` 在恢复登录后补拉设备列表，失败不阻断登录态恢复和后续授权刷新。
- 页面在 `src/views/AccountSecurity.vue`、`src/components/auth/SessionListItem.vue`；测试 `src/stores/auth.sessions.test.ts`、`src/views/AccountSecurity.test.ts`。

### 导航宽桌面修复（`5b81af2`）

- `src/styles/desktop/navigation.css` 在 `@media (min-width: 1400px)` 下禁止 `.nav-links` / `.nav-actions` 子项收缩换行（`flex-shrink: 0; white-space: nowrap`），并收紧两区间距、给操作区加分隔 padding。不要删掉这段规则，否则登录态入口会把操作区挤成竖排。

## 7. i18n / 主题 / 样式

- i18n：`vue-i18n` `legacy: false`。中文 `locales/zh.ts` 随主包；英文 `locales/en.ts` 懒加载（`ensureEnLocale()`），`localStorage.locale === 'en'` 才默认英文，否则中文；缺失键回退英文。新增文案 **zh 与 en 两处都要加**，键按模块分组（`auth.*`、`audit.*` 等）。
- 主题：`html[data-theme]` 属性驱动；`theme` cookie 不是 `light` 时默认暗色；切换用 View Transitions API 做像素化圆形揭示，不支持时回退遮罩淡出。
- 样式分文件：`src/styles/desktop/` 与 `src/styles/mobile/`，媒体查询断点约定：交互与 Lenis 用 769px，pin 类滚动动画用 1024px；每个分支提供「减少动态效果」回退。
- 颜色/字号优先用 `theme-colors.css` 等 token 变量，不硬编码新色值。
- 管理后台视觉层：`src/components/admin/admin-ui.css`（全局，`.admin-shell` 内定义 `--admin-*` 与 `.admin-*` 通用类）、`src/views/admin/admin-shared.css`（旧类兼容层，由各页 scoped `<style>` `@import`）、`src/views/admin/security-view.css`（安全页 scoped 样式）。改后台样式先看 §6.3「管理后台」与 §16.6 第 36 条，不要在页面里重新声明一套颜色或按钮。
- **已知陷阱**：`fonts.css` 与 `typography.css` 定义了同名 `--font-*` / `--letter-spacing-*` / `--line-height-*` token 且部分值不一致；`App.vue` 中 `typography.css` 后加载会覆盖 `fonts.css`。改字号只改 `fonts.css` 会「看起来没生效」，改这类 token 要同时核对两处。

## 8. 动画（GSAP / Lenis）

- GSAP 插件只在 `src/gsap/plugin-setup.ts` 集中注册，组件里不直接 `gsap.registerPlugin`。
- 组件动画用 `gsap.context()` 包裹，卸载时 `revert()`。
- 用 `gsap.matchMedia()` 做降级；始终包含 `prefers-reduced-motion` 分支。
- Lenis 全局配置留在 `bootstrap.ts`，容器实例经 `v-lenis-scroll` 指令注册，由共享 ticker 驱动，不要另起 raf 循环。
- 可调数值用 `微调点：` 注释标注（沿用现有惯例）。
- 触屏/低性能设备走静态回退，不能因动画未触发导致内容不可见。

## 9. 性能约束

- 路由级代码分割；首屏必载 chunk 有体积预算（`pnpm check:budget`：bootstrap 520KB/190KB gzip、vue-vendor 180/65、gsap 80/32、en 60/20，首屏合计 720/262）。不要往入口/bootstrap 或 `vue-vendor` 塞重依赖；新重依赖要考虑 `manualChunks` 或按需加载。
- `vite.config.ts` 有 `preloadBootstrapChunk` 插件（因 `main.ts` 动态 import bootstrap 以做旧域名分流）；不要改动其触发条件（chunk 名 `bootstrap`）或删掉旧域名守卫（`data-legacy-host`）。
- 首页折叠线以下区块走 `AsyncSection` 壳 + 视口预取；新增首页区块沿用该模式，不要同步 import 进 `Home.vue`。
- 首页静态壳来自 `src/shell/entry.ts` 构建期 SSR，文案是单一内容源；改首屏文案不要只改 `index.html`。
- `optimizeDeps.holdUntilCrawlEnd: false`、worker `format: 'es'` 是有意配置，不要「顺手恢复默认」。

## 10. 测试与验证

- 测试文件数以 `git ls-files '*.test.ts'` 与实际工作树为准，不在本文件长期写死。2026-12-31 工作树快照为 **43 个 `*.test.ts` 文件**（包含未提交的管理后台改版、安全事件实时与首页实验页清理相关）；测试数量与通过情况以实际运行为准。行为改动必须先验证：
  1. `pnpm type-check`
  2. `pnpm exec vitest run <相关测试文件>`（没有现成测试就补测试或实际跑页面确认）
  3. 改到样式/脚本语义时跑 `pnpm exec eslint <改动文件>`（注意 `pnpm lint` 是 `--fix` 会改文件）
- 挂载组件的测试：组件 setup 里用了 Pinia store 时，mount 必须装 `createPinia()`（或对应 plugins）；`useToastStore()` 等在无 active Pinia 时会直接抛错。参考 `src/views/admin/NotificationComposeView.test.ts` 的 `mount ... plugins: [createPinia()]` 写法。jsdom 缺的全局（ResizeObserver、matchMedia、scrollTo 等）在 `vitest.setup.ts` 里补。
- 输入密码的测试用例要用不在泄露库黑名单里的强密码（如 `Vx9#mqL2!zRt7Kw`）；常见弱密码（`Passw0rd!234`、`abcd1234` 等）会被后端拒，导致断言失真。
- 截图验证口径（`requiresAuth` 页面的临时路由 / mock 绕法见 §13.2）：视觉与交互改动至少验 1440×900、390×844 两档，头图类再验 2560×1440（用户实际分辨率）；临时对照页把 toast `duration` 调长（默认 4s 的 toast 会在 `goto` 的 load 事件返回前自动消失，截不到）；用 `vite build` + `vite preview --port <临时>` 跑完即 kill，不留常驻服务。
- 未提交的工单/举报实时与通知改动、管理后台改版（`AdminLayout.vue`、`admin-ui.css`、`admin-shared.css`、`UserDetail.vue`、`BansView.vue`、`NotificationComposeView.vue`、`TicketStatsView.vue`、`SecurityView.vue`、`security-view.css`、`SecurityView.test.ts`、`lib/security.ts`、`lib/security-view.ts`、`composables/useSecurityActions.ts`、`composables/useSecurityRealtime.ts`、`composables/useSecurityRealtime.test.ts`）、`App.vue`、`CookieConsentBanner.vue`、`BranchedMenu.vue`、`CursorLayer.vue`、`router/index.ts`、`i18n/locales/{zh,en}.ts` 与 `env.d.ts` 都属于当前工作树 WIP——**不要 revert、stash、格式化或混入自己的提交**。旧实验室页 `TicketDesignLab.vue`、`HeroLab.vue`、`HeroLab3D.vue` 与 `src/components/hero-lab*/` 已删除，不要再恢复。
- **集成测试隔离原则（跨项目通用）**：不要根据测试文件顶部注释推断数据库/存储会自动回滚；必须从实际测试配置、setup 和复跑结果确认。需要共享持久状态的测试（如修改一次性字段、通知未读数、唯一用户名/派生名）应使用每测独立的数据或可靠的 before/after 清理，多步状态断言放同一用例；失败时先隔离复跑确认是夹具残留还是产品 bug，再决定修改层级，不能为了迎合脏数据改生产语义。私有后端测试的细节和失败记录不得写入本公开仓库，应记录到对应私有仓库。

## 11. Git 与协作规则

- 提交身份沿用本机仓库级 git 配置；不要改用历史机器人身份，也不要把个人邮箱或账号信息写进文档。
- 提交规范：Conventional Commits，`type(scope): subject`。常用 type：`feat` `fix` `refactor` `style` `perf` `test` `docs` `chore`；常用 scope：`auth` `nav` `news` `admin` `settings` `reports` `minecraft` `i18n` `home` `favicon` `build` `ssr`。subject 用中文（与现有历史一致），也允许英文（docs 类有英文先例）。一个提交只装一件事。
- **只提交，不推送**；push 必须先问用户。`reset --hard`、`clean`、`rebase`、`amend`、改历史、强推同样先问。
- 只 `git add <具体改动文件>`，禁止 `git add -A` / `git add .`——工作区常带用户未提交的 WIP。
- 不新建文档文件（README / GUIDE / 设计说明 / 总结）。仅当本次改动使既有文档变错时做最小修正，且不扩写、不改文风。
- 验证通过再提交；测不过就修到过，确实修不动就如实说明，不提交半成品或已知失败改动。
- 完成后静默结束，不复述过程、不输出验收总结。

## 12. 文档漂移提醒

- `README.md` / `README.en.md` / `docs/DEVELOPMENT*.md` 仍可能随工作树滞后；本轮已同步工单、举报实时、最终角色与当前测试数量的公开说明。**涉及认证、测试数、目录清单时以源码为准**；被改到相关行为时顺手做最小同步，不要整篇重写。
- `DESIGN.md` 是设计系统来源，token 覆盖关系与维护注意事项（字体 token 重复定义、theme-colors / vercel-design-system 重复定义）以其中 Maintenance Note 和实际 `App.vue` 导入顺序为准。

## 13. Vue Bits 移植组件（`src/components/bits/`）与 Canvas/WebGL 交互

本节来自 `ClickSpark` / `Shredder` / `PaperCrumple` 的移植与接入，以及已删除的 `TearTicket`（被 Shredder 取代，需要可从 git 历史取）。组件现状：`ClickSpark` 全站挂在 `App.vue`（见 §6.2）；`Shredder` 在 `src/views/settings/MinecraftView.vue`；`PaperCrumple` 在 `src/views/NotFound.vue`。

### 13.1 问题与难题

- **`noUncheckedIndexedAccess` 命中密集数值索引**：上游组件里 `points[a*3]`、`pts[j]`、`triangles[t]` 这类索引会被推成 `number | undefined`，移植后 `pnpm type-check` 报几十到上百条 `TS18048/TS2532/TS2345`，`pnpm build` 直接失败（dev 不报）。修法是逐处补 `!`、把内部坐标数组改成元组（如 `[number, number][]`），不改 tsconfig 严格度、不用 `any`/`@ts-nocheck`。
- **`motion-v` 2.8.0 的 `MotionValue` 不被 `animate()` 驱动**：`animate(mv, target, spring)` 实测不更新 `MotionValue`（见 `SlingButton.vue` 注释：600ms 后数值纹丝不动）。修法：gsap 代理对象 + `onUpdate → mv.set()`，或自写半隐式欧拉弹簧。
- **白纸撞白底 + 纸条甩出机器**：`Shredder` 组件本身已不硬编码颜色（`slitColor` 默认 `var(--border-color)`、`color` 默认 `currentColor`），机身底色与裁切落在调用方——现用法在 `src/views/settings/MinecraftView.vue` 的 `.mc-shredder`：浅色 `#151515`、深色 `#0a0a0a` + 内描边，且 `overflow: hidden`（落纸区 canvas 左右各留 40px 余量，不裁纸条会飞到页面上）。换调用点时这套样式要一起带过去。
- **`PaperCrumple` 只吃图片不吃 DOM**：要让真实 DOM 被揉，必须先用 `src/utils/dom-snapshot.ts` 的 `snapshotToDataUrl()` 把隐藏母版渲染成 PNG dataURL。母版要固定 px 宽（快照取 `offsetWidth`）、颜色写死纸色——`--white`/`--black` 在暗色主题会翻转成黑纸黑字。
- **焦点环在纸面上永远不跟主题**：`.pc-hit` 的焦点环压在浅色纸面上，用 `--focus-ring-color`（紫）或主题色在深色下都读不出；现方案是中性深灰 2px（`rgb(23 23 23 / 88%)`）+ 极淡白外圈（`rgb(255 255 255 / 16%)`）给深色背景做分离。
- **上游写死的几个值/判断**：`finish()` 里松手惯性 0.06（甩不出去）已抽成 `throwMomentum` prop；「松手时是否已成团」不能看 `releaseBehavior === 'stay'`（`restore` 模式下恒 false），要看实际揉皱量 `max(amount.value, peak)`。`ClickSpark` 的 `usePreferredReducedMotion()` 返回字符串 `'no-preference'`，当布尔用恒真会吞掉全部火花；canvas 不认 `var(--x)`，`strokeStyle` 赋值静默变黑（需 `getComputedStyle` 解析）；`draw()` 原实现空转 rAF、直接拿 CSS 像素当位图尺寸。
- **`three` 体积与类型**：`three@0.187` 不自带类型，需 `@types/three`；构建产物是独立的 lazy chunk（`dist/assets/three-*.js`），`PaperCrumple`（404）和首页头图的两个体素场景（`VoxelDiorama` / `NightDiorama`）都用 `defineAsyncComponent`/动态 `import()` 加载它——不要让 `three` 被静态 import 进主包。
- **`Shredder` 的几何与指针细节**：`height` 必须 ≥ 票高 + `fallHeight` + `slitHeight`（300 时票顶出机身上沿，420 才够）；`.shr-row` 整行是拖拽手柄，票内按钮要 `@pointerdown.stop` + `@click.stop`，否则点复制会把票「拎一下」；`autoAnimate` 碎完会复活重播，成功态必须在第一次 `@shred` 立刻关掉并退引导态。
- **线上没变化先查部署而不是推送**：曾出现远程已是目标 commit、站点仍旧版——Netlify 那次是构建超时被杀（`Command did not finish within the time limit`，18 分钟后失败，重试 25 秒通过）。确认线上版本要抓 `index.html` → 主包 → 主包引用的懒加载 chunk hash，再在 chunk 里找新类名。

### 13.2 已认可的做法

- **移植约定**：文件头注释块写来源 URL、`原作者 David Haz · MIT + Commons Clause 许可`、改写要点；Tailwind 原子类落 scoped CSS（`group-data-[x]:` → `.xxx[data-x]` 属性选择器，`!` 重要级改特异性而不是堆 `!important`）；类名带组件前缀（`HoldButton` 的 `hb-`、`Shredder` 的 `shr-`、`PaperCrumple` 的 `pc-`、`ClickSpark` 的 `cs-`）；保留 `className` 透传与 Shredder 的泛型 `generic`。
- **行为默认值与上游一致，新能力都做成 opt-in**（带默认值的 prop/event），例如 `throwMomentum`、`@release`、`fixed`。不把站内需求硬编码成上游的默认行为。
- **交互型组件/页面先给可手玩的 demo 再定版**：探索阶段允许并鼓励使用 `/lab/*`、临时 demo 路由、demo 子目录、多个风格对照和本地 fixtures，让用户在正式接入前反复调整；**demo 的状态/测试操作要放在 lab 外层的独立工具栏或调试面板，不能塞进被预览的产品页面内容、卡片、侧栏、页头或流程区。**最终定版确认后必须迁回正式路由/目录，删除 lab/demo 入口、版本切换、临时脚本和不再使用的对照代码，不把临时形态留在最终页面。
- **验证用 CDP 真事件，不只看状态字段**：`tools/home-check/cdp.mjs` 提供 `launchBrowser/evaluate/json/goto/screenshot`，用 `Input.dispatchMouseEvent`（press → 多段 move → release，双击靠 `clickCount` 1→2）和 `Input.dispatchKeyEvent` 驱动真实交互，再读 `getBoundingClientRect`、canvas 像素、`:focus-visible`、`localStorage` 判断结果。受保护页面（`requiresAuth`）绕法：先种正确结构的 `localStorage`（如 `mc-pending-bind` 需要 `{ code, name, expiresIn, startedAt }`）再临时挂载视图，或临时加 `/lab/*` 路由 + 对照页并在 setup **顶层同步**注入 mock（放 `onMounted` 会被子组件自己的 fetch 覆盖）；验证完删除临时路由、对照页、脚本与 `_shots/`，不进提交。
- **深浅色都要各验证一遍并截图对比**：沿用 §7 的 token，不写死新 hex（纸/机器这类「物理物体」是例外，颜色固定，靠光影做深浅差：暗色下压纸面亮度、沿剪影 `drop-shadow` 镀轮廓光、背后加径向托光）。深色页 `#151515` 会和底色糊在一起这类问题只有截图能看出来。
- **`@release` 这类落点事件由组件上报视口坐标**，落区判定（如垃圾桶）交给页面，复用组件自己的复位逻辑，不另起一套状态。
- **`three`/WebGL 重组件放独立 chunk**；`PaperCrumple` 用 `defineAsyncComponent` 异步加载，纸面快照成功后再 `v-if` 渲染，未就绪时只留占位，不闪白。
- **一个提交只装一件事**：依赖、组件移植、页面接入、修复分开提；交互文案要同步 zh/en 并清掉不再使用的 i18n 键。
- **不留无引用的移植组件**：被替代后删除（`TearTicket.vue`），需要时从 git 历史恢复。

### 13.3 执行约束

- 移植或改动 `bits/` 组件后必须跑通：`pnpm type-check`、`pnpm exec eslint <改动文件>`、`pnpm build`（build 会跑 type-check 与 SSR 首屏壳，只看 dev 不够）。
- 禁止用改 tsconfig 严格度、`any`、`@ts-nocheck` 来消移植组件的类型错误。
- 禁止把 `three` 或其派生重依赖放进首屏/主包；新增 `bits/` 组件前先确认它会在哪个路由 chunk 里。
- canvas 绘制颜色不能直接赋 CSS 变量，先解析成具体颜色值（`getComputedStyle` 读 token）。
- 保留上游的物理/渲染/键盘/降级逻辑，只做去 Tailwind 和主题化；需要偏离时写进文件头「改写要点」并说明原因。
- 降级必须保留：`prefers-reduced-motion` 下不出火花/`Shredder` 直接吞纸/`PaperCrumple` 立即完成，WebGL 不可用或纹理加载失败时回退静态图。
- 提交仍遵循 §11：只提交不推送、按具体文件 `git add`、验证通过再提交、静默结束。

## 14. 首页头图 / 通知中心 / 旧站迁移页 / 页脚版本（经验复盘）

本节来自 2026-12 这四块的真实排查与验收；Vue Bits 移植相关经验在 §13，验证与截图口径在 §10。

### 14.1 问题与难题

- **体素场景鼠标拖不动**（`VoxelDiorama` / `NightDiorama`）：`setPointerCapture` 会让 canvas 立刻收到 `pointerleave`，把「按下」状态清成 false；另外按住期间在帧回调里读指针增量拿不到。现状是在 host 上 `pointerdown` 后把 `pointermove`/`pointerup` 挂到 `window`，回调里直接改 `rot`/`spin`（惯性限幅）。不要改回 capture，也不要搬回帧循环读增量。
- **页脚版本回落 `unknown`**（四条叠加，缺一不可）：
  1. 函数源码放进 `.netlify/functions/`（CLI 状态目录，不部署），线上 `/.netlify/functions/version` 被 SPA 兜底接走（200 但返回 `index.html`），`response.json()` 解析 HTML 抛错走 catch；函数必须在 `netlify/functions/`。
  2. `vite define` 只替换**裸标识符**：`__APP_VERSION__` 生效；`Footer.vue` 曾写 `globalThis.__APP_VERSION__`（属性访问，不被替换）→ 永远 undefined。
  3. `src/env.d.ts` 把全局声明写在非模块 `.d.ts` 的 `declare global {}` 里会被 TS 静默忽略；已改为顶层 `declare const`。
  4. `package.json` 是 `"type": "module"`，Netlify 函数必须 ESM（`export const handler`）；CJS 的 `exports.handler` 会让构建停在 `Bundling of function "version" failed`。
- **通知中心「点一下公告就没了 / 看不全」**：旧实现整条是跳 `n.link` 的按钮、正文 `line-clamp: 2`、已读后从铃铛置顶消失。现为收件箱两栏（§14.2）；不要改回整行跳转或截断正文。
- **自绘光标被 toast 盖住**：`CursorLayer` 曾在 `z-index: 9999`，低于 `toast-host` 的 `999999999`；现为 `2147483000`（等价系统光标层），`pointer-events: none` 不变。站内无原生 `<dialog>`/`showModal()`，z-index 比较足以覆盖全部浮层。
- **旧域闪首屏壳 / 迁移页点阵撑出滚动条**：`index.html` 的 `#shell` 先于 JS 渲染，旧域靠早段内联脚本打 `data-legacy-host` + CSS 隐藏 `#shell` + 预铺底色解决。迁移页点阵不能用 `absolute + inset: -10%`（撑大 `scrollHeight`、底部多出空白），要 `position: fixed`；`.lg-shell` 用 `overflow-x: hidden; overflow-y: auto`（375×667 可滚、无横向溢出）。
- **头图 2560×1440 下文字贴左、模型飘在中间**：两栏曾随视口伸展。现内容整体限宽居中（`min(1600px, 100% - 96px)`；`512px + clamp(660px, 46vw, 960px)`；gap `clamp(56px, 5vw, 96px)`）；3D 取景按格子宽高比算 `fitW/fitH`（含 `fillW/fillH`），不写死 `camZ`；竖屏判定用 `window.innerWidth < 900`，**不能**用格子自身宽高比（宽屏下格子可能是竖的）。
- **深色头图被否两轮**：先因摆 TPS / 在线 / 开服天数（编的）加线框地形方案被否。读数全删，现改夜景体素岛（与浅色同一模型）；头图不放任何没有真实来源的数字。
- **夜景渲染坑**：主光必须在镜头前方（右前），放背后朝镜头的两面全黑；自发光窗要独立 `InstancedMesh`（`instanceColor` 改不了 emissive）并维护 `instanceId ↔ cells` 映射，否则悬停/抬升错位；生成配色时 hex 被重复加 `#` 会变 `'##357a68'`，three 解析失败整岛变白。

### 14.2 已认可的做法

- **头图分流**：`src/components/home/sections/HeroSection.vue` 只按 `useBitsTokens().isDark` 切 `HeroDark.vue` / `HeroLight.vue`，两套独立、不共用布局。
  - 浅色（`src/components/home/sections/HeroLight.vue`）：左文案 + 标题第二行（`LINE_2`）`VariableProximity` 变重（MiSans VF `wght 340→760`，只动这一行）+ 右侧 `src/components/home/hero/VoxelDiorama.vue`。场景 30 格细方块、13×13 小屋（`HX=HZ=6`）+ 水塘木桥 / 菜畦 / 栅栏 / 石板路 / 柴堆 / 蘑菇 / 旗杆 / 树；悬停抬块、点击重播建造、拖拽旋转；`reduceMotion` 或 WebGL 失败（`sceneFailed`）时整块不渲染。
  - 深色（`HeroDark.vue` → 异步 `src/components/home/hero/NightDiorama.vue`）：同一模型的夜晚版（冷月光 + 自发光窗/门灯 + 两盏暖点光 + 星点），底部只有版本 / 玩法 / 地址。
  - 已确认的尺寸关系：**3D 场景视觉宽度要大于左侧文字块**、两栏间距 `clamp(56px, 5vw, 96px)`、2560 下整体居中不贴边。丰富场景 = 加元素 + 把方块做小（30 格），不是把方块放大；桌面与移动端取景/缩放分开，改桌面别动移动端。
- **通知中心**（`src/views/NotificationsView.vue` + `src/components/NotificationBell.vue`）：左列表 `minmax(0, 21rem)` + 右阅读区；点条目只切内容并写已读、`router.replace({ query: { id } })`，不跳 `n.link`；正文 `pre-wrap` 自滚，「前往相关页面」固定在阅读区底栏；桌面默认展开最新一条（不改已读）；移动端（≤900）阅读区是全屏面板且不自动展开；铃铛条目带单行正文摘要，点击 → `/notifications?id=<id>`（不再直接跳外链）。
- **Toast**：位置、右进右出、进度条方向与语义色见 §6.1；`actionLabel/onAction` 用于有去处的操作（发布公告成功带「查看」→ `/admin/notifications/sent`；删批次带「查看」）；「继续上次」`duration: 0`。
- **「继续上次」**（`useResumeOnReturn.ts`）：仅已登录 + 离开 ≥30 分钟；优先级 未发布草稿 > 最近动作 > 未读通知，只推一条。配套存储：草稿 `luminol.composeDraft.v1`（`useComposeDraft`，输入停顿 700ms 落盘、7 天过期、发布成功后清除、`?draft=1` 回填）；动作轨迹 `luminol.activity.v1`（`useActivityTrail`，最多 12 条、同目标去重）。埋点只在：读新闻详情、发公告、建/撤封禁、删公告批次。
- **旧域迁移页**（`src/legacy-notice.ts`）：纯静态单页（不初始化 Vue、不发业务请求）；视觉沿用 404 的「纸 + 印章 + 等宽标注」——纸面 `#fdfdfd` 微旋转 + 折角 + 印章「已迁移」、大字 `301`、药丸按钮，背景用 CSS 双层径向渐变点阵近似 Dither。文案与跳转链接保持不变（测试断言 `站点已迁移至新域名`、`luminolcraft.com`）。
- **页脚版本**：点击跳到当次提交 diff（`/commit/<fullHash>`，40 位完整 hash 才跳，否则退回分支 `commits` 列表）；函数返回值与构建期注入双兜底。

### 14.3 执行约束

- 旧域分流三处同步改：`index.html`（打 `data-legacy-host` 的早段脚本 + 隐藏 `#shell` + 预铺底色）、`src/main.ts`（旧域同步 `mountLegacyNotice`，否则动态 `import('./bootstrap')`）、`src/legacy-notice.ts`（`LEGACY_HOSTS` 精确匹配 `craft.luminolsuki.moe`，不做后缀匹配）。只改一处会闪壳或让旧域加载全站脚本。
- 改版本链路时逐项自查：函数在 `netlify/functions/` 且为 ESM；本地 `node -e "import('./netlify/functions/version.js').then(m => m.handler({ httpMethod: 'GET', headers: {} }, {}))"` 返回 200；`vite.config.ts` 的 define 仍在；`Footer.vue` 用裸标识符；`env.d.ts` 是顶层声明。
- 旧域页禁止引入任何重资源：不初始化 Vue、不引 three/OGL/字体预热；旧域首屏只需内联脚本 + CSS 底色。
- 头图不许摆无真实来源的数字；场景要更丰富就加元素、缩小方块（30 格），不要放大方块凑体积。
- 改头图/通知中心/迁移页后至少截图验 1440×900 与 390×844，头图类再验 2560×1440（口径见 §10）。

## 15. 工单中心：已认可的设计与当前真实边界

### 15.1 已定版 UI 与交互（不得擅自推翻）

- **D 版组合**：门户上半为 `TicketRequestEntry` 的 `signal`（`REQUEST / OPEN` 的 TechText 动效 + Crosshair 准星 + 点击打开请求草稿），指标/工具栏/列表/摘要沿用 dashboard 列宽；详情为 2×2 meta grid、吸附右侧栏（短内容居中、长内容最多下沉 48px）；队列 D 版模块行高约 68px。**不支持逐条回复线程**：接口没有 `parentId`/`replyToUsername`，前端已移除伪线程入口，`messages` 只按扁平时间线展示。
- **建单入口**：普通用户进入 `/tickets` 第一眼必须看到“我的工单”和明确的中文主操作“提交新工单”，副文案“描述问题，由对应服务组跟进”。用户明确喜欢 `REQUEST / OPEN` + TechText/Crosshair 的交互，**禁止**降级成普通紫色大按钮，也不要重新塞回 `01 / ONE REQUEST · ANY SERVICE / 从问题描述开始。 / 04 TECH TEXT · CROSSHAIR` 等装饰标签。按钮内英文 `PERSONAL SUPPORT DESK` 已被否决，用中文主文案。
- **“重/挤”的尺寸含义**：不是删装饰，而是右侧又窄又高、左边大片空白。入口要横向展开、纵向压扁：宽度 `clamp(320px, 46vw, 720px)`（移动端 100%），stage padding `10px 12px`、gap `6px`、`REQUEST / OPEN` 区高 `22px`、主操作行 `min-height: 50px`、主文案 17px/650、副文案 12px。不要一路缩字号，也不要只改文案不改几何。
- **浮层与字阶**：请求浮层桌面 `1360×820`、内容限宽约 1240px；内部保持常规档位：标题 32、面板标题 22、正文/输入/按钮 14、提示 12、输入框 44、按钮 40、右侧 BranchedMenu 行高 46、字号 14。用户已多次指出“除了大字其他字非常小”“整页太小”——门户标签/元信息至少 12px，正文/输入/按钮 14px，先量 computed font-size 与 bounding box 再改，禁止再出现 8–10px。
- **表单流程**：`BranchedMenu` 是唯一步骤进度；三步“问题背景 → 服务归属 → 确认发送”；原生 radio 不自动跳步，Next 驱动受控高亮，非法跳转通过 key 重置；不要另造步骤条。
- **选中态**：列表选中行必须任意行一致：完整内描边 + 左侧强调条；不包行内 `BorderGlow`（方向性光弧不能当稳定边框）。圆角与描边自洽：行自身 `border-radius:8px`；左侧条用背景渐变 `linear-gradient(to right, var(--ticket-accent) 0 4px, transparent 4px)`；描边用 `::after{inset:1px;border:1.5px solid color-mix(...);border-radius:7px;pointer-events:none}`。不要用方形 inset box-shadow，被父列表 `overflow:hidden` 裁切会右侧断线。颜色只用 `--ticket-*`/`color-mix()`/主题 token，不写死 hex。
- **hover 反馈**：hover 必须是持续到指针移出的状态。行自身 `:hover`（未选中：浅紫混合底 + 1px 半透明描边；选中：底色混合由 9% 提到 14%，保留左条与描边）。`GlareHover` 仅作一次性扫光装饰并传 `play-once`，避免 mouseleave 反向播放导致“离开旧行闪一下”；hover 不只是 GlareHover 一扫就停。
- **PixelTransition**：两层文案绝对叠放，第二层 `.ticket-detail__pixel-content` 必须不透明实底 `color-mix(in srgb, var(--ticket-accent) 8%, var(--ticket-surface))`，不能改回透明的 `--ticket-soft`。
- **入场动画**：Vue Bits `AnimatedContent`（`src/components/bits/AnimatedContent.vue`，来源/许可见文件头）`trigger="mount"`，约 480ms 位移/缩放/模糊聚焦入场；`prefers-reduced-motion` 直接终态；`gsap.context()` 清理；不要用计时器拖延表单可交互时间。
- **i18n `@` 坑**：消息里直接写 `@username` 会被解析成链接消息；模板把 `'回复 @'` 与用户名分拆相邻文本（`replyTo` 只存前缀）。新增文案 zh/en 同步，定稿后去掉“样例/本地预览/LOCAL PREVIEW”等临时词。
- **可访问性**：删面板重复标题仍保留语义 `h2`（如 `ticket-request-overlay__sr-only`）并把焦点移到步骤标题；不能把视觉精简做成语义丢失。
- **定版后命名清理**：探索期允许 lab/demo；定稿后必须一次性审计并清掉文件目录、组件名、类型/常量、CSS 变量/类名、i18n key、ARIA、测试名、ID/编号与可见文案中的 demo/lab 残留。工单已统一为 `components/tickets/`、`TicketPortal/TicketDetail/TicketQueue/TicketRequestEntry/TicketRequestOverlay`、`ticketData.ts`、`TicketRecord/TicketMessage`、`--ticket-*`、`ticket-ui__*`、`ticketCenter.*`、`ticket_*`。

### 15.2 当前真实边界与接入状态（以实际源码为准）

- **真实 API 已接入**：`TicketPortal` 用 `GET /me/tickets`（本人）或 `GET /tickets`（处理角色队列）与 `POST /me/tickets`；`TicketDetail` 用 `GET /me/tickets/:id` / `GET /tickets/:id`，回复、确认/重开、认领/取消认领、状态流、管理员指派、附件上传/读取/删除都走真实接口，写操作后用服务端返回的 `revision`/详情替换本地视图。`TicketQueue` 与 `TicketStatsView` 已走真实队列和管理员统计接口，不再读本地 fixtures。
- **实时同步**：`TicketDetail.vue` 按视角订阅 `GET /api/v1/me/tickets/:id/stream` 或 `/tickets/:id/stream`，只接受更高 `revision` 的 `ticket` 事件并在短 debounce 后静默重取详情；SSE 断开按指数退避并在页面可见时低频兜底轮询。写操作返回的快照优先级高于在途 GET/SSE 回调，不能反向被旧数据覆盖。`ticketStreamUrl` 与 SSE 生命周期逻辑在 `src/lib/tickets.ts` / `TicketDetail.vue`。
- **附件**：`TicketAttachmentPicker` 先调用真实上传接口取得草稿 `id`，绑定到建单/回复的 `attachmentIds`；显示内容通过带会话 Cookie 的附件内容接口读取为 blob，不拼对象存储直链；删除只允许本人未绑定草稿。前端必须展示真实错误码（图片无效/恶意/扫描器不可用/超限/存储失败等），不得用浏览器重编码冒充杀毒，也不得在接口失败时假成功。
- **小铃铛**：工单提醒由通知 store 的 `inbox.changed` 轻量信号触发 REST 对账，铃铛/通知中心兼容 `type: 'ticket'`；完整提醒项由服务端生成，前端不保存或拼接敏感正文。举报/工单实时信号本身不写通知表。
- **角色与入口**：`NexusRoleName`、`UserDetail.vue` 的 `ALL_ROLES` 已按 8 角色维护（`user` / `staff` / `admin` / `owner` + 四个 `ticket_*`），旧 `moderator` 已移除；处理角色访问 `/tickets` 默认进入处理队列，`/tickets?mine=1` 显式查看本人提交。导航抽屉不再单独放处理队列入口，工单页内提供角色入口。
- **仍需遵守的边界**：前端只做 UX/字段展示，最终权限、字段分层、SSE 授权和附件安全由后端负责；邮件送达、扫描器服务部署和真实环境联调需按后端发布状态验收。前端测试通过不等于生产环境已验收，文档不得以“已经上线”表述未部署能力。

## 16. 生产交付事故总复盘：不可再犯的低级错误（硬门禁）

以下每条都是本轮真实事故，违反任一条视为严重交付事故；不得用计划、测试数字或“应该可以”收尾，更不得让用户当第一测试员。

### 16.1 数据与后端真实性

1. **生产路由禁止读静态 fixtures 冒充系统**。真实用户建单后管理员看不到、后端为空、本人反被 `ACCESS DENIED`，根因是页面读 `INITIAL_TICKETS`、新建只改内存。定版后列表/详情/统计/权限/新建全部真实 API；fixtures 只能在明确 lab/demo 且生产路由不得 import。
2. **禁止把部分接入说成完整对接**。回复/确认/重开/认领/改状态/指派/统计/附件/实时通道/邮件任一未完成都不能上线；如实报告每个端点状态，不能把工作树实现说成已部署。
3. **契约是唯一依据**。方法/路径/参数/DTO/错误码/状态机逐项对照，不自创字段或接口；契约缺的能力先提出需求确认，不在前端假成功。
4. **每个端点用真实请求验收**：浏览器请求到本地后端（开发默认 `127.0.0.1:8787`）、HTTP 状态、Envelope 拆包、后端数据确实变化、刷新仍在、另一个有权限账号能看到。只测 mock 或未认证请求不算；用独立的普通测试账号与管理员测试账号分别走真实路径，不能凭邮箱/昵称假定管理员，也不要把真实账号信息写进仓库文档或提交。
5. **验证用户实际看到的东西**：真实账号→真实 API→真实页面；用户遇到“被拒/无新单/还是旧按钮”，要查真实请求与服务/HMR/构建缓存，不能只说“我改了”。
6. **提交失败绝不进入成功态**：父组件把真实 pending/error 传回表单，失败保留输入与附件选择并显示服务端错误；禁止 Overlay 自行计时假成功后清空输入。
7. **写操作不得本地内存假成真**：回复、确认/重开、认领、状态、指派、附件与举报投票/处置都必须走真实 API 并用服务端响应刷新；未接接口的按钮必须无副作用/提示不可用，不得改数组弹成功。
8. **邮件本地用真实链路 console stub**：沿用注册验证邮件的 `[mail:stub]` 日志方式验证触发点、收件人、分类、摘要与 `/tickets/:id`、`/tickets/manage/:id` 链接；邮件不含正文/内部备注/附件；内部备注与内部回复不发邮件；前端不伪造“已通知”。

### 16.2 权限与安全

9. **禁止前端角色/视角切换后门**：玩家↔处理方、管理↔处理组按钮就是本地提权；视角由登录角色+后端 DTO 计算为只读结果；普通用户不能拿到 internal/system 消息/内部附件，不能伪造 `ticketId` 读他人工单，也不能只在 CSS 隐藏。
10. **对象级权限最终由后端执行**：`/me/tickets/:id` 仅本人，`/tickets/:id` 仅当前负责组/管理员；无权/不存在统一拒绝不泄露存在性。前端过滤只是 UX，不能称为安全修复。
11. **访问边界**：普通 `user` 与举报协管 `staff` 只看本人；`ticket_*` 只看当前负责组属于自己持有组的并集；`admin/owner` 全局；同组非当前负责人只读；“能管理”不等于“能认领”。指标/列表/预览从同一可见集合计算，任何筛选不扩大范围。
12. **按真实 RBAC 接入并清理旧角色**：最终 8 角色 `user/staff/admin/owner/ticket_vanilla/ticket_lobby/ticket_synthesis/ticket_website`；修改 `NexusRoleName`、用户详情角色管理、标签、提交值、测试与残留 `moderator` 分支；复用现有 `POST/DELETE /admin/users/:id/roles`，不得只在自己组件里另造 `TICKET_HANDLER_ROLES` 了事。`admin/owner` 授予与撤销规则按契约（仅 `owner` 可授 `admin/owner`、不提供撤销自身）。
13. **生产页面零模拟/调试交互**：`TRY THE FLOW`、模拟状态/已解决/确认到期/并发冲突、管理视角开关、写死操作人一律删除；不能改名伪装。仅明确 lab 路由可保留，并放预览容器外工具条。
14. **客户端重编码不是杀毒**：真实 AV 对原始字节 clean 才可用；未部署验证前不启用附件、不宣称已消毒。

### 16.3 视觉与交互

15. **主操作第一眼可见**：装饰英文、口号、重复标签不能淹没“提交新工单”。工单首页保留清晰标题+主入口+精简计数。
16. **不靠缩字号掩盖排版问题**：见 §15.1 字阶；改前先量真实尺寸。
17. **不擅自降级用户喜欢的交互资产**：`REQUEST / OPEN` + TechText/Crosshair 保留；简化外层装饰可以，替换成普通按钮被否决。
18. **视觉一致**：选中态任意行一致且四边闭合；叠层实底防重影；移动端 390px 可读可用、不堆装饰小字；测试 hover 跨行移动无闪动。
19. **全局行为路由级精确约束**：工单页禁 AI 必须阻止 chunk 加载/挂载并离开恢复，不是只 display:none；原生光标用路由门禁不改全站默认。

### 16.4 工程与交付纪律

20. **定稿清 demo/lab 全域命名**并删除死 CSS/死函数/旧按钮；但不得删除 lab 测试工具自身留下的引用。
21. **改动同步测试与真实浏览器验证**：已接真实 API 后立即更新 mock 契约测试，不能留旧 fixtures 测试自欺；至少 type-check、相关 Vitest、ESLint、build、桌面 1440×900 与 390×844 明暗截图、真实账号路径。没跑完不得说“通过”，已知失败要如实列出。
22. **不静默缩减范围、不交半成品**：用户说“全部接完”就要做全；做不到早说缺什么、能否上线，不给“已实现”暗示。
23. **不留两套重复实现**：不允许两套页面/两套按钮“旧版/硬刷新新版”；唯一正式路由指向唯一正式组件。

### 16.5 路由架构

24. **URL 是页面状态与资源地址**：禁止 `activeScene/activeView/activeComponent` 本地切换冒充路由。有独立资源地址的列表/详情/队列/创建必须真实路由；抽屉/灯箱等临时浮层可本地状态。
25. **独立命名路由**：`/tickets`（我的列表）、`/tickets/:id`（本人详情）、`/tickets/manage`（处理队列）、`/tickets/manage/:id`（处理方详情）；静态 `manage` 排在 `:id` 前；新增创建/统计/附件页各自可寻址，与契约及邮件链接一致。
26. **路由参数驱动数据并响应变化**：从 props/`useRoute` 取 ID；同组件 `/tickets/a→b` 不重建时必须 `watch` 参数重新拉取并清空旧数据；旧请求用请求序号/AbortController 防串单；loading/denied/内容分开，不闪现上一张。
27. **每条路由独立守卫与 meta**：个人列表/详情 `requiresAuth`；队列/处理详情加 `requiresRoles:['admin','owner','ticket_vanilla','ticket_lobby','ticket_synthesis','ticket_website']`；全部带 `hideAiAssistant/nativeCursor/title/description`；不进公开 sitemap；邮件深链未登录超时登录后回原目标。
28. **按职责拆文件**：路由页负责参数/取数/组装；列表/详情/队列/浮层/API DTO 与错误映射/状态分落 `components/tickets`、`views`、`lib`、`stores`；不堆单文件巨物，也不造空壳。
29. **路由验收真实导航**：点击后 URL、前进后退、F5、复制新标签、邮件深链、无权直输 URL、不同 ID 连续导航；检查路由名/参数/网络端点/内容，不只 state。
30. **独立路由必须带页面外壳与 token**：曾把 `TicketDetail.vue` 裸挂到路由，脱离 `TicketsView` 的 `.tickets-page` 与 `--ticket-*` 变量，整页透明铺满、网格和页脚大字透出、栅格塌陷。正确：所有工单路由仍由 `TicketsView` 外壳承载（按 `route.params.id` 条件渲染并用 `:key`），或抽共享 shell 布局；改路由必真实截图。
31. **路由修好不等于后端完成**：只要任何页面仍读 fixtures 冒充真实数据，认领/转派/统计等就是假实现；继续按契约接完并删除假写（当前工作树工单/举报已接真实 API，保留此规则防止回退）。

### 16.6 样式与导航改版的坑（真实事故）

32. **CSS `@import` 必须在样式块最前**：曾在 `Navbar.vue` 把新规则写在两个 `@import` 之前，后续导入被浏览器忽略，导航样式整体失效、SVG 退化成整屏巨大 logo/箭头、页面样式连带崩坏。改导航/全局样式必须真实截图；`@import` 永远第一行，新规则其后；核对桌面/移动断点（移动抽屉 `max-width:896px`，桌面 `min-width:897px`）。
33. **导航抽屉（`41c05b0`、`912547b`、`02d828b`）**：桌面/移动共用三段 flex 结构（顶部 ✕ / 中段滚动区 / 底部钉底功能区）；中段由 `src/components/bits/LineSidebar.vue` 承载，slot 内带 `data-nav-item` 的链接/身份卡参与光标邻近高亮，不要在外层自造列表或引入新动画库。桌面 ≥897px 为右侧面板，移动 ≤896px 为左侧 sheet（让开 64px 顶栏）；桌面未登录不渲染抽屉触发器，登录态触发器在退出按钮右侧，移动端只保留左侧汉堡。身份卡覆盖“个人资料”行，不再重复放独立资料条目；导航不再放独立的“工单处理队列”入口。顶栏登录态恢复 `NotificationBell`（头像左侧），`TocToggles` 登录/未登录都渲染但移动端由 CSS 隐藏。
34. **抽屉开合实现细节**：桌面关闭态用 opacity/visibility 隐藏而非 `:checked` 切 `display:none`，以便 GSAP 收回动画可见；`playOpen/playClose` 每次调用实时读取当前断点决定方向，结束 `clearProps('transform')` 后由 CSS 锚定最终位置，不能用 matchMedia 预建旧方向的 timeline（会导致打开后整体位移/残影）。支持 Esc、✕、遮罩关闭并归还焦点，路由切换不抢焦点，锁滚动时配合 Lenis stop/start，断点跨越自动收起；`prefers-reduced-motion` 走静态降级。CSS `@import` 必须在样式块最前，验证真实打开/关闭、桌面与移动断点、无巨型 SVG 或 10px 小字。
35. **hover/圆角事故见 §15.1**；按钮排布事故见 §15.1 建单入口尺寸。导航改动后至少运行 `Navbar.test.ts` 并做真实浏览器交互验证。
36. **列表筛选/刷新不得把已有内容换成高度不同的骨架屏（「闪一下」事故）**：安全事件筛选点击时，队列从空态（226px）换成 4 条骨架（约 400px）再换回空态，导致下方「来源隔离与账号冻结」整块被顶下去再弹回。约定：首屏（尚无已渲染内容）才允许骨架屏；已有内容时的筛选、手动刷新、实时刷新、重试一律**软刷新**——保留原 DOM 与高度，加 `is-refreshing` 变淡并暂禁点击、`aria-busy="true"`，新结果返回原地替换；错误文案只在成功时清除。回归验证：用 CDP 给接口加延迟（如 `Network.emulateNetworkConditions` 900ms）后点击筛选/同步，采样请求在途与完成后的下方区块文档坐标，必须前后一致（桌面 1440×900 与手机 390×844 都验）；组件测试断言在途期间无 `.security-list-loading`、旧列表/卡片仍在、`is-refreshing` 与 `aria-busy` 为真。其它带筛选/刷新的列表页按同一原则处理，见 §6.3 管理后台。
