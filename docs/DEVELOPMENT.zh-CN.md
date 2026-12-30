<div align="center">

# LuminolCraft — 开发手册

LuminolCraft Minecraft 服务器官方网站

[English](DEVELOPMENT.md) · [简体中文](DEVELOPMENT.zh-CN.md) · [README](../README.zh-CN.md)

</div>

本手册按当前代码库的实际状态编写：每个页面做什么、代码在哪里、新代码要遵守哪些约定、站点如何构建与部署。手册对照源码逐节核对过，代码与手册不一致时以代码为准。

## 目录

- [1. 项目概览](#1-项目概览)
- [2. 核心功能](#2-核心功能)
- [3. 技术栈](#3-技术栈)
- [4. 环境](#4-环境)
- [5. 快速开始](#5-快速开始)
- [6. 项目结构](#6-项目结构)
- [7. 核心模块](#7-核心模块)
  - [7.1 首页](#71-首页)
  - [7.2 GSAP 动画系统](#72-gsap-动画系统)
  - [7.3 国际化（i18n）](#73-国际化i18n)
  - [7.4 主题系统](#74-主题系统)
  - [7.5 路由与导航守卫](#75-路由与导航守卫)
  - [7.6 服务器状态](#76-服务器状态)
  - [7.7 新闻系统](#77-新闻系统)
  - [7.8 Markdown 渲染管线](#78-markdown-渲染管线)
  - [7.9 SEO](#79-seo)
- [8. API 约定](#8-api-约定)
- [9. 本地存储与 Cookie](#9-本地存储与-cookie)
- [10. 配置参考](#10-配置参考)
- [11. 开发规范](#11-开发规范)
- [12. 测试](#12-测试)
- [13. 构建与部署](#13-构建与部署)
- [14. 常见问题（FAQ）](#14-常见问题faq)
- [15. 维护注意事项](#15-维护注意事项)
- [16. 贡献指南](#16-贡献指南)
- [17. 许可证](#17-许可证)
- [18. 致谢](#18-致谢)
- [19. 联系方式](#19-联系方式)

---

## 1. 项目概览

### 1.1 这是什么

LuminolCraft 是 LuminolCraft Minecraft 服务器的官方网站，服务器隶属 LuminolMC 社区。站点是 Vue 3 + TypeScript + Vite 单页应用：展示服务器实时状态、发布新闻、说明规则与支持方式，并承载完整的账号体系——登录、Minecraft 绑定、用户中心、通知、管理后台与社区助手。

### 1.2 能力

- 服务器实时状态：在线人数、在线/离线
- 新闻：列表、详情、归档三页，服务端分页、筛选、搜索，Markdown 渲染、KaTeX 公式与代码高亮
- 账号：邮箱密码登录、GitHub 登录、邮箱验证、密码重置、会话与设备管理、登录方式关联、账号注销
- Minecraft 绑定：在游戏内输入命令完成验证
- 用户中心（`/settings`）：个人资料、Minecraft 账号、账号与安全
- 管理后台（`/admin`）：用户与角色、带证据的封禁、通知、审计日志
- 站内通知（`/notifications`）：导航栏铃铛、SSE 实时推送、跨标签页同步
- 社区举报（`/report`、`/me/reports`、`/community/reports`）：玩家提交与跟踪举报，staff 投票，admin/owner 处置；队列与详情通过 SSE 实时刷新
- 工单中心（`/tickets`、`/tickets/manage`、`/admin/tickets/stats`）：本人工单、处理组队列、图片附件、状态流转与管理员统计，SSE 实时同步和小铃铛提醒
- Luminol 社区助手（`/Luminol`）：整页对话与全局悬浮弹窗
- 中英双语、亮暗双主题
- 桌面端与移动端样式分离
- GSAP 动画 + Lenis 惯性滚动，带「减少动态效果」降级
- SEO：按路由的 Open Graph 标签、canonical、构建期生成的 sitemap 与 meta 页

### 1.3 技术目标

- **性能**：路由级代码分割、vendor chunk、terser 压缩、CSS 代码分割、首页区块懒加载、构建期首屏静态壳、新闻走 HTTP 缓存（ETag 与 `stale-while-revalidate`）
- **类型安全**：严格 TypeScript，每次构建都跑 `vue-tsc`
- **安全模型**：JavaScript 里不存任何 token；会话是 HttpOnly cookie，登录态的唯一事实来源是服务端
- **响应式**：桌面与移动端 CSS 分离，动画按媒体查询降级
- **国际化**：中文随主包发布，英文按需加载，选择持久化到 `localStorage`
- **SEO**：Open Graph、canonical、sitemap、按路由的静态 meta 页

### 1.4 读者

站点维护者与贡献者，以及想了解 Vue 3 + GSAP 架构的前端开发者。

---

## 2. 核心功能

### 2.1 服务器状态

首页 Hero 正下方是 `StatusSection.vue`，展示服务器是否在线与在线人数。`useServerStatus` 每 30 秒轮询一次 mcstatus.io 公共状态 API，超时 8 秒；首次请求不阻塞渲染。详见 [§7.6](#76-服务器状态)。

### 2.2 新闻系统

列表（`/news`）、详情（`/news/:slug`，旧地址 `/NewsDetail?id=`）、归档（`/news/archive`）。服务端分页（每页 6 条）、六个分类、标签筛选、全文搜索、「只看重要」开关，全部存在 URL 里。正文由 unified/remark/rehype 管线渲染，支持 KaTeX 与代码高亮。图片点开是 GSAP Flip 驱动的灯箱。详见 [§7.7](#77-新闻系统) 与 [§7.8](#78-markdown-渲染管线)。

### 2.3 首页

`Home.vue` 同步渲染 `HeroSection` 与 `StatusSection`。折叠线以下全部是 `AsyncSection` 壳：先占高，进入视口 1600px 内预取 chunk，就绪后 180ms 淡入。

按 DOM 顺序，异步区块依次是：

1. `ConnectFlowCanvas` —— 进服流程：QQ 群、服务器地址、第一步
2. `SectionBreak`（motif `scale`）
3. `BansPublicSection` —— 封禁公示
4. `SectionBreak`（motif `dots`）
5. `ShowcaseSection` —— 滚动叙事
6. `GallerySection` —— 截图
7. `SectionBreak`（motif `contour`）
8. `SvgContourSection` —— 带地标的世界地图
9. `SvgTimelineSection` —— 服务器时间线
10. `SectionBreak`（motif `wave`）
11. `CompareSection` —— 前后对比
12. `TeamSection` —— 团队成员

详见 [§7.1](#71-首页)。

### 2.4 多语言

基于 `vue-i18n` 组合式 API（`legacy: false`）的中英双语。中文包随主包发布，英文包按需加载。`localStorage.locale` 为 `en` 时默认英文，否则默认中文，缺失键回退英文。切换逻辑是 `src/composables/useI18n.ts` 的 `toggleLang()`；调用它的按钮在 `TocToggles.vue` 里，目前隐藏。详见 [§7.3](#73-国际化i18n)。

### 2.5 主题切换

亮暗双主题，载体是 `html[data-theme]` 属性；`theme` cookie 不是 `light` 时默认暗色。切换用 View Transitions API 做像素化圆形揭示，不支持时回退为遮罩淡出。选择写入 `theme` cookie，有效期一年。详见 [§7.4](#74-主题系统)。

### 2.6 GSAP 动画系统

GSAP 注册 8 个插件（线上实际用到 4 个），`gsap.matchMedia()` 负责触屏与「减少动态效果」降级，Lenis 惯性滚动由单一 ticker 驱动。详见 [§7.2](#72-gsap-动画系统)。

### 2.7 SEO

- 按路由的 Open Graph 标签（标题、描述、图片、类型、URL）与 Twitter Card，在 `src/bootstrap.ts` 注入
- canonical 去掉查询串
- `robots: index, follow`
- 构建后生成 sitemap（`src/utils/generate-sitemap.ts`）
- 构建后生成按路由与按新闻的静态 meta 页（`src/utils/generate-meta-pages.ts`）

详见 [§7.9](#79-seo)。

### 2.8 响应式

桌面与移动端 CSS 分文件（`src/styles/desktop/` 与 `src/styles/mobile/`）。动画阈值：交互与 Lenis 为 769px，pin 类滚动动画为 1024px，每个分支都有「减少动态效果」回退。

### 2.9 统计

Umami 统计，在 `src/bootstrap.ts` 经 `@unhead/vue` 注入。脚本只在生产构建里加入，`pnpm dev` 的本地流量不会进统计面板。

### 2.10 认证与账号安全

账号体系基于 Better Auth（`src/lib/auth-client.ts`、`src/stores/auth.ts`）：

- **邮箱密码注册与登录**，错误按结构化 code 分支
- **邮箱验证门禁**：未验证账号不能登录；登录页提供重发按钮，60 秒冷却；注册后页面每 4 秒轮询一次、最长 15 分钟，邮件链接被打开后自动登录
- **GitHub 登录**：整页跳转授权
- **QQ 登录**：登录页上是置灰占位；QQ 目前只用于账号关联
- **记住我**：延长会话有效期
- **忘记 / 重置密码**：走邮件链接，token 不落客户端
- **会话与设备管理**：列出会话、吊销单个会话、全部下线；吊销当前会话会立即清空本地状态
- **登录方式关联与解除**：QQ 与 GitHub；最后一种登录方式不可解除
- **第三方账号补全**：无密码的第三方注册账号可设置邮箱与密码
- **账号注销**：自助、不可逆，多步确认
- **跨标签页同步**：一个标签页登录或退出时写 `localStorage` 信号，其他标签页重新校验会话并修正路由
- **JavaScript 里没有 token**：会话是服务端管理的 HttpOnly cookie，Pinia store 只是 UI 缓存

### 2.11 用户中心（`/settings`）

侧边栏布局，三个子路由，均需登录：

- **个人资料**：修改用户名与邮箱；头像取自最早绑定的主号（Minecraft 账号）的皮肤，经 mc-heads.net 生成
- **Minecraft**（仅 Java 版）：
  - 只填游戏名（3–16 位字母、数字、下划线，区分大小写）
  - 两步验证：提交后签发绑定票据，玩家以该名字进入服务器大厅并输入 `/v <票据>`；票据最长 10 分钟有效
  - 同一时间只能有一个进行中的绑定，再次提交会显示冲突引导
  - 进行中的状态镜像到 `localStorage`（`mc-pending-bind`），刷新或换标签页都能恢复引导
  - 取消方式是把票据拖进碎纸机，或聚焦后按 Delete；取消请求因网络失败时本地仍退出引导态，过期的 pending 由后端自愈清理
  - 最早绑定的 Minecraft 账号就是主号，头像取它的皮肤
- **账号与安全**：会话与设备、已关联的登录方式、账号注销

### 2.12 管理后台（`/admin`）

独立控制台布局，不带站点导航，由 `requiresAuth` 与 `requiresPermission('admin:access')` 把守：

- **用户**：分页列表（每页 20 条）与用户详情；授予与撤销角色；强制解绑用户的 Minecraft 账号
- **封禁**：新建、修改、撤销封禁（永久或限时），可上传证据；后端单文件上限 5 MiB，浏览器内先压到 4.5 MiB 目标，超过 20 MiB 的输入直接拒收
- **通知**：向全员或指定用户发布公告或警示；查看并删除已发批次
- **审计日志**：可筛选的敏感操作记录
- **`/admin/forbidden`**：无管理角色的用户看到的 403 视图

> 前端校验只服务于 UI（入口可见性、路由守卫）。真正的鉴权永远由后端 API 强制执行。

社区举报队列不放进 `/admin` 父路由：`/admin` 仍只允许 `admin` / `owner`，而 `/community/reports` 是独立的 `staff` 及以上路由。

### 2.13 通知

导航栏铃铛与通知中心页 `/notifications`。store（`src/stores/notifications.ts`）从 `GET /api/v1/notifications/stream` 接收 SSE 推送，以 REST 接口（未读数、分页列表、已读回执）为准，并通过 `BroadcastChannel` 把推送与已读状态同步到其他标签页。列表第 1 页额外带置顶公告：未读、重要、未过期的新闻，渲染成独立分块（最多 3 条，窄屏 2 条）。新闻发布后默认作为公告 72 小时，除非设置了更长的 `noticeExpiresAt`。工单等业务产生的 `inbox.changed` 只是轻量刷新信号：store 收到后 debounce 重新拉取 REST，不把信号当通知内容；服务端生成的 `type: 'ticket'` 条目在铃铛与通知中心与其他通知统一展示，点击进入对应工单；已读与 `read-all` 仍以服务端返回为准。

### 2.14 Luminol 助手

社区助手，整页对话在 `/Luminol`，另有全局悬浮弹窗（`AiChatPopover.vue`，由 `App.vue` 空闲时挂载）。两者共用 `src/lib/ai-chat.ts`：用 `fetch` + `ReadableStream` 逐帧读取同源接口 `/api/v1/ai/chat` 的响应流，前端不持有任何密钥。输入框草稿、活跃轨迹与上次访问标记持久化在 `localStorage`。

### 2.15 社区举报

- **玩家侧**：`/report` 提交目标玩家、类别、说明、可选外链和最多 3 个附件；`/me/reports` 只显示当前用户自己的举报、状态与对举报人可见的结案说明。
- **提交顺序**：先 `POST /api/v1/me/reports` 建立举报，再逐个上传到 `/api/v1/me/reports/:id/evidence`。附件上传失败不会撤销已创建的举报；表单保留失败附件，可只重试失败项，不重复建单或上传已成功的附件。
- **社区队列**：`/community/reports` 独立于 `/admin`。`staff` 及以上可查看队列、详情、附件并投票；投票仅供参考，不自动处罚。只有 `admin` / `owner` 显示封禁/驳回处置控件；旧 `moderator` 角色已移除。
- **实时同步**：`src/lib/report-stream.ts` 提供 SSE 连接、事件解析、指数退避和断线低频兜底；`CommunityReportsView` 同时订阅 `GET /api/v1/reports/queue/stream` 与当前选中举报的 `GET /api/v1/reports/:id/stream`。事件只有 `reportId`、`revision`、`event`、`occurredAt` 等最小信号，不含举报正文、证据、投票理由或内部备注；收到更高 `revision` 后合并刷新当前队列、统计和详情，票数/状态无需手动刷新。投票或处置返回 `REPORT_STATE_CONFLICT` 时自动重取最新状态；后台刷新不抢当前选中项、不清空处置草稿；SSE 不可用时自动降级兜底刷新。
- **字段与安全**：staff 响应不含目标 UUID、内部备注或逐票明细；仅 `admin` / `owner` 可看到处置所需字段。附件通过带会话 Cookie 的 `/api/v1/media/report-evidence/:id` 读取，不持久化到浏览器。最终权限、字段过滤和事件授权仍由后端执行。
- 状态为 `pending`、`banned`、`rejected`；类别为 `cheat`、`steal`、`grief`、`insult`、`spam`、`exploit`、`other`。实现见 `src/views/reports/`、`src/components/reports/`、`src/lib/report-stream.ts` 与 `src/types/nexus.ts`；测试覆盖提交/附件重试、我的举报、队列角色控件和 SSE 实时刷新。

### 2.16 工单中心

- **路由与入口**：`/tickets`（本人列表，`requiresAuth`）、`/tickets/:id`（本人详情）、`/tickets/manage`（当前负责组队列）、`/tickets/manage/:id`（处理方详情，`requiresRoles` 为 `admin/owner/ticket_*`）；`/admin/tickets/stats` 仅管理后台。处理角色访问 `/tickets` 默认进入处理队列，`/tickets?mine=1` 显式查看本人提交；队列页提供“我的工单”入口。
- **真实 API**：本人在 `/me/tickets` 建单/列表/详情/公开回复/确认/重开；处理方在 `/tickets` 读队列、认领/取消认领、回复（`visibility: public | internal`）与状态流转；管理员可指派/转派并读取 `/admin/tickets/stats`。`src/lib/tickets.ts` 是 API/DTO/错误码映射的唯一客户端层，写成功后用服务端返回的详情与 `revision` 替换本地视图；未接的写操作不得本地假成功。
- **附件**：最多 4 张静态图片（单张原始上限 20 MiB）；选择后先 `POST /api/v1/me/ticket-attachments` 获取草稿，提交建单/回复时绑定 `attachmentIds`；附件内容用带会话 Cookie 的 `GET /api/v1/ticket-attachments/:id/content` 以 blob 展示，`DELETE /api/v1/me/ticket-attachments/:id` 仅本人未绑定草稿可删。前端必须显示服务端的安全扫描/图片校验/存储失败等真实错误，不用浏览器重编码冒充杀毒，不拼对象存储直链。
- **实时同步**：`TicketDetail.vue` 按视角订阅 `GET /api/v1/me/tickets/:id/stream` 或 `GET /api/v1/tickets/:id/stream`；事件仅带 `ticketId/revision/event`，收到更高 `revision` 后在 80ms 内合并静默重取详情并忽略旧/重复事件。SSE 断开按指数退避重连，断开期间页面可见时 30 秒兜底轮询，恢复后停止；写操作响应优先，不能被旧 GET/SSE 响应覆盖。SSE 失败时静默降级，不阻断工单写入。
- **小铃铛**：工单服务端在变化后向通知流发送 `inbox.changed` 轻量信号，通知 store 收到后按 REST 对账；`type: 'ticket'` 的服务端提醒项与其他通知并列展示并可跳转工单；前端不自行拼装敏感正文，不把每条回复写入本地通知数组。
- **权限与角色**：`user` / `staff` 只可操作本人发起的工单；`ticket_*` 按当前负责组并集处理，`admin` / `owner` 管理全局但不自动获得某组认领资格。角色管理使用 8 个最终角色（`user`、`staff`、`admin`、`owner` 与四个 `ticket_*`），不得再出现旧 `moderator` 选项。
- **代码与测试**：实现位于 `src/views/TicketsView.vue`、`src/views/admin/TicketStatsView.vue`、`src/components/tickets/`、`src/lib/tickets.ts`；测试覆盖 `TicketPortal`、`TicketDetail`（含 SSE/事件合并）、`TicketQueue`、`TicketAttachmentPicker`、`TicketRequestEntry/Overlay`、`TicketStatsView` 与 `tickets` client。测试使用 mock API，不等同真实后端/邮件/扫描服务上线验收。

---

## 3. 技术栈

### 3.1 运行时依赖

| 依赖                                                        | 版本             | 用途                                                       |
| ----------------------------------------------------------- | ---------------- | ---------------------------------------------------------- |
| `vue`                                                       | ^3.5.25          | UI 框架                                                    |
| `vue-router`                                                | ^4.6.3           | 路由                                                       |
| `pinia`                                                     | ^3.0.4           | 状态管理                                                   |
| `vue-i18n`                                                  | ^9.14.4          | 国际化                                                     |
| `@unhead/vue`                                               | ^1.9.5           | `<head>` 管理：Open Graph 标签、Umami 脚本                 |
| `@vueuse/core`                                              | ^14.4.0          | 组合式工具（新闻列表、通知铃铛、部分 `bits` 组件）         |
| `better-auth`                                               | ^1.7.2           | 认证客户端                                                 |
| `axios`                                                     | ^1.20.0          | 业务 API 客户端（`src/lib/api.ts`）                        |
| `gsap`                                                      | ^3.15.0          | 动画                                                       |
| `lenis`                                                     | ^1.3.25          | 惯性滚动                                                   |
| `three`                                                     | ^0.187.0         | Hero 立体模型、lab 页面、`bits/PaperCrumple`                |
| `ogl`                                                       | 1.0.11           | `bits` 与 `home/fx` 的 WebGL 特效                          |
| `motion-v`                                                  | ^2.8.0           | `bits` 与 `RevealCard` 的 Vue 动效原语                     |
| `reka-ui`                                                   | ^2.10.5          | 管理端封禁视图的无头 UI 原语                                |
| `v-calendar`                                                | ^3.1.2           | 审计日志的日期选择（已打补丁，见 `patches/`）              |
| `@hugeicons/core-free-icons` · `@hugeicons/vue`             | ^4.3.5 / ^1.0.8  | 图标                                                       |
| `unified`                                                   | ^11.0.5          | Markdown 管线核心                                          |
| `remark-parse` · `remark-gfm` · `remark-math` · `remark-directive` | ^11 / ^4 / ^6 / ^4 | Markdown 解析（GFM、公式、指令）                  |
| `remark-rehype`                                             | ^11.1.2          | mdast 转 hast                                              |
| `rehype-slug` · `rehype-autolink-headings`                  | ^6.0.0 / ^7.1.0  | 标题 id 与锚点链接                                         |
| `rehype-katex`                                              | ^7.0.1           | 公式渲染（KaTeX ^0.16.27）                                 |
| `rehype-highlight`                                          | ^7.0.2           | 代码高亮（经 lowlight 调用 highlight.js ^11.11.1）         |
| `rehype-sanitize`                                           | ^6.0.0           | HTML 白名单                                                |
| `rehype-stringify`                                          | ^10.0.1          | hast 转 HTML                                                |
| `unist-util-visit`                                          | ^5.1.0           | 自定义 rehype 插件的树遍历                                 |
| `@ffmpeg/ffmpeg` · `@ffmpeg/util`                           | ^0.12.15 / ^0.12.2 | 浏览器内视频与 GIF 证据转码（动态 import）               |
| `@jsquash/avif` · `@jsquash/webp`                           | ^2.1.1 / ^1.5.0  | 证据图片重编码（动态 import）                              |

仍在 `package.json` 里、但已不在活跃路径上的运行时依赖：

| 依赖                       | 版本      | 状态                                                                      |
| -------------------------- | --------- | ------------------------------------------------------------------------- |
| `marked`                   | ^17.0.1   | 只被未挂载的 `MarkdownRenderer.vue` 引用                                  |
| `chart.js`                 | ^4.5.1    | 只被 `MarkdownRenderer.vue` 引用                                          |
| `katex` · `highlight.js`   | —         | 只有 `MarkdownRenderer.vue` 直接引用；线上管线经 rehype 插件间接使用      |
| `lodash`                   | ^4.17.21  | 没有运行时 import，只有 `src/shims-vue.d.ts` 里的类型声明                 |
| `hast`                     | ^1.0.0    | 只用类型（`renderer.ts` 里 `import type … from 'hast'`）                  |
| `@unhead/ssr`              | ^2.0.19   | 没有引用；站点是纯 SPA                                                    |

### 3.2 开发依赖

| 依赖                                                       | 版本              | 用途                             |
| ---------------------------------------------------------- | ----------------- | -------------------------------- |
| `vite`                                                     | ^7.2.4            | 构建工具                         |
| `@vitejs/plugin-vue`                                       | ^6.0.2            | Vue SFC 支持                     |
| `vite-plugin-vue-devtools`                                 | ^8.0.5            | 开发者工具                       |
| `typescript`                                               | ~5.9.0            | 类型检查                         |
| `vue-tsc`                                                  | ^3.2.1            | Vue 类型检查                     |
| `vitest`                                                  | ^4.0.14           | 单元测试                         |
| `@vue/test-utils`                                          | ^2.4.6            | Vue 测试工具                     |
| `jsdom` · `@types/jsdom`                                   | ^27.2.0           | 测试 DOM 环境                    |
| `eslint` · `eslint-plugin-vue` · `@vitest/eslint-plugin`   | ^9.39.1           | 代码检查                         |
| `@vue/eslint-config-typescript` · `@vue/eslint-config-prettier` | ^14.6.0 / ^10.2.0 | ESLint 预设                 |
| `prettier`                                                 | 3.6.2             | 格式化                           |
| `terser`                                                   | ^5.44.1           | 压缩                             |
| `tsx`                                                      | ^4.21.0           | 运行 sitemap 与 meta 生成脚本    |
| `sitemap`                                                  | ^9.0.0            | sitemap 生成                     |
| `npm-run-all2`                                             | ^8.0.4            | 并行脚本执行器（`run-p`）        |
| `unhead`                                                   | 2.1.1             | Unhead 工具链                    |
| `jiti`                                                     | ^2.6.1            | TypeScript 配置加载              |
| `@tsconfig/node24` · `@vue/tsconfig`                       | —                 | 共享 TypeScript 配置             |
| `@types/node` · `@types/hast` · `@types/three`             | —                 | 类型定义                         |

### 3.3 GSAP 插件

统一在 `src/gsap/plugin-setup.ts` 注册：

| 插件               | 用途             | 线上是否使用                     |
| ------------------ | ---------------- | -------------------------------- |
| `ScrollTrigger`    | 滚动触发动画     | 是                               |
| `ScrollToPlugin`   | 平滑滚动动画     | 否（只注册）                     |
| `SplitText`        | 文本拆分动画     | 是（`useSplitText`）             |
| `Flip`             | 布局过渡动画     | 是（`useLightbox`）              |
| `CustomEase`       | 自定义缓动曲线   | 是（`src/gsap/config/easings.ts`） |
| `DrawSVGPlugin`    | SVG 绘制动画     | 否（只注册）                     |
| `MotionPathPlugin` | 路径运动动画     | 否（只注册）                     |
| `MorphSVGPlugin`   | SVG 变形动画     | 否（只注册）                     |

> `SplitText`、`CustomEase`、`DrawSVGPlugin`、`MorphSVGPlugin` 曾是付费 Club 插件；GSAP 3.13 起随官方 npm 包免费提供。

---

## 4. 环境

### 4.1 前置要求

| 项目     | 版本                      | 说明                                                                                     |
| -------- | ------------------------- | ---------------------------------------------------------------------------------------- |
| Node.js  | `^20.19.0` 或 `>=22.12.0` | `package.json` 的 `engines` 字段                                                         |
| 包管理器 | pnpm 11 及以上            | 部署固定 12.8.1；`pnpm-workspace.yaml` 里的 `patchedDependencies` 与 `allowBuilds` 从 pnpm 11 起才从 workspace 文件读取 |
| Git      | 任意                      |                                                                                          |
| 浏览器   | 现代常青浏览器            |                                                                                          |

### 4.2 安装

```bash
git clone https://github.com/LuminolCraft/craft.luminolsuki.moe.git
cd craft.luminolsuki.moe
pnpm install
```

`pnpm install` 只运行 `pnpm-workspace.yaml` 的 `allowBuilds` 里放行的依赖构建脚本（`esbuild` 与 `vue-demi`）。lockfile 为 `lockfileVersion: 9.0`。

### 4.3 验证

```bash
node -v    # v20.19.0 及以上
pnpm -v    # 11.x 及以上
```

---

## 5. 快速开始

### 5.1 启动开发服务器

```bash
pnpm dev
```

服务器监听 `http://127.0.0.1:51640` 并自动打开浏览器。用 `127.0.0.1`，不要用 `localhost`：host 固定绑 IPv4 回环，Windows 上 `localhost` 往往先解析到 `::1`，而服务器并不监听它。

账号、新闻、管理端等数据需要后端 API。`.env.development` 未设置 `VITE_API_BASE_URL` 时，请求发往 `http://127.0.0.1:8787`（见 [§10.5](#105-环境变量)）。

### 5.2 命令一览

| 命令                        | 作用                                                        |
| --------------------------- | ----------------------------------------------------------- |
| `pnpm dev`                  | 启动开发服务器，`127.0.0.1:51640`                           |
| `pnpm build`                | 类型检查、构建应用与首屏壳、生成 sitemap 与 meta 页         |
| `pnpm preview`              | 预览生产构建                                                |
| `pnpm test:unit`            | Vitest 监听模式（单次运行用 `pnpm test:unit -- --run`）     |
| `pnpm type-check`           | TypeScript 类型检查（`vue-tsc --build`）                    |
| `pnpm lint`                 | ESLint 检查并自动修复                                       |
| `pnpm format`               | Prettier 格式化 `src/`                                      |
| `pnpm generate-sitemap`     | 只生成 sitemap                                              |
| `pnpm build-only`           | 只构建，不做类型检查、sitemap 与 meta 页                    |
| `pnpm build:shell`          | 构建首屏壳并注入 `dist/index.html`                          |
| `pnpm check:budget`         | 首屏 JavaScript 体积门禁（先跑 `pnpm build-only`）          |
| `pnpm check:home:*`         | `tools/home-check/` 下的首页回归脚本（截图、滚动、指针、主题、角标、报错、清理） |

### 5.3 生产构建

```bash
pnpm build
```

构建按以下顺序执行：

1. `prebuild` —— `scripts/fetch-ffmpeg-core.mjs` 拉取或校验 ffmpeg wasm 核心
2. `type-check` 与 `build-only` 并行（`run-p`）
3. `build-only` = `vite build`（客户端），随后 `build:shell`（SSR 构建 `src/shell/entry.ts`，再由 `scripts/inject-shell.mjs` 注入）
4. `tsx src/utils/generate-sitemap.ts` —— 生成 `dist/sitemap.xml`
5. `tsx src/utils/generate-meta-pages.ts` —— 为静态路由与新闻生成 `dist/<路由>/index.html`

详见 [§13](#13-构建与部署)。

### 5.4 运行测试

```bash
pnpm test:unit            # 监听模式
pnpm test:unit -- --run   # 单次运行
```

当前工作树有 41 个 `*.test.ts` 文件，见 [§12](#12-测试)。

### 5.5 检查与格式化

```bash
pnpm lint     # ESLint 检查并修复
pnpm format   # Prettier 格式化 src/
```

---

## 6. 项目结构

### 6.1 目录树

```text
craft.luminolsuki.moe/
├── .github/workflows/         # build-ffmpeg-core.yml（手动或打 tag 触发，编译 ffmpeg wasm 核心）
├── patches/                   # v-calendar@3.1.2.patch
├── public/                    # images/（WebP、AVIF、worlds/、email/）· favicon.ico · robots.txt
│                              # ffmpeg/ 不入库，由 prebuild 拉取
├── scripts/                   # fetch-ffmpeg-core.mjs · build-ffmpeg-core.sh · check-perf-budget.mjs · inject-shell.mjs
├── tools/home-check/          # 首页回归脚本
├── docs/                      # 本手册（中英两份）
├── src/
│   ├── main.ts                # 入口：旧域名渲染迁移说明，否则动态 import('./bootstrap')
│   ├── bootstrap.ts           # 应用启动：i18n、GSAP、Lenis、插件、Umami、Open Graph
│   ├── legacy-notice.ts       # 旧域名的静态迁移说明页
│   ├── App.vue
│   ├── components/
│   │   ├── home/              # sections/ · fx/ · hero/ · team/ · HeroScrollCue.vue
│   │   ├── news/              # NewsCard · NewsSearch · NewsPagination · NewsSkeleton · LayoutToggle
│   │   ├── bits/              # 源自 Vue Bits 的交互组件
│   │   ├── auth/              # AuthSplitLayout · AuthField · AuthButton · LinkedAccounts · SessionListItem
│   │   ├── account/           # DangerZone · MergeGuideBanner · ChangePassword · PasswordField
│   │   ├── admin/             # AdminLayout · BanListTable
│   │   ├── settings/          # SettingsLayout
│   │   ├── common/            # AsyncSection · CursorLayer · ToastHost · ImageSkeleton · RevealCard …
│   │   ├── ai/                # AiChatPopover · AiMessageContent · AiInlineTokens
│   │   ├── birthday/          # BirthdayCake · BirthdayGreeting
│   │   ├── hero-lab/ · hero-lab3d/   # 临时对照页
│   │   ├── Navbar.vue · Footer.vue · NotificationBell.vue · TocToggles.vue · SidebarToc.vue
│   │   ├── UserAvatar.vue · CookieConsentBanner.vue · SegmentedControl.vue
│   │   └── ColorSchemeSwitcher.vue · MarkdownRenderer.vue   # 旧组件，无引用
│   ├── composables/           # 24 个 composable（见 §6.3）
│   ├── config/                # app-config · home-content · team-members · ui-fx · world-map · evidence-upload
│   │                          # home-layout.ts 属于旧布局链
│   ├── directives/lenisScroll.ts
│   ├── gsap/                  # index · defaults · match-media · plugin-setup · config/(durations, easings, staggers)
│   ├── i18n/                  # index.ts · locales/(zh.ts, en.ts)
│   ├── lib/                   # api · api-base · auth-client · paged · minecraft · skin · audit · admin-user
│   │                          # ai-chat · ai-markdown · ai-url · evidence-image · confetti · contour · username …
│   ├── router/index.ts
│   ├── shell/                 # 构建期 SSR 首屏壳：HomeShell.vue · entry.ts · shell-css.ts
│   ├── stores/                # auth · authorization · nexus · notifications · toast · counter（旧脚手架）
│   ├── styles/                # desktop/ · mobile/ · theme-colors.css · typography.css
│   │                          # vercel-design-system.css · fonts.css · gsap-splittext.css · responsive.css · grid-backdrop.css
│   ├── bits/                  # bits-tokens · bits-motion · fx-lost · BitsFxGate.vue · CountUp.vue
│   ├── types/                 # auth · news · nexus · notification
│   ├── utils/                 # generate-sitemap · generate-meta-pages · internalPath · lenisInstances
│   │                          # dom-snapshot · idle-activity · utils · markdown/(renderer, toc) · news/(news-api, news-query)
│   ├── vendor/                # canvas-confetti.esm.js 及其类型声明
│   ├── views/                 # Home · News · NewsDetail · NewsArchive · SimpleRules · Support · Archive
│   │                          # LuminolChat · NotificationsView · NotFound · Login · Register · ForgotPassword
│   │                          # ResetPassword · VerifyEmail · AccountSecurity · HeroLab · HeroLab3D
│   │                          # auth/LinkAccountError · settings/(ProfileView, MinecraftView)
│   │                          # admin/(UsersView, UserDetail, BansView, AuditView, ForbiddenView,
│   │                          #         NotificationComposeView, SentNotificationsView)
│   ├── env.d.ts · shims-vue.d.ts
├── index.html · netlify.toml · package.json · pnpm-workspace.yaml
├── vite.config.ts · vite.shell.config.ts · vitest.config.ts · vitest.setup.ts
└── .env.example · .env.development · .env.production
```

### 6.2 架构图

```mermaid
graph TB
    subgraph View["视图层 (views/)"]
        Home["Home.vue<br/>Hero + Status + AsyncSection 壳"]
        News["News · NewsDetail · NewsArchive"]
        Auth["Login · Register · ForgotPassword<br/>ResetPassword · VerifyEmail"]
        Settings["settings/ (Profile · Minecraft) · AccountSecurity"]
        Admin["admin/ (Users · Bans · Notifications · Audit)"]
        Misc["SimpleRules · Support · Archive · LuminolChat<br/>NotificationsView · NotFound"]
    end

    subgraph Component["组件层 (components/)"]
        Chrome["Navbar · Footer · NotificationBell · TocToggles"]
        HomeUI["home/sections · home/fx · home/hero · bits"]
        NewsUI["news/* · SidebarToc"]
        AuthUI["auth/* · account/*"]
        AiUI["ai/AiChatPopover"]
    end

    subgraph State["状态层 (stores/)"]
        AuthStore["auth.ts<br/>(会话 UI 缓存)"]
        AuthzStore["authorization.ts<br/>(角色 / 权限)"]
        NexusStore["nexus.ts<br/>(MC 账号 / 封禁)"]
        NotifyStore["notifications.ts<br/>(SSE + REST + BroadcastChannel)"]
    end

    subgraph Lib["客户端层 (lib/)"]
        AuthClient["auth-client.ts<br/>(Better Auth 客户端)"]
        ApiClient["api.ts<br/>(axios 客户端)"]
        ApiBase["api-base.ts<br/>(基地址解析)"]
        AiClient["ai-chat.ts<br/>(fetch + SSE)"]
    end

    subgraph Data["数据源"]
        ApiSvc["同源 /api/v1<br/>(业务 API、Better Auth、AI 对话、<br/>通知流)"]
        McSrv["mcstatus.io API"]
    end

    subgraph Tool["工具层"]
        GSAP["gsap/ · Lenis"]
        Composables["composables/"]
        I18n["i18n/"]
        Styles["styles/theme-colors.css"]
        Renderer["utils/markdown/renderer.ts"]
        Shell["shell/ (构建期首屏壳)"]
    end

    Home --> HomeUI --> GSAP
    Home --> McSrv
    News --> NewsUI --> Composables
    News --> Renderer
    Settings --> NexusStore
    Admin --> NexusStore
    Auth --> AuthUI --> AuthStore
    Misc --> AiUI --> AiClient
    Chrome --> NotifyStore
    AuthStore --> AuthClient
    AuthzStore --> ApiClient
    NexusStore --> ApiClient
    NotifyStore --> ApiClient
    AuthClient --> ApiBase
    ApiClient --> ApiBase
    AiClient --> ApiBase
    ApiBase --> ApiSvc
    Router["router 守卫"] --> AuthStore
    Router --> AuthzStore
    Chrome --> I18n
    HomeUI --> Styles
```

### 6.3 关键目录说明

| 目录                               | 说明                                                                                          |
| ---------------------------------- | --------------------------------------------------------------------------------------------- |
| `src/lib/`                         | 两个 API 客户端（Better Auth 与 axios）、基地址解析、分页归一化、Minecraft 与皮肤工具、审计工具、证据图片压缩、AI 对话客户端 |
| `src/stores/`                      | `auth`（会话 UI 缓存）、`authorization`（角色与权限）、`nexus`（用户域数据）、`notifications`、`toast` |
| `src/types/`                       | 共享领域类型：`auth`、`news`、`nexus`、`notification`                                          |
| `src/composables/`                 | 24 个 composable：GSAP 与动效（`useGsap`、`useScrollTrigger`、`useSplitText`、`useLightbox`）、首页揭示（`useHomeAnimations`）、新闻（`useNewsData`、`useNewsPagination`、`useNewsDetail`）、服务器状态（`useServerStatus`）、Cookie（`useCookieConsent`）、UI 微交互（`useUiFx`、`useCustomCursor`、`useMagneticCornerHover`）、AI 对话（`useAiChat`、`useActivityTrail`、`useComposeDraft`）、i18n（`useI18n`） |
| `src/config/`                      | 集中配置：应用配置、首页内容、团队数据、UI 微交互、世界地图地标、证据上传                      |
| `src/gsap/`                        | GSAP 模块：插件注册、默认值、matchMedia 注册表、时长、缓动、错峰                              |
| `src/shell/`                       | 首屏壳，构建期渲染后注入 `dist/index.html`                                                   |
| `src/utils/markdown/`              | unified 渲染管线与目录（TOC）生成器                                                           |
| `src/utils/news/`                   | 新闻 HTTP 层与 URL 查询到类型化查询的转换；没有客户端缓存                                     |
| `src/styles/desktop/` 与 `mobile/` | 桌面与移动端样式，分文件维护                                                                  |
| `src/i18n/locales/`                | 中英翻译文件，各 23 个顶级模块                                                                |

---

## 7. 核心模块

### 7.1 首页

#### 7.1.1 组成

`Home.vue` 静态导入 `HeroSection` 与 `StatusSection`，首帧与导航栏、页脚同帧渲染。折叠线以下的区块全部包在 `AsyncSection`（`src/components/common/AsyncSection.vue`）里。

#### 7.1.2 AsyncSection

- 壳首帧即渲染，`min-height` 取自 `Home.vue` 设置的 `--lazy-min-h`，内容补入时布局不跳动
- 壳进入视口 1600px 内时预取 chunk；`window.load` 之后按 DOM 顺序逐个补载剩余壳，快拖滚动条也不会撞见空壳
- 等待期显示骨架屏，没有手动重试按钮
- import 失败自动退避重试，共 3 次（600ms、1600ms）；仍失败则整页刷新一次，冷却 60 秒记录在 `sessionStorage`，避免 chunk 真缺失时无限刷新
- 内容 180ms 淡入；`prefers-reduced-motion` 下跳过淡入与骨架扫光

#### 7.1.3 揭示动画

`useHomeReveal`（`src/composables/useHomeAnimations.ts`）扫描页面的 `[data-reveal]` 与 `[data-compare-img]` 元素并注册 ScrollTrigger。晚到的区块挂载时调用 `registerLateSection(el)`：仍在视口外的元素照常滚动揭示，已在视口内或已滚过的元素直接终态，`WeakSet` 去重防止双重动画。

#### 7.1.4 内容来源

- `src/config/home-content.ts` —— QQ 群链接、服务器地址、Hero 文案（静态壳也用它）、截图池、演示区阶段
- `src/config/team-members.ts` —— 团队成员
- `src/config/world-map.ts` —— 等高线地图的地标
- `src/i18n/locales/*` —— 区块文案

#### 7.1.5 旧布局链

`LayoutCSections.vue` 已没有任何地方引用。跟着它一起退出渲染路径的还有 `FeaturesSection.vue`、`ServersSection.vue`、`TeamArtistic.vue`、`TeamCinema.vue`、`TeamBento.vue` 与 `src/config/home-layout.ts`。`CtaSection.vue`、`RulesTocSection.vue`、`ConnectFlowSection.vue` 同样没有任何引用。旧布局链里仍有仓库中唯一的 pin-scrub 动画。依赖其中任何内容之前，先重新接线或删除它们。

### 7.2 GSAP 动画系统

#### 7.2.1 插件注册与默认值

`setupGsap()` 注册 `src/gsap/plugin-setup.ts` 里的全部插件，在 `src/bootstrap.ts` 调用一次。全局默认值（`src/gsap/defaults.ts`）：

```typescript
gsap.defaults({
  duration: 0.6,
  ease: 'power2.out',
  overwrite: 'auto',
})
```

#### 7.2.2 Lenis 惯性滚动

`src/bootstrap.ts` 在 `gsap.matchMedia()` 里创建窗口级 Lenis 实例：

```typescript
// src/bootstrap.ts（简化）
lenisMm.add(
  {
    isDesktop: '(min-width: 769px) and (pointer: fine)',
    reduceMotion: '(prefers-reduced-motion: reduce)',
  },
  (context) => {
    const { isDesktop, reduceMotion } = context.conditions!
    if (!isDesktop || reduceMotion) return // 触屏与「减少动态效果」保持原生滚动

    globalLenis = new Lenis({
      duration: 1.2,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1.2,
      touchMultiplier: 1.5,
      prevent: (node) => { /* 内部可滚动容器保持原生滚动 */ },
    })

    globalLenis.on('scroll', ScrollTrigger.update)
    lenisInstances.push(globalLenis)

    // 一个 gsap.ticker 回调驱动全部 Lenis 实例
    //（全局实例与 v-lenis-scroll 创建的容器实例）
    gsap.ticker.add((time) => {
      lenisInstances.forEach((instance) => instance.raf(time * 1000))
    })

    return () => { /* 移除 ticker 回调，销毁全部实例 */ }
  },
)
```

| 参数              | 取值                                             | 说明                         |
| ----------------- | ------------------------------------------------ | ---------------------------- |
| `duration`        | `1.2`                                            | 滚动动画时长（秒）           |
| `easing`          | `t => Math.min(1, 1.001 - Math.pow(2, -10 * t))` | 指数缓动                     |
| `smoothWheel`     | `true`                                           | 启用鼠标滚轮平滑             |
| `wheelMultiplier` | `1.2`                                            | 滚轮速度倍率                 |
| `touchMultiplier` | `1.5`                                            | 触摸速度倍率                 |
| `prevent`         | 回调                                             | 内部可滚动容器不受全局 Lenis 影响 |

`v-lenis-scroll` 指令（`src/directives/lenisScroll.ts`）为容器创建独立 Lenis 实例并登记到 `src/utils/lenisInstances.ts`，由同一个 ticker 驱动。

#### 7.2.3 matchMedia 降级

| 条件                                       | 行为                                   |
| ------------------------------------------ | -------------------------------------- |
| `(min-width: 769px) and (pointer: fine)`   | 桌面交互与 Lenis                       |
| `(min-width: 1024px) and (pointer: fine)`  | pin 类滚动动画                         |
| 低于断点，或 `pointer: coarse`             | 无 Lenis、无 pin；进入动画只播一次     |
| `(prefers-reduced-motion: reduce)`         | 跳过非必要动画，直接应用终态           |

线上首页没有 pin 区块。pin-scrub 只存在于旧布局链（`ServersSection`、`TeamArtistic`、`TeamCinema`）。

#### 7.2.4 Pin-Scrub 原则

- pin 期间要有持续的视觉变换（位移、旋转、淡入淡出），否则用户会觉得「卡住」
- GSAP 旋转终值与 CSS 设计值一致，pin 释放后布局保持不变
- 区块偏移用 `margin`，卡片偏移用 `transform`；被 pin 的区块自身绝不能用 `transform`

#### 7.2.5 微调点注释

可调数值以 `微调点：` 注释标注（卡片角度、滚动距离、错峰间隔）。全局搜索 `微调点：` 即可定位全部。

### 7.3 国际化（i18n）

#### 7.3.1 配置

```typescript
// src/i18n/index.ts
const savedLocale = localStorage.getItem('locale')
const defaultLocale = savedLocale === 'en' ? 'en' : 'zh'

const i18n = createI18n({
  legacy: false,        // 组合式 API
  locale: defaultLocale,
  fallbackLocale: 'en',
  messages: { zh },     // 英文按需加入
})
```

`ensureEnLocale()` 动态 import `en.ts` 并用 `setLocaleMessage` 注册。保存过 `en` 时 `bootstrap.ts` 在 mount 前等它到位，首帧不会出现裸 key。

#### 7.3.2 语言文件结构

```text
src/i18n/locales/
├── zh.ts    # 中文翻译（随主包）
└── en.ts    # 英文翻译（按需加载）
```

两个文件各有 **23 个顶级模块**：

`404` · `birthday` · `auth` · `common` · `hero` · `status` · `features` · `servers` · `team` · `footer` · `colorScheme` · `notFound` · `language` · `rules` · `support` · `news` · `cookieConsent` · `home` · `settings` · `minecraft` · `notification` · `resume` · `admin`

组件通过 `t('module.key')` 取值。

> **例外**：`SimpleRules.vue` 直接导入语言对象，不走 `t()`。新增规则内容必须同时改两个文件，否则某一种语言会悄悄缺内容。

#### 7.3.3 持久化与切换

- 选择存在 `localStorage` 的 `locale` 键
- `src/composables/useI18n.ts` 的 `toggleLang()` 按需加载另一种语言包并写入新值
- `TocToggles.vue` 里的语言按钮已隐藏，切换机制仍然完整

### 7.4 主题系统

#### 7.4.1 主题色变量

主题变量集中在 `src/styles/theme-colors.css`，分三层：

| 层                             | 内容                                                                             |
| ------------------------------ | -------------------------------------------------------------------------------- |
| `--vercel-*`                   | Vercel/Geist 中性色阶与强调色（`vercel-design-system.css` 里也定义了一份）       |
| `--bases-*` / `--bases-dark-*` | 项目浅色调色板（主色紫 `#a78bfa`）及其暗色对应值                                 |
| 语义映射                       | `:root` 把浅色值映射到语义名（`--text-color`、`--background-color` 等）；`html[data-theme="dark"]` 再映射到暗色调色板 |

```css
:root {
  --text-color: var(--bases-text-color);
  --background-color: var(--bases-bg);
}

html[data-theme='dark'] {
  --text-color: var(--bases-dark-text-color);
  --background-color: var(--bases-dark-bg);
}
```

`index.html` 的内联脚本在任何 CSS/JS 之前设置 `data-theme`：默认暗色，只有 `theme` cookie 为 `light` 时才浅色。`data-vt` 不是主题载体，只在 View Transition 期间存在。

#### 7.4.2 主题切换动画

`TocToggles.vue` 的切换用 View Transitions API 做像素化圆形揭示：

1. 生成 32×32 的像素化 SVG 圆，作为 `::view-transition-new(root)` 的 `mask-image`
2. GSAP 在 0.8 秒内把 `--reveal-size` 从 `0` 动画到视口最远角距离的两倍，遮罩从点击处向外扩张
3. 动画中再次点击会反向播放 tween，而不是来回翻转；`prefers-reduced-motion` 下直接切换
4. 不支持 View Transitions API 时，用旧背景色的遮罩在 0.4 秒内淡出

选择写入 `theme` cookie，有效期一年。

#### 7.4.3 不存在的东西

- 没有配色方案切换：`ColorSchemeSwitcher.vue` 是无引用的旧组件，也不存在 `data-color-scheme` 规则
- 语言切换按钮已隐藏（见 [§7.3.3](#733-持久化与切换)）

### 7.5 路由与导航守卫

#### 7.5.1 路由表

| 路径                 | name                      | 组件                                  | meta                                                   | 说明                                          |
| -------------------- | ------------------------- | ------------------------------------- | ------------------------------------------------------ | --------------------------------------------- |
| `/`                  | `Home`                    | `Home.vue`（静态导入）                | `og`                                                   | 首页                                          |
| `/SimpleRules`       | `SimpleRules`             | `SimpleRules.vue`                     | `og`                                                   | 服务器规则                                    |
| `/Support`           | `support`                 | `Support.vue`                         | `og`                                                   | 支持页                                        |
| `/Luminol`           | `luminol`                 | `LuminolChat.vue`                     | `title`、`description`、`og`                            | Luminol 助手整页对话                          |
| `/news`              | `news`                    | `News.vue`                            | `og`                                                   | 新闻列表；别名 `/News`                        |
| `/NewsDetail`        | `newsdetail`              | `NewsDetail.vue`                      | `og`                                                   | 旧详情路由；`id` 取自查询串；别名 `/news-detail`、`/news-detail.html`、`/NewsDetail.html` |
| `/news/archive`      | `news-archive`            | `NewsArchive.vue`                     | `og`                                                   | 归档时间线；必须声明在 `/news/:slug` 之前    |
| `/news/:slug`        | `news-detail`             | `NewsDetail.vue`                      | `og`                                                   | 文章永久链接                                  |
| `/Archive`           | `Archive`                 | `Archive.vue`                         | `og`                                                   | 占位壳                                        |
| `/login`             | `Login`                   | `Login.vue`                           | `hideChrome`、`anonOnly`                               | 邮箱与 GitHub 登录                            |
| `/register`          | `Register`                | `Register.vue`                        | `hideChrome`、`anonOnly`                               | 邮箱注册                                      |
| `/forgot-password`   | `ForgotPassword`          | `ForgotPassword.vue`                  | `hideChrome`、`anonOnly`                               | 申请重置密码                                  |
| `/reset-password`    | `ResetPassword`           | `ResetPassword.vue`                   | `hideChrome`                                            | 重置密码落地页；不设 `anonOnly`，凭证来自邮件 |
| `/verify-email`      | `VerifyEmail`             | `VerifyEmail.vue`                     | `hideChrome`                                            | 邮箱验证落地页                                |
| `/auth/link-error`   | `AuthLinkError`           | `auth/LinkAccountError.vue`           | `hideChrome`                                            | OAuth 关联失败落地页                          |
| `/notifications`     | `Notifications`           | `NotificationsView.vue`               | `requiresAuth`、`og`                                    | 通知中心                                      |
| `/report`            | `ReportCreate`            | `reports/ReportCreateView.vue`         | `requiresAuth`、`og`                                    | 提交举报                                      |
| `/me/reports`        | `MyReports`               | `reports/MyReportsView.vue`            | `requiresAuth`、`og`                                    | 当前用户的举报与结果                          |
| `/community/reports` | `CommunityReports`        | `reports/CommunityReportsView.vue`     | `requiresAuth`、`requiresRoles`、`og`                   | staff+ 队列；admin/owner 可处置；SSE 实时刷新 |
| `/tickets`           | `Tickets`                 | `TicketsView.vue`                      | `requiresAuth`、`hideAiAssistant`、`nativeCursor`       | 本人“我的工单”；处理角色默认跳转处理队列     |
| `/tickets/:id`       | `TicketDetail`            | `TicketsView.vue`                      | `requiresAuth`、`hideAiAssistant`、`nativeCursor`       | 本人工单详情；不进入公开 sitemap             |
| `/tickets/manage`    | `TicketManage`            | `TicketsView.vue`                      | `requiresAuth`、`requiresRoles`、`hideAiAssistant`、`nativeCursor` | 处理组队列；`admin/owner/ticket_*`   |
| `/tickets/manage/:id` | `TicketManageDetail`     | `TicketsView.vue`                      | 同上                                                   | 处理方详情；SSE 实时同步                     |
| `/admin/tickets/stats` | `AdminTicketStats`      | `admin/TicketStatsView.vue`            | 继承管理后台守卫                                       | 管理员匿名统计                               |
| `/settings`          | —                         | `settings/SettingsLayout.vue`         | `requiresAuth`                                          | 用户中心壳；重定向到 `SettingsProfile`        |
| `/settings/profile`  | `SettingsProfile`         | `settings/ProfileView.vue`            | `og`                                                   | 个人资料                                      |
| `/settings/minecraft` | `SettingsMinecraft`      | `settings/MinecraftView.vue`          | `og`                                                   | Minecraft 绑定                                |
| `/settings/security` | `AccountSecurity`         | `AccountSecurity.vue`                 | `og`                                                   | 会话、关联账号、危险区                        |
| `/admin`             | —                         | `admin/AdminLayout.vue`               | `requiresAuth`、`requiresPermission('admin:access')`、`hideChrome` | 管理后台壳；重定向到 `AdminUsers`   |
| `/admin/users`       | `AdminUsers`              | `admin/UsersView.vue`                 | 继承父级                                               | 用户列表                                      |
| `/admin/users/:id`   | `AdminUserDetail`         | `admin/UserDetail.vue`                | 继承父级                                               | 用户详情                                      |
| `/admin/notifications` | `AdminNotifications`    | `admin/NotificationComposeView.vue`   | 继承父级                                               | 发布通知                                      |
| `/admin/notifications/sent` | `AdminSentNotifications` | `admin/SentNotificationsView.vue` | 继承父级                                          | 已发公告批次                                  |
| `/admin/bans`        | `AdminBans`               | `admin/BansView.vue`                  | 继承父级                                               | 封禁管理                                      |
| `/admin/audit`       | `AdminAudit`              | `admin/AuditView.vue`                 | 继承父级                                               | 审计日志                                      |
| `/lab/hero3d`        | `HeroLab3D`               | `HeroLab3D.vue`                       | `title`、`description`                                  | Three.js 头图临时对照页；不进导航            |
| `/lab/hero`          | `HeroLab`                 | `HeroLab.vue`                         | `title`、`description`                                  | 浅色头图临时对照页；不进导航                  |
| `/admin/forbidden`   | `AdminForbidden`          | `admin/ForbiddenView.vue`             | `requiresAuth`、`hideChrome`                            | 403 视图；故意不设 `requiresPermission`，避免守卫循环 |
| `/:pathMatch(.*)*`   | `NotFound`                | `NotFound.vue`                        | `title`、`description`                                  | 404 兜底                                      |

除 `/` 外，所有页面都通过动态 `import()` 懒加载。

#### 7.5.2 守卫流程


```mermaid
flowchart TD
    A["router.beforeEach"] --> B{"auth.initialized?"}
    B -->|"否，requiresAuth 或 anonOnly"| C["await auth.initialize()"]
    B -->|"否，公开路由"| D["auth.initialize() 后台执行"]
    B -->|"是"| E
    C --> E{"requiresAuth 且未登录?"}
    D --> E
    E -->|"是"| F["/login?redirect=fullPath"]
    E -->|"否"| G{"anonOnly 且已登录?"}
    G -->|"是"| H["/"]
    G -->|"否"| I{"requiresRoles 或 requiresPermission?"}
    I -->|"否"| M["放行"]
    I -->|"是"| J["拉取 authorization；未就绪时 300ms 后重试一次"]
    J --> K{"缺少所需角色或权限?"}
    K -->|"是"| L["/admin/forbidden?from=fullPath"]
    K -->|"否"| M
```

- 公开路由绝不等待认证初始化，慢网络不会让页面白屏；store 就绪后导航栏自动更新
- `anonOnly` 页面会等初始化，已登录用户刷新 `/login` 不会闪现表单
- `requiresPermission` 用于 `/admin`；`requiresRoles` 用于角色集合可见的独立路由（`/community/reports` 与 `/tickets/manage*`）。authorization 未加载时拉取，未就绪则隔 300ms 重试一次；举报队列要求 `staff`、`admin` 或 `owner`，处置权限另由 `canResolveReports()` 限制为 `admin` / `owner`；工单处理路由要求 `admin/owner` 或四个 `ticket_*`。没有拿到结果或不满足角色/权限时落到 `/admin/forbidden`
- **开放重定向防护**：所有 `redirect` 查询参数都经 `resolveInternalPath()` 校验——只允许单个前导 `/`，不允许协议、`//`、反斜杠、空白，长度不超过 256；其余一律回退到 `/`

#### 7.5.3 滚动行为

`scrollBehavior` 在浏览器给出 `savedPosition` 时立即恢复位置，有 `to.hash` 时平滑滚动到锚点，其余情况以 `behavior: 'instant'` 置顶。

#### 7.5.4 跨标签页同步

`App.vue` 监听 `nexus-auth-event` 键的 `storage` 事件。其他标签页登录或退出时，本标签页重新校验服务端会话并修正路由（已登录却在登录/注册等仅未登录页则回 `/`；未登录却在受保护页则去 `/login?redirect=…`）。

### 7.6 服务器状态

`useServerStatus`（`src/composables/useServerStatus.ts`）轮询 mcstatus.io 公共 API：

```typescript
const endpoint = `https://api.mcstatus.io/v2/status/java/${SERVER_ADDRESS}`
```

- 在线状态与在线人数
- 8 秒 `AbortSignal.timeout`；失败时卡片显示离线
- 每 30 秒 `setInterval` 轮询
- 首次请求非阻塞：渲染与动画初始化不等外部 API

`StatusSection.vue` 把结果渲染成状态卡片，人数带 count-up 动画，位于 Hero 正下方。服务器地址以 `SERVER_ADDRESS` 定义在该 composable 与 `src/config/home-content.ts` 里，本手册不写出具体地址。

### 7.7 新闻系统

#### 7.7.1 新闻列表（`/news`）

- URL 是分页、分类、标签、搜索与 `important` 的唯一事实来源；任何筛选视图都可分享，刷新与前进后退都保留
- 服务端分页（每页 6 条）、六个分类、标签筛选、全文搜索（`?q=`）、「只看重要」开关
- 列表与网格两种布局，持久化在 `localStorage`（`news_layout_mode`）；桌面默认列表，移动端默认网格
- 卡片显示分类、重要标记、字数、阅读时长，以及有数据时的阅读数
- 骨架、空态、错误态三者区分

#### 7.7.2 缓存策略

没有 IndexedDB，也没有内存缓存层。两个读接口都带 `ETag`，由浏览器做协商验证：

| 方面   | 行为                                                                 |
| ------ | -------------------------------------------------------------------- |
| 列表   | `public, max-age=0, must-revalidate`，ETag 按查询串生成              |
| 详情   | `public, max-age=60, stale-while-revalidate=600`，ETag 按 `id` 与 `updatedAt` 生成 |
| 聚合   | `public, max-age=300`（标签、分类、订阅源）                           |
| 阅读数 | `private, no-cache`；单独请求，一次阅读不会让文章缓存失效            |

#### 7.7.3 新闻详情（`/news/:slug`）

- slug 永久链接；旧的 `/NewsDetail?id=N` 仍可用，加载后 `replace()` 到 slug 地址
- 三种状态：加载中、未找到（`NEWS_NOT_FOUND`）、加载失败（可重试）
- 正文由 unified 管线渲染，`v-html` 目标只接收消毒后的输出
- 侧边栏目录（最多 3 级）、阅读进度条、进入动画
- 字数、阅读时长；只有文章确实修订过才显示「更新于」
- 标签跳到 `/news?tag=…`

#### 7.7.4 归档（`/news/archive`）

按月份分组的已发布文章时间线。页面调用 `fetchNewsList({ page: 1, limit: 50 })`。

#### 7.7.5 数据来源

- 全部内容来自同源 API：`GET /api/v1/news`（列表）、`/news/:key`（详情）、`/news/tags`、`/news/categories`、`/news/read-counts`、`POST /news/:id/read`
- `src/utils/news/news-api.ts` 是唯一的 HTTP 层（复用 `src/lib/api.ts`）；`news-query.ts` 负责 URL 查询串与类型化查询对象的互转
- 草稿与定时发布的文章由服务端过滤，不会到达任何客户端
- RSS（`/api/v1/news/rss`）与新闻 sitemap（`/sitemap-news.xml`，由托管层重写）由 API 基于同一份数据生成

#### 7.7.6 通知铃铛里的公告

见 [§2.13](#213-通知)。

### 7.8 Markdown 渲染管线

新闻正文由 `src/utils/markdown/renderer.ts` 的 unified + remark + rehype 管线渲染：

```mermaid
flowchart LR
    A["Markdown 源"] --> B["remark-parse"]
    B --> C["remark-gfm<br/>(表格 / 删除线 / 任务列表)"]
    C --> D["remark-math<br/>(公式节点)"]
    D --> E["remark-directive"]
    E --> F["remark-rehype<br/>allowDangerousHtml: false<br/>(原始 HTML 丢弃)"]
    F --> G["rehype-slug<br/>(标题 id)"]
    G --> H["rehype-autolink-headings<br/>(# 锚点)"]
    H --> I["rehype-katex"]
    I --> J["rehype-highlight<br/>(lowlight)"]
    J --> K["rehype-external-links<br/>(自定义)"]
    K --> L["rehype-figure<br/>(自定义)"]
    L --> M["rehype-sanitize<br/>(GitHub schema + KaTeX MathML)"]
    M --> N["rehype-stringify"]
    N --> O["HTML 字符串"]
    M -.-> P["TOC 提取<br/>(h1–h6，管线末端)"]
```

关键行为：

- **`allowDangerousHtml: false`**：Markdown 里的原始 HTML 在 remark-rehype 边界被丢弃
- **消毒**：`rehype-sanitize` 用 GitHub schema，并扩展 KaTeX MathML 元素与属性、highlight.js 类名、标题锚点类名、外链图标与图片属性（`src`、`alt`、`title`、`loading`、`decoding`）
- **外链**（仅站外 `http(s)`）：加 `target="_blank"`、`rel="noopener noreferrer"`、`external-link` 类，并注入 SVG 图标
- **有意义的 alt 文本**：图片包成 `<figure>` + `<figcaption>`；alt 像 URL 时不加图注
- **TOC 提取**：在管线末端执行；`toc.ts` 相对最浅标题压平到最多 3 级
- 详情页通过 `v-html` 注入消毒后的 HTML
- processor 实例有缓存，跨渲染复用

### 7.9 SEO

#### 7.9.1 Open Graph 标签

每个路由声明 `meta.og`；`src/bootstrap.ts` 里的 `router.beforeEach` 把标签推入 head：

```typescript
head.push({
  title: og.title || 'LuminolCraft',
  meta: [
    { name: 'description', content: og.description },
    { name: 'robots', content: 'index, follow' },
    { property: 'og:title', content: og.title },
    { property: 'og:description', content: og.description },
    { property: 'og:image', content: image.url },
    { property: 'og:image:width', content: image.width || 1200 },
    { property: 'og:image:height', content: image.height || 630 },
    { property: 'og:type', content: to.name === 'newsdetail' || to.name === 'news-detail' ? 'article' : 'website' },
    { property: 'og:site_name', content: 'LuminolCraft 服务器' },
    { property: 'og:url', content: currentUrl },
    { name: 'twitter:card', content: 'summary_large_image' },
    // twitter:title、twitter:description、twitter:image
  ],
  link: [{ rel: 'canonical', href: currentUrl.split('?')[0] }],
})
```

`App.vue` 用路由 `meta.title` 或 Hero 文案推入兜底的标题与描述。

#### 7.9.2 Sitemap

`src/utils/generate-sitemap.ts` 在构建后运行，为七个路由写出 `dist/sitemap.xml`：`/`、`/Luminol`、`/Archive`、`/SimpleRules`、`/Support`、`/news`、`/news/archive`。首页优先级 `1.0`、`daily`，其余 `0.7`、`weekly`。404 路由排除在外。

#### 7.9.3 按路由的 meta 页

`src/utils/generate-meta-pages.ts` 在 sitemap 之后运行。它为 `PAGE_META` 表里的静态路由，以及生产 API（`https://luminolcraft.com/api/v1/news?limit=50`）返回的每条新闻写出 `dist/<路径>/index.html`。每个副本带自己的标题、描述与封面图，同时复用同一份 SPA 引导。API 不可达时只写静态路由页，构建照常成功。

#### 7.9.4 Canonical

带 `meta.og` 的页面都会得到去掉查询串的 canonical 链接。

---

## 8. API 约定

前端通过**两个独立的客户端层**访问后端，基地址都在 `src/lib/api-base.ts` 解析：

```typescript
// src/lib/api-base.ts
VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8787' : window.location.origin)
```

生产环境基地址是站点自身 origin：浏览器只与站点通信，`/api/*` 由托管层反向代理到 API 服务（见 [§13](#13-构建与部署)）。

### 8.1 两个客户端层

| 方面     | Better Auth 客户端（`src/lib/auth-client.ts`）           | axios 客户端（`src/lib/api.ts`）                   |
| -------- | -------------------------------------------------------- | -------------------------------------------------- |
| 范围     | 注册、登录登出、邮箱验证、密码重置、OAuth、账号关联      | 业务数据：资料、Minecraft 账号、封禁、通知、管理端 |
| 响应格式 | Better Auth 原生格式                                     | 统一信封 `{ success, data \| error, requestId }`    |
| 凭据     | `credentials: 'include'`                                 | `withCredentials: true`                            |
| 基地址   | 由 `api-base.ts` 解析                                    | `${API_BASE_URL}/api/v1`                           |
| 超时     | —                                                        | 15 秒（上传 120 秒）                               |
| 错误形态 | 经 `toAppError()` 归一化为 `AppError`                     | 拦截器拆信封或抛出 `AppError`                      |

有两个功能因为要逐帧读取响应流而不走 axios：AI 对话（`src/lib/ai-chat.ts`，`fetch` + `ReadableStream`）与通知流（`EventSource`）。

### 8.2 错误模型

两层对外都是同一种 `AppError` 形态，页面统一按 `error.code` 分支：

```typescript
interface AppError {
  code: string
  message?: string
  details?: unknown
  requestId?: string
}
```

- **Better Auth 归一化**（`toAppError`）：原生 code 映射为业务 code——凭据无效映射到 `AUTH_INVALID_CREDENTIALS`，邮箱未验证映射到 `EMAIL_VERIFICATION_REQUIRED`，原生 422「already exists」响应体映射到 `USER_ALREADY_EXISTS`
- **限流**：Better Auth 层把 429 映射为 `RATE_LIMITED`，重置时间放在 `details.resetAt`；`errorToResetAt()` 读出它，页面据此显示重试时间。axios 层没有 429 分支：业务请求被限流时，按 API 自己的信封错误原样抛出
- **未认证识别**：401 家族（`AUTH_REQUIRED`、`UNAUTHORIZED`、`AUTH_SESSION_EXPIRED`、`AUTH_SESSION_REVOKED`）总是清空本地用户状态；其他错误（含网络错误）绝不清会话缓存
- 没有 JSON 响应或网络失败时，回退为 `{ code: 'NETWORK_ERROR' }`
- `api.upload` 在网络错误与 5xx 时最多重试 3 次，退避 1 秒、3 秒

### 8.3 分页协议

- 请求：`page` 与 `limit` 查询参数（管理端列表默认 `limit=20`）
- 响应：`{ items, total, page, limit }`；`src/lib/paged.ts` 的 `normalizePaged()` 同时接受裸数组与别名 `list`、`rows`

### 8.4 会话与权限边界

- 会话是 HttpOnly cookie；前端不读取、不存储、不传输 token
- auth store 的用户与权限只是内存缓存，不写入 `localStorage` 或 `sessionStorage`
- 角色与权限校验只管 UI 与路由；每个特权请求后端都会重新鉴权

### 8.5 社区举报 API

以下路径相对于业务客户端基址 `${API_BASE_URL}/api/v1`：

| 用途 | 请求 |
| --- | --- |
| 创建举报 | `POST /me/reports` |
| 查看自己的举报（每页 20 条） | `GET /me/reports?page=&limit=` |
| 上传单个附件 | `POST /me/reports/:id/evidence`（multipart；可带 `setId` / `setIndex`） |
| staff 队列 | `GET /reports?page=&limit=&status=&q=` |
| 举报详情与分层字段 | `GET /reports/:id` |
| 投票（仅供处置参考） | `POST /reports/:id/vote` |
| 处置（封禁或驳回） | `POST /admin/reports/:id/resolve` |
| 私有附件预览 | `GET /media/report-evidence/:id`（带会话 Cookie，返回 blob） |
| staff 队列实时流 | `GET /reports/queue/stream`（SSE，仅 staff / admin / owner） |
| 举报详情实时流 | `GET /reports/:id/stream`（SSE，需 staff 权限；仅推送 reportId/revision/event） |

角色、可见字段、附件保留时间及实际操作权限由后端裁决；前端角色守卫只控制路由与控件显隐。投票/处置后队列与详情通过 SSE 最小变化信号触发 REST 重取，客户端按 `revision` 判序并处理 409 冲突，不以推送帧作为业务数据源。举报页面测试覆盖提交/附件重试、我的举报列表、staff/admin 控件边界、SSE 刷新与草稿保留。

### 8.6 工单 API

以下路径相对于 `${API_BASE_URL}/api/v1`；全部带会话 Cookie，成功响应为统一 Envelope，二进制附件内容与 SSE 除外。

| 用途 | 请求 |
| --- | --- |
| 本人建单 / 列表 / 详情 | `POST /me/tickets`、`GET /me/tickets`、`GET /me/tickets/:id` |
| 本人回复 / 确认 / 重开 | `POST /me/tickets/:id/messages`、`POST /me/tickets/:id/confirm`、`POST /me/tickets/:id/reopen` |
| 处理组队列 / 详情 | `GET /tickets`、`GET /tickets/:id` |
| 认领 / 取消认领 | `POST /tickets/:id/claim`、`DELETE /tickets/:id/claim` |
| 处理方回复 / 状态流转 | `POST /tickets/:id/messages`（`visibility: public \| internal`）、`PATCH /tickets/:id/status` |
| 管理员指派 / 统计 | `PATCH /admin/tickets/:id/assignment`、`GET /admin/tickets/stats` |
| 附件上传 / 读取 / 删除草稿 | `POST /me/ticket-attachments`、`GET /ticket-attachments/:id/content`、`DELETE /me/ticket-attachments/:id` |
| 工单详情实时流 | `GET /me/tickets/:id/stream`、`GET /tickets/:id/stream`（SSE；按视角鉴权） |

回复、状态、指派等写响应均含最新 `TicketDetailView` 与 `revision`；`attachmentIds` 可选（同一请求有效，最多 4 个），附件内容只通过带 Cookie 的 blob 接口读取。SSE 仅用于通知“有变化”，详情一律重新 GET；恢复/兜底与字段白名单见 [§2.16](#216-工单中心)。

---

## 9. 本地存储与 Cookie

站点用到的全部客户端持久化：

| 键                              | 存储                                          | 有效期          | 用途                                                          |
| ------------------------------- | --------------------------------------------- | --------------- | ------------------------------------------------------------- |
| `locale`                        | localStorage                                  | 持久            | 界面语言（默认 `zh`，回退 `en`）                              |
| `theme`                         | cookie                                        | 1 年            | 亮/暗主题                                                      |
| `cookie_consent`                | localStorage（`accepted`）、sessionStorage（`declined`） | 持久 / 会话 | Cookie 横幅决定；拒绝只在本会话有效                       |
| `nexus-auth-event`              | localStorage                                  | 时间戳          | 跨标签页登录态同步信号                                        |
| `oauth-provider-label`          | sessionStorage                                | 会话            | 最近一次 OAuth 提供方标签，用于回调页 UI                      |
| `qq-merge-hint-dismissed:<uid>` | localStorage                                  | 持久            | QQ 合并引导横幅的关闭状态，按用户 id 区分                      |
| `mc-pending-bind`               | localStorage                                  | 到期或取消为止  | 进行中的 Minecraft 绑定引导（票据与名字），跨标签页与刷新恢复 |
| `mc-player-password-reset:<id>` | localStorage                                             | 流程结束为止   | 玩家密码重置指针，按 MC 账号 ID 分槽；仅存流程 ID，无凭据     |
| `news_layout_mode`              | localStorage                                  | 持久            | 新闻列表/网格布局偏好                                         |
| `async-section:reloaded-at`     | sessionStorage                                | 会话            | `AsyncSection` 自动整页刷新的冷却标记（60 秒）                 |
| `luminol.activity.v1`           | localStorage                                  | 持久            | Luminol 助手活跃轨迹                                          |
| `luminol.lastVisit.v1`          | localStorage                                  | 持久            | Luminol 助手上次访问标记                                      |
| `luminol.composeDraft.v1`       | localStorage                                  | 持久            | Luminol 助手输入框草稿                                        |
| `evidence_upload_overrides`     | localStorage                                  | 持久            | 管理端证据压缩覆盖值（AVIF 与 WebP 质量）                     |

> 认证会话、角色与权限从不持久化，只存在于 Pinia 内存与 HttpOnly 会话 cookie。

---

## 10. 配置参考

### 10.1 app-config.ts

```typescript
// src/config/app-config.ts
export const appConfig: AppConfig = {
  showTocToggles: true,
  navbarFixed: true,
  showFooterCopyright: true,
  newsPagination: {
    desktopItemsPerPage: 6,
    mobileItemsPerPage: 6,
    maxDisplayedPages: 5,
  },
};

export const newsLayoutConfig = {
  defaultMode: 'list',        // 桌面默认
  mobileDefaultMode: 'grid',  // 移动端默认
  coverPosition: 'right',
  grid: { columnWidth: 320, coverFullWidth: false },
};
```

### 10.2 home-content.ts

首页共享内容：QQ 群链接、服务器地址、Hero 文案（线上 Hero 与静态壳的唯一内容源）、截图池、演示区阶段。

### 10.3 team-members.ts

```typescript
// src/config/team-members.ts
export interface Contributor {
  name: string
  avatar: string
  roleKey: string            // i18n 键：home.team.roles.<key>
  githubHref: string
  githubLabel: string
  isOwner: boolean
  extraLinks?: Array<{ type: 'qq' | 'email'; href: string }>
}
export const contributors: Contributor[] = [
  /* 6 位成员 */
]
```

### 10.4 其他配置文件

| 文件                            | 用途                                                                                     |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/config/ui-fx.ts`           | 自定义光标与角标微交互的唯一开关：`enabled`、光标部件、选择器白名单、逃生舱、数量上限、几何默认值 |
| `src/config/world-map.ts`       | 等高线地图的地标（坐标基于 SVG `viewBox` 1000 × 480）                                    |
| `src/config/evidence-upload.ts` | 管理端证据上传的 AVIF/WebP 质量、视频转码目标与降体积阶梯；UI 可覆盖其中一部分，持久化到 `evidence_upload_overrides` |
| `src/config/home-layout.ts`     | 旧的团队样式开关，属于未使用的布局链                                                      |

### 10.5 环境变量

经 Vite `define` 注入的构建期全局量：

| 变量              | 来源                                                              | 说明                                  |
| ----------------- | ----------------------------------------------------------------- | ------------------------------------- |
| `__APP_VERSION__` | `COMMIT_REF`、`CF_PAGES_COMMIT_SHA`、`GIT_COMMIT`，或 `git rev-parse --short HEAD`（失败时为 `dev`） | Git 短哈希，`Footer.vue` 显示 |
| `__BUILD_TIME__`  | `new Date().toISOString()`                                        | 构建时间戳；已定义但未被消费          |

| 变量                 | 使用方                         | 说明                                                                 |
| -------------------- | ------------------------------ | -------------------------------------------------------------------- |
| `VITE_API_BASE_URL`  | `src/lib/api-base.ts`          | 可选。未设置时：dev 回退到 `http://127.0.0.1:8787`，生产构建回退到 `window.location.origin`。`.env.development` 指向本地 API，`.env.production` 为空（同源） |
| `BROWSER`            | `vite.config.ts`（开发服务器） | `server.open` 使用的浏览器；`BROWSER=none` 关闭自动打开              |
| `FFMPEG_CORE_URL`、`FFMPEG_CORE_WASM_URL`、`FFMPEG_CORE_SHA256`、`FFMPEG_CORE_WASM_SHA256` | `scripts/fetch-ffmpeg-core.mjs` | `prebuild` 拉取 ffmpeg wasm 核心的 Release 直链与校验值 |
| `FFMPEG_CORE_STRICT` | `scripts/fetch-ffmpeg-core.mjs` | 设为 `1` 时核心缺失直接让构建失败，而不是只警告                       |

env 文件里绝不能放后端机密。Netlify 设置 `NODE_VERSION=22`、`PNPM_VERSION=12.8.1`、`VITE_API_BASE_URL=""`（见 [§13.3](#133-netlify)）。

### 10.6 vite.config.ts

```typescript
// vite.config.ts（关键项）
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  worker: { format: 'es' },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    minify: 'terser',
    rollupOptions: {
      output: {
        manualChunks: {
          'vue-vendor': ['vue', 'vue-router', 'vue-i18n', 'pinia'],
          'markdown': ['marked'],
          'highlight': ['highlight.js'],
          'three': ['three'],
          'gsap': ['gsap'],
        },
      },
    },
    cssCodeSplit: true,
    sourcemap: false,
  },
  optimizeDeps: { holdUntilCrawlEnd: false },
  server: {
    host: '127.0.0.1',
    port: 51640,
    open: true,
  },
})
```

`worker.format: 'es'` 是必需的：`@jsquash/avif` 与 `@ffmpeg/ffmpeg` 的 wasm worker 内部含动态 import。`preloadBootstrapChunk` 插件把 bootstrap chunk 的 `modulepreload` 链接注入 `index.html`，并加守卫，保证旧域名不会去下载 SPA 资源。

---

## 11. 开发规范

### 11.1 代码风格

```bash
pnpm lint     # ESLint 检查并自动修复
pnpm format   # Prettier 格式化 src/
```

- **ESLint**：`eslint.config.ts`，集成 `eslint-plugin-vue` 与 `@vue/eslint-config-typescript`
- **Prettier**：`.prettierrc.json`
- **编辑器**：`.editorconfig`

### 11.2 命名约定

| 类型       | 约定                    | 示例                                       |
| ---------- | ----------------------- | ------------------------------------------ |
| 组件文件   | PascalCase `.vue`       | `Home.vue`、`Navbar.vue`                   |
| Composable | camelCase，`use` 前缀   | `useGsap.ts`、`useNewsData.ts`             |
| 配置文件   | kebab-case `.ts`        | `home-content.ts`、`app-config.ts`         |
| CSS 类名   | kebab-case              | `.home-page`、`.lazy-shell`                |
| TS 类型    | PascalCase              | `Contributor`、`AppError`                  |
| 常量       | UPPER_SNAKE_CASE        | `ADMIN_ACCESS_PERMISSION`、`SERVER_ADDRESS` |
| 路由 name  | PascalCase 或 camelCase | `Home`、`newsdetail`                       |

### 11.3 提交约定

[Conventional Commits](https://www.conventionalcommits.org/)：

```text
<type>(<scope>): <subject>

<body>
```

| type       | 说明                       |
| ---------- | -------------------------- |
| `feat`     | 新功能                     |
| `fix`      | 修复                       |
| `docs`     | 文档改动                   |
| `style`    | 格式调整，不改行为         |
| `refactor` | 重构，既非新功能也非修复   |
| `perf`     | 性能优化                   |
| `test`     | 测试                       |
| `chore`    | 构建、工具、配置           |

示例：

```text
feat(auth): add GitHub sign-in
fix(news): keep the list layout when a filter changes
docs(readme): rewrite the storefront README
```

### 11.4 GSAP 使用规范

1. **插件集中注册**：只在 `plugin-setup.ts` 里注册
2. **用 `gsap.context()` 隔离**：包裹组件动画，卸载时 revert
3. **matchMedia 降级**：滚动动画用 `gsap.matchMedia()`；pin 类动画用 `(min-width: 1024px) and (pointer: fine)`，交互与 Lenis 用 `(min-width: 769px) and (pointer: fine)`；始终加「减少动态效果」分支
4. **Pin-Scrub 原则**：见 [§7.2.4](#724-pin-scrub-原则)
5. **Lenis**：全局配置留在 `bootstrap.ts`；容器实例经 `v-lenis-scroll` 注册，由共享 ticker 驱动

### 11.5 微调点注释

可调数值以 `微调点：` 注释标注，见 [§7.2.5](#725-微调点注释)。

### 11.6 目录组织

- **配置**放 `src/config/`；**客户端层**放 `src/lib/`（两种响应格式绝不混用）；**可复用逻辑**放 `src/composables/`
- **样式**：桌面与移动端分别放 `src/styles/desktop/` 与 `src/styles/mobile/`；主题变量集中在 `theme-colors.css`；GSAP 配置集中在 `src/gsap/`

### 11.7 公开仓库守则

本仓库是公开仓库，提交进去的一切任何人都能看到：

- 绝不提交密钥、后端域名、反代实现细节、签名头、会话凭证
- 绝不在代码注释、文档、示例里公开 Minecraft 服务器地址；用 `$SERVER_ADDR` 占位
- QQ 群只放群号或走 `/Support` 页面；绝不提交带 token 的入群链接
- 后端契约与内部实现由后端维护，本仓库只描述前端实际消费的 API 与页面行为

---

## 12. 测试

### 12.1 单元测试

- **框架**：Vitest 4，jsdom 环境，`@vue/test-utils`
- **配置**：`vitest.config.ts`（合并 Vite 配置、jsdom 环境、`vitest.setup.ts`，排除 `e2e/**`）

```bash
pnpm test:unit            # 监听模式
pnpm test:unit -- --run   # 单次运行
```

当前工作树共有 41 个 `*.test.ts` 文件（测试数量以实际工作树为准）：

| 范围       | 文件                                                                                                     |
| ---------- | -------------------------------------------------------------------------------------------------------- |
| `src/lib/` | `username`、`audit`、`birthday`、`admin-user`、`ai-markdown`、`ai-chat`、`ai-url`、`minecraft`、`skin`、`evidence-image`、`player-password-reset`、`tickets` |
| 组件       | `BirthdayGreeting`、`LayoutToggle`、`SegmentedControl`、`PasswordField`、`ChangePassword`、`NewsPagination`、`UserAvatar`、`Navbar`、`PlayerPasswordResetDialog`、`MyReportDetail`、`ReportResolutionForm`、`TicketAttachmentPicker`、`TicketDetail`、`TicketPortal`、`TicketQueue`、`TicketRequestEntry`、`TicketRequestOverlay` |
| 页面视图   | `NotificationComposeView`、`UsersView`、`UserDetail`、`BansView`、`ReportCreateView`、`ReportsReadViews`、`CommunityReportsView`、`TicketsView`、`TicketStatsView`、`AccountSecurity` |
| 入口       | `src/legacy-notice.test.ts`                                                                              |

Vitest 自动识别 `*.test.ts`，新增测试无需注册。

### 12.2 类型检查

`pnpm type-check` 运行 `vue-tsc --build`，它是 `pnpm build` 的一部分。

### 12.3 构建验证

```bash
pnpm build   # 类型检查、应用构建、首屏壳、sitemap、meta 页
```

构建失败时按此顺序排查：

1. TypeScript 报错：`pnpm type-check`
2. Vite 报错：导入路径与语法
3. sitemap 或 meta 页：`src/utils/generate-sitemap.ts`、`src/utils/generate-meta-pages.ts`

### 12.4 持续集成

没有跑测试或构建的 CI。唯一的 workflow `.github/workflows/build-ffmpeg-core.yml` 按需编译 ffmpeg wasm 核心，不是验证门禁。发起 PR 前请在本地跑完检查。

---

## 13. 构建与部署

### 13.1 构建流程

```bash
pnpm build
```

```mermaid
flowchart LR
    A["pnpm build"] --> P["prebuild<br/>fetch-ffmpeg-core.mjs"]
    P --> B["type-check<br/>vue-tsc --build"]
    P --> C["build-only"]
    C --> C1["vite build<br/>客户端 bundle"]
    C1 --> C2["build:shell<br/>SSR 壳 + inject-shell.mjs"]
    B --> D{"两者完成"}
    C2 --> D
    D --> E["generate-sitemap.ts"]
    E --> F["generate-meta-pages.ts"]
    F --> G["dist/"]
```

- **`prebuild`** 在 `build` 之前自动运行。`public/ffmpeg/` 缺文件且配置了 Release 直链时下载 ffmpeg wasm 核心；否则只警告，除非 `FFMPEG_CORE_STRICT=1`
- **`build-only`** = `vite build`，随后 `pnpm build:shell`
- **`build:shell`** = `vite build -c vite.shell.config.ts`（把 `src/shell/entry.ts` SSR 构建到 `.shell-ssr/shell.mjs`），随后 `node scripts/inject-shell.mjs`，把 `dist/index.html` 里的 `<!--SHELL-->` 与 `/*__SHELL_CSS__*/` 标记替换为渲染好的壳与关键 CSS
- 壳的内容是导航栏骨架 + Hero 文案 + 状态摘要。`index.html` 在深链上隐藏它，直接访问 `/news` 不会闪出首页

### 13.2 构建产物

```text
dist/
├── index.html                  # SPA 入口，已注入首屏壳
├── sitemap.xml                 # 静态路由
├── <路由>/index.html           # 静态路由与新闻的 meta 页
├── assets/
│   ├── 入口 chunk              # 旧域名判断，加载 bootstrap
│   ├── bootstrap-[hash].js     # 应用启动
│   ├── vue-vendor-[hash].js    # vue · vue-router · vue-i18n · pinia
│   ├── gsap-[hash].js · three-[hash].js
│   ├── markdown-[hash].js · highlight-[hash].js
│   ├── en-[hash].js            # 英文语言包，按需加载
│   └── *.css
├── images/ · favicon.ico · robots.txt
└── ffmpeg/                     # 仅在 prebuild 拉到核心时存在
```

**优化项**：terser 压缩、`manualChunks` 拆分（vue-vendor、markdown、highlight、three、gsap）、`cssCodeSplit: true`、生产不产 sourcemap。

### 13.3 Netlify

配置文件：`netlify.toml`

```toml
[build]
  command = "pnpm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "22"
  PNPM_VERSION = "12.8.1"
  VITE_API_BASE_URL = ""
```

缓存头。Netlify 的 headers `for` 只支持结尾通配，所以先用全局 `no-cache` 兜底，再给带哈希的产物覆盖长缓存：

| 路径           | `Cache-Control`                                     |
| -------------- | --------------------------------------------------- |
| `/*`           | `no-cache`                                          |
| `/assets/*`    | `public, max-age=31536000, immutable`               |
| `/images/*`    | `public, max-age=31536000, immutable`               |
| `/ffmpeg/*`    | `public, max-age=604800`                            |
| `/favicon.ico` | `public, max-age=604800`                            |
| `/index.html`  | `no-cache, no-store, must-revalidate`（另带 `Pragma: no-cache` 与 `Expires: 0`） |

重写规则，按顺序（首个匹配生效，所以 API 代理必须在 SPA 兜底之前）。真实目标在 `netlify.toml` 里，这里用占位符表示：

```toml
[[redirects]]
  from = "/api/*"
  to = "https://<api-origin>/api/:splat"
  status = 200
  force = true

[[redirects]]
  from = "/sitemap-news.xml"
  to = "https://<api-origin>/api/v1/news/sitemap.xml"
  status = 200
  force = true

[[redirects]]
  from = "/img/*"
  to = "https://<image-host>/:splat"
  status = 200
  force = true

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

要点：

- **同源**：`VITE_API_BASE_URL` 留空，客户端使用站点自身 origin；`/api/*` 以 `status = 200` 代理，会话与 OAuth cookie 保持第一方
- **顺序**：`/api/*` 必须在 `/*` 重写之前
- **缓存**：带哈希的产物一年 immutable，HTML 入口永不缓存

### 13.4 其他平台

产物是标准静态文件，可部署到任何静态托管，前提是它提供等价的同源 `/api/*` 反向代理（会话 cookie 依赖它）。跑 `pnpm build`，上传 `dist/`，并在 SPA 兜底之前配置 `/api/*` 代理。

### 13.5 体积门禁

```bash
pnpm build-only && pnpm check:budget
```

首屏必然要下载的 JavaScript 超过预算时，`scripts/check-perf-budget.mjs` 会失败：

| chunk            | 原始   | gzip   |
| ---------------- | ------ | ------ |
| `bootstrap-*`    | 520 KB | 190 KB |
| `vue-vendor-*`   | 180 KB | 65 KB  |
| `gsap-*`         | 80 KB  | 32 KB  |
| `en-*`           | 60 KB  | 20 KB  |
| 首屏合计         | 720 KB | 262 KB |

### 13.6 本地预览

```bash
pnpm preview
```

---

## 14. 常见问题（FAQ）

### Q1: 开发服务器端口不是 3000？

开发服务器端口是 **51640**（`vite.config.ts` 的 `server.port`），监听 `http://127.0.0.1:51640`。用 IP，不要用 `localhost`，见 Q15。

### Q2: `pnpm install` 因 Node 版本不兼容而失败？

项目要求 Node `^20.19.0` 或 `>=22.12.0`（`package.json` 的 `engines`）。用 `nvm` 或 `fnm` 切换版本：

```bash
nvm install 22
nvm use 22
```

### Q3: 构建报 TypeScript 类型错误？

单独运行类型检查查看详情：

```bash
pnpm type-check
```

常见原因：

- 导入路径错误（`@/` 别名指向 `src/`）
- 缺少类型定义（检查 `tsconfig.app.json` 的 `include`）
- Vue SFC `<script setup lang="ts">` 语法错误

### Q4: GSAP 动画不生效？

检查清单：

1. 插件已在 `src/gsap/plugin-setup.ts` 注册，且 `setupGsap()` 在 `src/bootstrap.ts` 运行
2. `gsap.context()` 包裹了动画逻辑
3. 断点正确：pin 类动画需要 `(min-width: 1024px) and (pointer: fine)`，交互与 Lenis 需要 `(min-width: 769px) and (pointer: fine)`
4. 操作系统未开启「减少动态效果」
5. 选择器与实际渲染的元素匹配

### Q5: Lenis 惯性滚动不生效？

Lenis 仅在桌面端（`min-width: 769px` 且 `pointer: fine`）且非 reduceMotion 时激活。触屏设备与开启「减少动态效果」的系统保持原生滚动。内部可滚动容器经 `prevent` 回调保持原生滚动。

### Q6: 折叠线以下的区块一直是骨架屏？

`AsyncSection` 在 chunk 加载期间显示骨架屏。import 失败会退避重试 3 次，仍失败则整页刷新一次（60 秒内最多一次）。最常见的原因是旧页面请求的 chunk hash 已被新部署删除。刷新后区块仍不出现，就到网络面板看失败的 chunk。

### Q7: 怎么新增首页区块？

在 `src/components/home/sections/` 下创建组件，在 `Home.vue` 里用 `AsyncSection` 包起来并传 `loader`，再在 `Home.vue` 的样式块里给壳一个 `--lazy-min-h` 估算高度。见 [§15.3](#153-新增首页区块)。

### Q8: 主题切换时元素闪烁？

已知问题：`will-change: transform` 与 `contain: layout style paint` 同时存在可能闪烁。移除 `will-change: transform`，或用 `contain: layout style` 去掉 `paint`（`paint` 类似 `overflow: hidden`，会裁剪溢出内容）。

### Q9: Pin-Scrub 滚动感觉「卡住」？

pin 期间要有持续的视觉变换，只 pin 不变换就会觉得卡住。线上首页没有 pin 区块；唯一的 pin-scrub 代码在旧布局链（`ServersSection`、`TeamArtistic`、`TeamCinema`）里。

### Q10: 构建后没有生成 sitemap 或 meta 页？

两者都是构建后的独立步骤：

1. 确认 `pnpm build` 完整执行到底
2. 单独运行 `pnpm generate-sitemap` 看报错
3. meta 页需要生产新闻 API；接口不可达时只写静态路由页，这是设计行为

### Q11: 移动端动画卡顿？

移动端已通过 `matchMedia` 降级。仍卡顿时：

1. 检查加载的是移动端 CSS（`max-width: 768px`）而不是桌面样式
2. 减少同时动画的元素数量
3. 谨慎使用 `will-change`，它可能引发闪烁

### Q12: 公共路由页面短暂显示未登录 UI？

公共路由的认证初始化有意非阻塞，慢网络绝不能导致页面白屏。会话检查完成后导航栏自动更新。受保护（`requiresAuth`）与仅未登录页（`anonOnly`）路由会等待初始化。

### Q13: 请求失败返回 429——UI 如何表现？

Better Auth 层把 429 映射为 `RATE_LIMITED` 并携带 `details.resetAt`，相关页面显示由 `errorToResetAt()` 得出的重试时间。axios 层不特判 429：业务请求被限流时按 API 自己的错误展示。

### Q14: 有测试吗？

有：当前工作树 41 个 Vitest 测试文件。`pnpm test:unit` 是监听模式，单次运行用 `pnpm test:unit -- --run`。举报测试覆盖创建/附件重试、我的举报列表、staff/admin 控件边界与 SSE 刷新；工单测试覆盖客户端 API、Portal/Detail/Queue、附件选择器、SSE 事件合并和统计视图。见 [§12](#12-测试)。

### Q15: `localhost:51640` 连不上？

开发服务器只绑 IPv4 回环（`host: '127.0.0.1'`）。请打开 `http://127.0.0.1:51640`。Windows 上 `localhost` 往往先解析到 `::1`；代理开 TUN 模式时 `localhost` 还可能被解析成假 IP。IP 字面量不经过 DNS，两种问题都绕开。

### Q16: `prebuild` 提示 ffmpeg 核心缺失？

ffmpeg wasm 核心不入库。配置了 Release 直链时 `scripts/fetch-ffmpeg-core.mjs` 会下载；否则只警告、构建继续，因为只有管理端的视频证据转码需要它。设 `FFMPEG_CORE_STRICT=1` 可让核心缺失直接让构建失败。

---

## 15. 维护注意事项

### 15.1 修改首页内容

- **Hero 文案、截图、演示区阶段、QQ 群链接**：`src/config/home-content.ts`。`HERO_COPY` 同时供静态壳（`src/shell/HomeShell.vue`）使用，重新构建后两者一起变
- **区块文案**：`src/i18n/locales/zh.ts` 与 `en.ts`
- **区块顺序与分隔**：`Home.vue`
- **样式**：`src/styles/desktop/home-styles.css`、`home-sections.css`、`src/styles/mobile/home-mobile.css`

### 15.2 新增团队成员

在 `src/config/team-members.ts` 的 `contributors` 里加一个对象（字段：`name`、`avatar`、`roleKey` 对应 `home.team.roles.<key>`、`githubHref`、`githubLabel`、`isOwner`，可选 `extraLinks`，类型为 `qq` 或 `email`）。若是新角色，在 `zh.ts` 与 `en.ts` 同时加翻译。

### 15.3 新增首页区块

1. 创建 `src/components/home/sections/XxxSection.vue`；共用文案与素材放 `src/config/home-content.ts`
2. 在 `Home.vue` 加 loader（`const loadXxx = () => import('@/components/home/sections/XxxSection.vue')`）和一个 `AsyncSection`，传 `:loader` 与 `:on-section-mounted="registerLateSection"`
3. 在 `Home.vue` 的样式块里给壳一个类名与 `--lazy-min-h` 估算高度，取略小于终高的值；估大了会留白
4. 需要滚动揭示的元素加 `data-reveal`，区块挂载时 `useHomeReveal` 会注册
5. 桌面与移动端样式继续放首页的共享 CSS 文件

### 15.4 旧布局链

`LayoutCSections.vue` 及其导入的一切（`FeaturesSection`、`ServersSection`、`TeamArtistic`、`TeamCinema`、`TeamBento`、`src/config/home-layout.ts`）已不再渲染，`CURRENT_TEAM_STYLE` 不起作用。`CtaSection`、`RulesTocSection`、`ConnectFlowSection` 同样无引用。要改其中内容，先删除这条链，或把 `Home.vue` 重新接到它上面。

### 15.5 新增 i18n 键

1. 在 `src/i18n/locales/zh.ts` 加中文
2. 在 `src/i18n/locales/en.ts` 加对应英文
3. 组件里用 `t('module.key')` 调用
4. `SimpleRules.vue` 直接导入语言对象，规则内容必须两个文件都改
5. 语言树当前有 23 个顶级模块（见 [§7.3.2](#732-语言文件结构)），新增顶级模块需两文件同步

### 15.6 GSAP 微调点

可调数值以 `微调点：` 注释标注，见 [§7.2.5](#725-微调点注释)。全局搜索 `微调点：` 定位全部。

### 15.7 依赖更新

```bash
pnpm outdated      # 列出过时依赖
pnpm update        # 在版本范围内更新（谨慎，注意破坏性变更）
pnpm update vue    # 更新单个包
```

- **GSAP**：查阅 [GSAP Changelog](https://gsap.com/docs/v3/AllPlugins/) 了解破坏性变更，确认插件注册与 `matchMedia` API 兼容，再跑 `pnpm type-check` 与 `pnpm build`
- **unified / remark / rehype**：成组升级，升级后重新核验 sanitize schema（新的默认标签可能被丢弃或新增允许）
- **pnpm**：workspace 文件承载 `patchedDependencies` 与 `allowBuilds`，本地版本与 `netlify.toml` 的 `PNPM_VERSION` 保持一致

### 15.8 Lenis 配置

Lenis 配置在 `src/bootstrap.ts`：

| 参数              | 当前值 | 调大的效果                 |
| ----------------- | ------ | -------------------------- |
| `duration`        | `1.2`  | 更慢更顺滑；调小更跟手     |
| `wheelMultiplier` | `1.2`  | 滚轮滚动更快               |
| `touchMultiplier` | `1.5`  | 触摸滚动更快               |

### 15.9 新增路由

新增路由时先判断是否公开。需要进入 sitemap/meta 页的公开路由同步三处：

1. `src/router/index.ts` —— 路由与 `meta.og`
2. `src/utils/generate-sitemap.ts` —— 静态路由表
3. `src/utils/generate-meta-pages.ts` —— `PAGE_META`（需要独立分享预览时）

需要登录的举报路由不加入公共 sitemap；`/community/reports` 使用 `requiresRoles`，并保持在 `/admin` 父路由之外，避免把 staff 权限扩大到整个管理后台。

### 15.10 存储键

新增 `localStorage`、`sessionStorage` 或 cookie 键时，同步更新 [§9](#9-本地存储与-cookie)。

---

## 16. 贡献指南

### 16.1 开发工作流

1. **Fork** 仓库到你的 GitHub 账号
2. **Clone** 到本地并 `cd craft.luminolsuki.moe`
3. **安装依赖**：`pnpm install`
4. **创建分支**：`git checkout -b feat/your-feature`
5. **开发**：`pnpm dev`
6. **验证**：`pnpm type-check && pnpm test:unit -- --run && pnpm build`
7. **提交**（Conventional Commits）：`git commit -m "feat(home): describe the change"`
8. **推送**并发起 **Pull Request**

### 16.2 PR 指南

- 标题遵循 Conventional Commits
- 说明改了什么、为什么改
- 确保 `pnpm type-check`、`pnpm test:unit -- --run` 与 `pnpm build` 通过
- UI 变更附截图
- 遵守 [§11.7](#117-公开仓库守则) 的公开仓库守则

### 16.3 代码审查标准

- TypeScript 类型完整；ESLint 与 Prettier 干净
- 动画包含触屏与「减少动态效果」的 `matchMedia` 降级
- 配置集中在 `src/config/`，可复用逻辑在 `src/composables/`
- 认证与会话状态只经 stores 管理；token 不落入 `localStorage` 或 `sessionStorage`
- 前端权限检查绝不替代后端强制鉴权

---

## 17. 许可证

本项目基于 [GNU Affero General Public License v3.0](https://www.gnu.org/licenses/agpl-3.0.html) 发布，许可证全文见仓库根目录的 [`LICENSE`](../LICENSE)。

---

## 18. 致谢

- [Vue.js](https://vuejs.org/) · [Vite](https://vite.dev/) · [TypeScript](https://www.typescriptlang.org/) · [Vue Router](https://router.vuejs.org/) · [Pinia](https://pinia.vuejs.org/) · [vue-i18n](https://vue-i18n.intlify.dev/)
- [GSAP](https://gsap.com/) —— Web 动画平台
- [Lenis](https://lenis.darkroom.engineering/) —— 平滑滚动
- [Three.js](https://threejs.org/) · [OGL](https://github.com/oframe/ogl) —— WebGL 渲染
- [Better Auth](https://www.better-auth.com/) —— 认证框架
- [unified / remark / rehype](https://unifiedjs.com/) —— Markdown 渲染管线
- [KaTeX](https://katex.org/) · [highlight.js](https://highlightjs.org/) · [Umami](https://umami.is/) · [mc-heads.net](https://mc-heads.net/)
- [LuminolMC](https://github.com/LuminolMC) —— 附属 Minecraft 服务器

---

## 19. 联系方式

- **仓库**：[craft.luminolsuki.moe](https://github.com/LuminolCraft/craft.luminolsuki.moe)
- **团队**：[LuminolCraft GitHub](https://github.com/LuminolCraft)
- **官网**：[luminolcraft.com](https://luminolcraft.com)
- **QQ 群**：`993953379` —— 通过 [支持页](https://luminolcraft.com/Support) 加入
- **服主**：MrHua269 —— [GitHub](https://github.com/MrHua269)

---

<div align="center">

**LuminolCraft** · 基于 Vue 3 + GSAP 构建 · AGPL-3.0

</div>
