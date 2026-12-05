# LuminolCraft

<div align="center">

![Vue 3](https://img.shields.io/badge/Vue-3.5.25-42b883?style=flat-square&logo=vue.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9.0-3178c6?style=flat-square&logo=typescript)
![Vite](https://img.shields.io/badge/Vite-7.2.4-646cff?style=flat-square&logo=vite)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.19.0-339933?style=flat-square&logo=node.js)
![pnpm](https://img.shields.io/badge/pnpm-recommended-F69220?style=flat-square&logo=pnpm)
![License](https://img.shields.io/badge/License-AGPL_v3-blue?style=flat-square)

[English](README.md) | [简体中文](README.zh-CN.md)

</div>

---

LuminolCraft 是 LuminolMC 附属的 Minecraft 服务器官方网站，是一个基于 Vue 3 构建的现代化单页应用（SPA）。网站提供服务器状态监控、新闻资讯、服务器规则与支持信息，并在 GSAP 专业动画系统、Lenis 惯性滚动、多语言与双主题支持之上构建了完整的账号系统（邮箱 + OAuth 注册/登录、用户中心与管理后台），同时针对桌面与移动设备进行了深度响应式适配。

---

## 目录

- [1. 项目概述](#1-项目概述)
- [2. 核心功能](#2-核心功能)
- [3. 技术栈](#3-技术栈)
- [4. 环境配置](#4-环境配置)
- [5. 快速开始](#5-快速开始)
- [6. 项目结构](#6-项目结构)
- [7. 核心模块解析](#7-核心模块解析)
  - [7.1 首页布局系统](#71-首页布局系统)
  - [7.2 GSAP 动画系统](#72-gsap-动画系统)
  - [7.3 国际化（i18n）](#73-国际化i18n)
  - [7.4 主题系统](#74-主题系统)
  - [7.5 路由与导航守卫](#75-路由与导航守卫)
  - [7.6 服务器状态监控](#76-服务器状态监控)
  - [7.7 新闻系统](#77-新闻系统)
  - [7.8 Markdown 渲染管线](#78-markdown-渲染管线)
  - [7.9 SEO 优化](#79-seo-优化)
- [8. API 约定（前端可见行为）](#8-api-约定前端可见行为)
- [9. 本地存储与 Cookie](#9-本地存储与-cookie)
- [10. 配置参考](#10-配置参考)
- [11. 开发规范](#11-开发规范)
- [12. 测试策略](#12-测试策略)
- [13. 构建与部署](#13-构建与部署)
- [14. 常见问题（FAQ）](#14-常见问题faq)
- [15. 维护注意事项](#15-维护注意事项)
- [16. 贡献指南](#16-贡献指南)
- [17. 许可证](#17-许可证)
- [18. 致谢](#18-致谢)
- [19. 联系方式](#19-联系方式)

---

## 1. 项目概述

### 1.1 简介

LuminolCraft 是 LuminolMC 附属的 Minecraft 服务器官方网站。项目基于 Vue 3 + TypeScript + Vite 构建，是一个功能完整的现代化单页应用（SPA），提供实时服务器状态监控、服务端驱动的新闻系统（服务端分页/搜索 + HTTP 缓存）、规则说明与支持渠道；自 Nexus 账号系统引入以来，还提供邮箱/OAuth 认证、用户中心（`/settings`）与管理后台（`/admin`）。

### 1.2 背景

LuminolCraft Minecraft 服务器需要一个现代化、高性能的 Web 平台来服务玩家社区：实时服务器信息、新闻更新、账号与 Minecraft 身份管理以及支持资源——同时注重视觉表现力与交互体验。

### 1.3 项目定位

本项目是一个现代化单页应用（SPA），提供以下能力：

- 实时服务器状态监控（在线人数、运行状态）
- 动态新闻系统（服务端分页/筛选/搜索 + unified/remark/rehype 渲染 + KaTeX + 语法高亮 + 月度归档）
- 站内通知中心（收件箱式阅读面板、SSE 实时推送、公告铃铛）
- Luminol 社区助手（`/Luminol` AI 对话）
- 账号系统：邮箱/OAuth 登录、邮箱验证、密码重置、会话管理、账号关联
- 用户中心：资料编辑、含游戏内核验的 Minecraft 绑定、个人封禁记录
- 管理后台：用户/角色管理、通知发布、含证据的封禁管理、审计日志
- 服务器规则与支持信息展示
- 多语言（中文/英文）与双主题（浅色/深色，默认深色）支持
- 桌面与移动端深度响应式适配
- GSAP 动画（Pin-Scrub 滚动叙事、入场动画、View Transitions 主题切换）
- SEO 优化（Open Graph 标签、构建期静态 meta 页、Sitemap 生成、Canonical URL）

### 1.4 业务目标

- **社区活跃**：通过实时信息与新闻资讯培养活跃的玩家社区
- **服务器透明度**：提供服务器状态与在线人数的可视化展示
- **身份与治理**：让玩家绑定自己的 Minecraft 身份，让管理人员基于证据管理封禁
- **赞助支持**：通过专门的支持页面维持服务器运营

### 1.5 技术目标

- **高性能**：代码分割、terser 压缩、CSS 代码分割、构建期 SSR 首屏壳（FCP 不等 JS）、bootstrap chunk modulepreload、英文语言包按需加载、首屏体积门禁（`pnpm check:budget`）、基于 HTTP 的新闻缓存（ETag + stale-while-revalidate）
- **类型安全**：完整 TypeScript 覆盖，配合 `vue-tsc` 类型检查
- **响应式设计**：桌面端与移动端分离的 CSS
- **国际化**：内置中英双语，`localStorage` 持久化
- **安全模型**：任何 token 都不存入 JavaScript；会话存于 HttpOnly Cookie；登录状态的唯一事实来源始终是服务器
- **SEO**：每路由独立 Open Graph 标签、构建期静态 meta 页、自动 Sitemap 生成、Canonical URL
- **动画体验**：GSAP Pin-Scrub 滚动叙事 + Lenis 惯性滚动，含触屏/reduceMotion 降级

### 1.6 目标受众

- LuminolCraft Minecraft 服务器玩家
- 项目维护者与贡献者
- 对服务器状态感兴趣的 Minecraft 社区成员
- 希望学习 Vue 3 + GSAP 动画架构的前端开发者

---

## 2. 核心功能

### 2.1 服务器状态监控

通过 mcstatus.io API 实时获取服务器在线状态与在线人数（目标 `luminolcraft.com`），在首页 Hero 下方的状态带（`StatusSection.vue`）展示：带动画的在线人数、两个服务器版本格与在线/离线指示。详见 [§7.6](#76-服务器状态监控)。

### 2.2 新闻系统

动态新闻列表与详情页，具备完整的 unified/remark/rehype 渲染管线、KaTeX 数学公式、语法高亮、服务端分页/筛选/搜索、标签过滤、全文搜索、月度归档以及 GSAP Flip 图片灯箱。详见 [§7.7](#77-新闻系统) 与 [§7.8](#78-markdown-渲染管线)。

### 2.3 首页布局

`Home.vue` 只静态导入**必保首帧**——`HeroSection`（按主题分 `HeroDark` / `HeroLight`）与 `StatusSection`。折叠线以下（进服流程 → 眉批分隔 → 封禁公示 → 演示区 → 截图带 → 等高线 → 大事记 → 对比 → 团队）全部包在 `AsyncSection` 里：壳首帧即渲染并预留高度（无 CLS），距视口 1600px 时预取，`window load` 后剩余区块按 DOM 顺序错峰补载，仅做 opacity 淡入。

原 Bento 外壳（`LayoutCSections.vue` + `FeaturesSection` / `ServersSection` + `TeamArtistic`/`TeamCinema`/`TeamBento` 样式池）**已不再挂载**——仅作保留参考；团队区块现在是单一的 `TeamSection.vue`。团队成员数据仍来自 `src/config/team-members.ts`。

### 2.4 多语言支持

基于 `vue-i18n` Composition API（`legacy: false`）内置中文（`zh`）与英文（`en`）国际化。语言选择持久化到 `localStorage`（键：`locale`），默认中文，回退英文。英文语言包（54KB 源文本）经 `ensureEnLocale()` **按需动态加载**——中文用户不背这份体积。`TocToggles.vue` 中的语言切换按钮当前被隐藏（`display: none`），i18n 逻辑完整保留。详见 [§7.3](#73-国际化i18n)。

### 2.5 主题切换

浅色/深色双主题，**默认深色**——`index.html` 中的内联脚本在 CSS/JS 之前设置 `data-theme`，首屏绝不闪浅色（显式 `theme=light` Cookie 时尊重）。深色模式载体是 `html[data-theme="dark"]` 属性；主题切换动画使用 **View Transitions API**，由 GSAP 驱动像素化圆形遮罩（含遮罩淡出回退方案）。选择持久化在 `theme` Cookie 中，有效期 1 年。详见 [§7.4](#74-主题系统)。

### 2.6 GSAP 动画系统

项目集成 GSAP 并注册 8 个插件，具备 `gsap.matchMedia()` 响应式降级（双断点 + reduce-motion 分支），以及由单一共享 ticker 驱动的 Lenis 惯性滚动。详见 [§7.2](#72-gsap-动画系统)。

### 2.7 SEO 优化

- 每路由独立 Open Graph 标签（title/description/image/type/url）
- Twitter Card 支持
- Canonical URL（移除查询字符串）
- 自动 Sitemap 生成（`generate-sitemap.ts`）**与构建期静态 meta 页**（`generate-meta-pages.ts` 为每个路由与每篇新闻写入带真实标题/描述/OG 的 `dist/<路径>/index.html`，爬虫与 IM 分享预览永远看不到 SPA 占位）
- `robots: index, follow`

### 2.8 响应式设计

桌面端与移动端 CSS 分离（`src/styles/desktop/` 与 `src/styles/mobile/`）。移动端简化动画与布局，以获得流畅的触屏体验。动画降级阈值为 `769px`（交互与 Lenis）和 `1024px`（pin 类滚动动画）——见 [§7.2.3](#723-matchmedia-降级策略)。

### 2.9 数据统计

集成 Umami 隐私优先统计平台，经 `@unhead/vue` 在 `src/bootstrap.ts` 中注入——**仅生产构建**（dev 流量不得污染线上统计）。

### 2.10 认证与账号安全

网站内置完整的账号系统（Nexus），基于 Better Auth 构建：

- **邮箱/密码注册与登录**，具备结构化错误分支
- **邮箱验证门禁**：未验证账号无法登录；登录页提供带 **60 秒重发冷却** 的重发按钮；注册页展示页内成功态并轮询验证状态，一旦邮件链接被点击（任意浏览器，15 分钟窗口）即自动登录
- **GitHub OAuth 登录**（整页跳转流程）
- **QQ OAuth 登录当前已禁用**（灰置占位）；仅保留 QQ *账号关联*
- **记住我**（延长会话有效期）
- **忘记/重置密码**，经邮件链接完成（令牌绝不持久化到客户端）
- **会话与设备管理**：列出会话、远程吊销单个会话、处处登出；吊销当前会话会立即失效本地状态
- QQ 与 GitHub 的**账号关联/解绑**（最后登录方式不可解绑）
- **OAuth 空壳账号补全**：QQ 创建的未验证邮箱账号可设置/修改邮箱并设置密码
- **账号注销**（自助、不可逆），含多步确认；视登录方式需要账号密码或显式确认
- **跨标签页登录状态同步**：一个标签页登录/登出会广播 `localStorage` 信号；其他标签页重新校验服务器会话并纠正自身路由
- **JavaScript 中无 token**：会话是由服务器管理的 HttpOnly Cookie；Pinia auth store 仅是 UI 缓存

### 2.11 用户中心（`/settings`）

侧边栏布局外壳，含三个子路由（需登录）：

- **资料**：编辑用户名与邮箱；头像派生自用户的 Minecraft 皮肤（经 mc-heads.net）
- **Minecraft 绑定**（仅 Java 版）：
  - 仅输入游戏内玩家名（3–16 字符，字母/数字/下划线，提交时**区分大小写**）
  - 两步核验：提交后签发 **6 位数字码**；玩家在服务器大厅执行 `/v <code>` 确认；有效期约 **10 分钟**
  - 单一待核验（pending）强制：已有一个进行中时再次提交会显示冲突指引；取消操作幂等，可立即重新提交
  - 待核验状态镜像到 `localStorage`，其他标签页/刷新可恢复指引
- **安全**：会话/设备列表、已关联登录方式与账号注销（见 §2.10）

### 2.12 管理后台（`/admin`）

沉浸式控制台（独立布局外壳，无站点导航），由 `requiresAuth` + `requiresPermission('admin:access')` 把关：

- **用户管理**：分页用户列表（20/页）与用户详情；授予/撤销角色——**owner** 角色的授予入口仅对 owner 可见
- **Minecraft 管理**：强制解绑用户的 Minecraft 账号
- **通知发布**：向全员或指定用户发布公告/警示（`/admin/notifications`），查看并删除已发批次（`/admin/notifications/sent`）
- **封禁管理**：按游戏内名称或 UUID 搜索目标，抽屉式创建/修改/撤销封禁（永久或限期），支持**证据客户端重编码上传**（JPEG/PNG/WebP/AVIF → AVIF/WebP，GIF/MP4/WebM 经 ffmpeg wasm 转动画 AVIF；单文件 ≤ 5 MiB）与会话内证据预览/下载
- **审计日志**：可过滤的敏感操作记录；**仅 owner 可触发的归档**
- **`/admin/forbidden`**：无管理权限用户的专属 403 视图

> 前端权限检查纯粹是 UI 体验（入口可见性、路由守卫）。**真正的鉴权始终由后端 API 强制执行。**

---

## 3. 技术栈

### 3.1 运行时依赖

| 库                                                           | 版本     | 用途                                                       |
| ------------------------------------------------------------ | -------- | ---------------------------------------------------------- |
| vue                                                          | ^3.5.25  | 渐进式 JavaScript 框架                                     |
| vue-router                                                   | ^4.6.3   | Vue.js 官方路由                                            |
| pinia                                                        | ^3.0.4   | 状态管理                                                   |
| vue-i18n                                                     | ^9.14.4  | 国际化                                                     |
| @unhead/vue                                                  | ^1.9.5   | Head 标签管理（SEO/Umami）                                 |
| @vueuse/core                                                 | ^14.4.0  | Vue 组合式工具（如 `useMediaQuery`）                       |
| better-auth                                                  | ^1.7.2   | 认证客户端（邮箱 + OAuth）                                 |
| axios                                                        | ^1.20.0  | Nexus 业务 API 客户端                                      |
| gsap                                                         | ^3.15.0  | 专业动画库                                                 |
| lenis                                                        | ^1.3.25  | 惯性滚动库                                                 |
| unified                                                      | ^11.0.5  | Markdown 渲染管线核心                                      |
| remark-parse / -gfm / -math / -directive                     | ^11–^4   | Markdown 解析（GFM、数学、指令）                           |
| remark-rehype                                                | ^11.1.2  | mdast → hast 转换                                          |
| rehype-slug / -autolink-headings                             | ^6–^7    | 标题 id + 锚点链接                                         |
| rehype-katex                                                 | ^7.0.1   | 数学公式渲染（KaTeX ^0.16.27）                             |
| rehype-highlight                                             | ^7.0.2   | 语法高亮（经 lowlight → highlight.js ^11.11.1）            |
| rehype-sanitize                                              | ^6.0.0   | XSS 白名单净化                                             |
| rehype-stringify                                             | ^10.0.1  | hast → HTML 字符串                                         |
| unist-util-visit                                             | ^5.1.0   | 树遍历（用于自定义 rehype 插件）                           |
| lodash                                                       | ^4.17.21 | 工具函数（如新闻管理器中的 debounce）                      |

遗留 / 未使用的运行时依赖（保留在 `package.json` 中，但不在活跃路径上）：

| 库          | 版本     | 状态                                                                   |
| ----------- | -------- | ---------------------------------------------------------------------- |
| marked      | ^17.0.1  | 遗留：仅被新闻管理器的遗留渲染路径引用                                 |
| chart.js    | ^4.5.1   | 遗留：仅被未挂载的 `MarkdownRenderer.vue` 引用                         |
| @unhead/ssr | ^2.0.19  | 未使用（纯 SPA 项目中的 SSR 工具）                                     |
| hast        | ^1.0.0   | 未使用（hast 类型来自 `@types/hast`）                                  |

### 3.2 开发依赖

| 库                             | 版本    | 用途                             |
| ------------------------------ | ------- | -------------------------------- |
| vite                           | ^7.2.4  | 构建工具                         |
| @vitejs/plugin-vue             | ^6.0.2  | Vue SFC 支持                     |
| vite-plugin-vue-devtools       | ^8.0.5  | 开发者工具                       |
| typescript                     | ~5.9.0  | 类型检查                         |
| vue-tsc                        | ^3.2.1  | Vue 类型检查                     |
| vitest                         | ^4.0.14 | 单元测试框架                     |
| @vue/test-utils                | ^2.4.6  | Vue 测试工具                     |
| jsdom                          | ^27.2.0 | 测试 DOM 环境                    |
| eslint                         | ^9.39.1 | 代码检查                         |
| eslint-plugin-vue              | ~10.5.1 | Vue ESLint 规则                  |
| @vitest/eslint-plugin          | ^1.5.0  | Vitest ESLint 规则               |
| @vue/eslint-config-typescript  | ^14.6.0 | TS ESLint 配置                   |
| @vue/eslint-config-prettier    | ^10.2.0 | Prettier/ESLint 集成             |
| prettier                       | 3.6.2   | 代码格式化                       |
| terser                         | ^5.44.1 | JS 压缩                          |
| tsx                            | ^4.21.0 | TypeScript 执行（Sitemap）       |
| sitemap                        | ^9.0.0  | Sitemap 生成                     |
| npm-run-all2                   | ^8.0.4  | 并行脚本运行器                   |
| unhead                         | 2.1.1   | Unhead peer/工具                 |
| jiti                           | ^2.6.1  | TS 配置加载器                    |
| @tsconfig/node24 / @vue/tsconfig | —     | 共享 TS 配置                     |
| @types/node / @types/hast / @types/jsdom | — | 类型定义                    |

### 3.3 GSAP 插件

以下插件在 `src/gsap/plugin-setup.ts` 中注册：

| 插件              | 用途                                 | 当前是否有视图使用？              |
| ----------------- | ------------------------------------ | --------------------------------- |
| ScrollTrigger     | 滚动触发动画（核心）                 | 是                                |
| ScrollToPlugin    | 平滑滚动动画                         | 否（已注册，保留）                |
| SplitText         | 文本拆分动画                         | 是                                |
| Flip              | 布局过渡动画                         | 否（已注册，保留）                |
| CustomEase        | 自定义缓动曲线                       | 是                                |
| DrawSVGPlugin     | SVG 绘制动画                         | 否（已注册，保留）                |
| MotionPathPlugin | 路径运动动画                         | 是                                |
| MorphSVGPlugin    | SVG 形变动画                         | 否（已注册，保留）                |

> `SplitText`、`CustomEase`、`DrawSVGPlugin` 与 `MorphSVGPlugin` 曾为付费 Club 插件；自 GSAP 3.13 起随官方 npm 包免费提供。

---

## 4. 环境配置

### 4.1 前置要求

| 要求            | 版本                                               | 备注                               |
| --------------- | -------------------------------------------------- | ---------------------------------- |
| Node.js         | `^20.19.0` 或 `>=22.12.0`                          | 见 `package.json` 的 `engines` 字段 |
| 包管理器        | pnpm（推荐）或 npm                                 | pnpm 更快且磁盘占用更低            |
| Git / 浏览器    | 任意 / 现代常青浏览器                              | 版本控制；开发与测试               |

### 4.2 开发环境搭建

```bash
# 1. 克隆仓库
git clone <repository-url>
cd craft.luminolsuki.moe

# 2. 安装依赖（推荐 pnpm）
pnpm install
```

### 4.3 验证环境

```bash
node -v    # 预期：v20.19.0 或更高
pnpm -v    # 预期：9.x 或更高（如已安装）
```

---

## 5. 快速开始

### 5.1 启动开发服务器

```bash
pnpm dev
```

**预期输出：**

```
  VITE v7.2.4  ready in 320 ms

  ➜  Local:   http://127.0.0.1:51640/
  ➜  Network: use --host to expose
  ➜  press h + enter to show help
```

> **注意**：开发服务器端口为 **51640**，绑定 **127.0.0.1**（在 `vite.config.ts` 的 `server.host` / `server.port` 中配置——显式 IPv4 回环避免 `localhost` 解析到 `::1` 或被 fake-ip 劫持）；浏览器会自动打开。

### 5.2 完整命令参考

| 命令                    | 说明                                              |
| ----------------------- | ------------------------------------------------- |
| `pnpm dev`              | 启动开发服务器（127.0.0.1:51640，自动打开浏览器） |
| `pnpm build`            | 类型检查 + 构建（客户端 + SSR 壳）+ Sitemap + meta 页 |
| `pnpm build-only`       | 仅构建（不含类型检查与 Sitemap/meta 页）          |
| `pnpm build:shell`      | 构建首屏 SSR 壳并注入 `dist/index.html`           |
| `pnpm preview`          | 预览生产构建                                      |
| `pnpm test:unit`        | 运行单元测试（Vitest）                            |
| `pnpm type-check`       | TypeScript 类型检查（vue-tsc）                    |
| `pnpm lint`             | ESLint 检查并自动修复                             |
| `pnpm format`           | Prettier 格式化 `src/`                            |
| `pnpm generate-sitemap` | 仅生成 Sitemap                                    |
| `pnpm check:budget`     | 首屏 JS 体积门禁（在 `build-only` 后运行）        |

### 5.3 生产构建

```bash
pnpm build
```

**预期输出（结尾）：**

```
✓ built in 8.42s
Sitemap generated successfully!
```

构建流程：`type-check` 与 `build-only` 并行运行（`run-p`），随后生成 Sitemap 与逐路由/逐新闻的 meta 页。`build-only` = `vite build`（客户端）+ `pnpm build:shell`（SSR 壳，由 `scripts/inject-shell.mjs` 注入 `dist/index.html`）。`prebuild` 钩子会拉取用于证据视频转码的 ffmpeg wasm 核心。

### 5.4 运行测试

```bash
# 运行一次
pnpm test:unit

# 监视模式
pnpm test:unit -- --watch
```

> 单元测试以 `*.test.ts` 与被测代码同置（Vitest 自动识别）；`vitest.setup.ts` 为 jsdom 补 `window.matchMedia`。见 [§12](#12-测试策略)。

### 5.5 代码检查与格式化

```bash
# ESLint 检查并修复
pnpm lint

# Prettier 格式化
pnpm format
```

---

## 6. 项目结构

### 6.1 目录树

```
craft.luminolsuki.moe/
├── public/                      # images/（WebP/AVIF）· favicon.ico
├── src/
│   ├── components/
│   │   ├── auth/                # AuthSplitLayout · AuthField · AuthButton · LinkedAccounts · SessionListItem
│   │   ├── account/             # DangerZone（注销流程）· MergeGuideBanner
│   │   ├── settings/            # SettingsLayout.vue（用户中心外壳）
│   │   ├── admin/               # AdminLayout.vue（管理后台外壳）
│   │   ├── home/
│   │   │   ├── hero/            # HeroDark · HeroLight（按主题切换的体素场景）
│   │   │   ├── sections/        # Hero · Status · ConnectFlow · BansPublic · Showcase · Gallery · Contour · Timeline · Compare · Team
│   │   │   ├── team/            # TeamArtistic · TeamCinema · TeamBento（遗留样式池，未挂载）
│   │   │   └── fx/              # 首页作用域视觉特效
│   │   ├── common/              # AsyncSection · ToastHost · MagneticCornerFrame · ImageSkeleton · RevealCard
│   │   ├── ai/                  # AiChatPopover · AiMessageContent（Luminol 助手）
│   │   ├── news/                # NewsCard · NewsSearch · NewsPagination · NewsSkeleton · LayoutToggle
│   │   ├── Navbar.vue           # 导航栏
│   │   ├── Footer.vue           # 页脚（消费 netlify/functions/version.js / __APP_VERSION__）
│   │   ├── NotificationBell.vue # 公告铃铛（新闻驱动）
│   │   ├── SidebarToc.vue       # 新闻详情目录
│   │   ├── TocToggles.vue       # 主题切换（语言按钮隐藏）
│   │   └── UserAvatar.vue       # 头像渲染
│   ├── composables/             # 25 个组合式函数（见 6.3）
│   ├── config/                  # app-config.ts · home-content.ts · home-layout.ts · team-members.ts · evidence-upload.ts · world-map.ts · ui-fx.ts
│   ├── directives/
│   │   └── lenisScroll.ts       # v-lenis-scroll 指令（每容器 Lenis）
│   ├── gsap/
│   │   ├── config/              # durations.ts · easings.ts · staggers.ts
│   │   ├── defaults.ts          # 默认动画配置
│   │   ├── index.ts             # 模块入口
│   │   ├── match-media.ts       # 全局 matchMedia 注册表
│   │   └── plugin-setup.ts      # 插件注册（8 个插件）
│   ├── i18n/
│   │   ├── locales/             # zh.ts · en.ts（22 个顶级模块；en 按需加载）
│   │   └── index.ts             # i18n 配置
│   ├── lib/                     # api-base · api · auth-client · admin-user · ai-chat/markdown/url · audit · birthday · confetti · contour · evidence-image · minecraft · skin · username · reserved-username · paged · email-domain
│   ├── router/
│   │   └── index.ts             # Vue Router 配置 + 认证/权限守卫
│   ├── shell/                   # 构建期 SSR 首屏壳（HomeShell · entry · shell-css）
│   ├── stores/
│   │   ├── auth.ts              # 会话 UI 缓存 + 跨标签页同步
│   │   ├── authorization.ts     # RBAC store（角色/权限）
│   │   ├── nexus.ts             # 用户域数据（MC 账号、封禁、关联）
│   │   ├── notifications.ts     # 站内通知（SSE + REST + BroadcastChannel）
│   │   ├── toast.ts             # 全局 toast 队列
│   │   └── counter.ts           # （遗留脚手架）
│   ├── styles/
│   │   ├── desktop/             # home / news / news-detail / navigation / monitoring / support / markdown-body
│   │   ├── mobile/              # home / news-detail / navigation / monitoring / notfound / support
│   │   ├── fonts.css · gsap-splittext.css · responsive.css
│   │   ├── theme-colors.css     # 主题颜色变量（三层体系）
│   │   └── typography.css · vercel-design-system.css
│   ├── types/                   # auth.ts · news.ts · nexus.ts · notification.ts
│   ├── utils/
│   │   ├── generate-sitemap.ts · generate-meta-pages.ts · internalPath.ts
│   │   ├── idle-activity.ts · dom-snapshot.ts · lenisInstances.ts · utils.ts
│   │   ├── markdown/            # renderer.ts（unified 管线）· toc.ts（最多 3 级）
│   │   └── news/                # news-api.ts（HTTP）· news-query.ts（URL ↔ 类型化 query）
│   ├── views/
│   │   ├── Home.vue             # 首页（Hero + Status + 折叠线以下 AsyncSection 区块）
│   │   ├── News.vue · NewsDetail.vue · NewsArchive.vue
│   │   ├── NotificationsView.vue  # 收件箱式通知中心
│   │   ├── LuminolChat.vue      # Luminol 社区助手（/Luminol）
│   │   ├── SimpleRules.vue      # 服务器规则（直接导入语言文件）
│   │   ├── Support.vue · Archive.vue（占位外壳）· NotFound.vue
│   │   ├── Login.vue · Register.vue · ForgotPassword.vue · ResetPassword.vue
│   │   ├── VerifyEmail.vue      # 邮箱验证落地页
│   │   ├── AccountSecurity.vue  # 会话 / 账号关联 / 危险区
│   │   ├── HeroLab.vue · HeroLab3D.vue   # 临时头图对照页（/lab/*）
│   │   ├── auth/
│   │   │   └── LinkAccountError.vue   # OAuth 关联失败落地页（/auth/link-error）
│   │   ├── settings/
│   │   │   └── ProfileView.vue · MinecraftView.vue
│   │   └── admin/
│   │       ├── UsersView.vue · UserDetail.vue · BansView.vue
│   │       ├── NotificationComposeView.vue · SentNotificationsView.vue
│   │       ├── AuditView.vue · ForbiddenView.vue（403）
│   │       └── admin-shared.css
│   ├── legacy-notice.ts         # 旧域名静态换站通知（不启动 SPA）
│   ├── bootstrap.ts             # 应用引导（GSAP、Lenis、SEO、Umami）——动态导入
│   ├── App.vue                  # 根组件（hideChrome、跨标签页同步监听）
│   └── main.ts                  # 入口：旧域名分流 → 动态 import('./bootstrap')
├── netlify/functions/           # version.js（页脚版本接口）
├── scripts/                     # inject-shell · fetch-ffmpeg-core · check-perf-budget
├── .editorconfig · .prettierrc.json · eslint.config.ts · index.html
├── netlify.toml · package.json · tsconfig.json · vite.config.ts · vite.shell.config.ts · vitest.config.ts
```

### 6.2 架构图

```mermaid
graph TB
    subgraph View["视图层（views/）"]
        Home["Home.vue"]
        News["News.vue / NewsDetail.vue"]
        Auth["Login / Register / ForgotPassword /<br/>ResetPassword / VerifyEmail / AccountSecurity"]
        Settings["settings/（Profile · Minecraft）"]
        Admin["admin/（Users · UserDetail · Bans · Audit）"]
        Static["SimpleRules / Support / Archive / NotFound"]
    end

    subgraph Component["组件层（components/）"]
        Chrome["Navbar · Footer"]
        LayoutC["home/sections/<br/>Hero · Status · AsyncSection 区块"]
        Team["home/team/（Artistic · Cinema · Bento）"]
        NewsUI["news/* · SidebarToc"]
        AuthUI["auth/* · account/* UI 组件库"]
    end

    subgraph State["状态层（stores/）"]
        AuthStore["auth.ts<br/>（会话 UI 缓存）"]
        AuthzStore["authorization.ts<br/>（角色 / 权限）"]
        NexusStore["nexus.ts<br/>（MC 账号 / 封禁 / 关联）"]
    end

    subgraph Lib["客户端层（lib/）"]
        AuthClient["auth-client.ts<br/>（Better Auth 客户端）"]
        ApiClient["api.ts<br/>（Nexus axios 客户端）"]
        ApiBase["api-base.ts<br/>（同源 /api/* 基础地址）"]
    end

    subgraph Data["数据源"]
        HttpCache[("HTTP 缓存<br/>ETag / max-age")]
        NewsCDN["Nexus 代理 /api/v1/news<br/>（manifest + 文章 Markdown）"]
        McSrv["mcstatus.io API"]
        ApiSvc["API 服务<br/>（经同源代理）"]
    end

    subgraph Tool["工具层"]
        GSAP["gsap/"]
        Composables["composables/"]
        I18n["i18n/"]
        Styles["styles/theme-colors.css"]
        Renderer["utils/markdown/renderer.ts"]
    end

    Home --> LayoutC --> Team
    Home --> McSrv
    News --> NewsUI --> Composables
    Composables --> NexusStore
    Composables --> HttpCache
    Composables --> NewsCDN
    NewsDetail --> Renderer
    Settings --> NexusStore
    Admin --> NexusStore
    Auth --> AuthUI --> AuthStore
    AuthStore --> AuthClient
    AuthzStore --> ApiClient
    NexusStore --> ApiClient
    AuthClient --> ApiBase
    ApiClient --> ApiBase
    ApiBase --> ApiSvc
    Router["路由守卫"] --> AuthStore
    Router --> AuthzStore
    LayoutC --> GSAP
    LayoutC --> Styles
    Chrome --> I18n
```

### 6.3 关键目录说明

| 目录                     | 说明                                                                             |
| ------------------------ | -------------------------------------------------------------------------------- |
| `src/lib/`               | 两个 API 客户端（Better Auth + Nexus axios）、基础 URL 解析与辅助函数            |
| `src/stores/`            | `auth`（会话 UI 缓存）、`authorization`（RBAC）、`nexus`（用户域数据）、`notifications`、`toast` |
| `src/types/`             | 共享领域类型（`auth`、`news`、`nexus`、`notification`）                          |
| `src/composables/`       | 25 个组合式函数：GSAP（`useGsap`、`useEntranceAnimation`、`useHoverAnimation`、`useScrollTrigger`、`useSplitText`）、首页（`useHomeAnimations`）、新闻（`useNewsData`、`useNewsFilter`、`useNewsPagination`、`useNewsDetail`）、UX（`useCookieConsent`、`useLastViewedCookie`、`useLightbox`、`useReadingProgress`、`useArticleAnimations`）、域（`useServerStatus`、`useAiChat`、`useComposeDraft`、`useActivityTrail`）、i18n（`useI18n`） |
| `src/config/`            | 集中配置：应用、首页文案、团队样式与团队数据、证据上传、世界地图、UI 特效         |
| `src/gsap/`              | GSAP 模块：插件注册、默认值、matchMedia                                          |
| `src/utils/markdown/`    | unified 渲染管线与目录构建器                                                     |
| `src/utils/news/`        | 新闻 HTTP 层（news-api）+ URL query ↔ 类型化 query 转换（无客户端缓存）           |
| `src/styles/desktop/` & `mobile/` | 桌面/移动分离样式                                                       |
| `src/i18n/locales/`      | 中英文翻译文件（22 个顶级模块；en 按需加载）                                      |

---

## 7. 核心模块解析

### 7.1 首页布局系统

首页由 `Home.vue` 组装为**必保首帧 + 折叠线以下异步区块**。整体布局切换器已不存在（旧 Bento 外壳 `LayoutCSections.vue` 及其 `FeaturesSection` / `ServersSection` / 团队样式池均为未挂载的保留代码）。

#### 7.1.1 工作原理

只有首帧是静态导入的——它与 Navbar/Footer 同帧渲染（无懒加载白屏闪烁）：

```vue
<!-- src/views/Home.vue -->
<HeroSection />   <!-- 按主题分 HeroDark / HeroLight -->
<StatusSection /> <!-- 实时状态带（mcstatus.io） -->
```

折叠线以下全部包在 `AsyncSection` 里，它首帧即渲染预留高度的壳（无 CLS），按需挂载真实组件：

```vue
<AsyncSection :loader="loadConnectFlow" :on-section-mounted="registerLateSection" />
<!-- ConnectFlow → SectionBreak → BansPublic → Showcase → Gallery →
     SvgContour → SvgTimeline → Compare → Team（其间 SectionBreak ×4） -->
```

加载规则（`src/components/common/AsyncSection.vue`）：

- 壳**距视口 1600px** 时预取；`window load` 后剩余区块按 **DOM 顺序**错峰补载（每个空闲槽一个），快拖滚动条也不会撞见空壳
- 模块到达即挂，**不因用户正在滚动而推迟**；补入仅 **opacity 180ms** 淡入
- 慢网 10s 后显示重试按钮；模块后到也直接挂上去，不丢
- `prefers-reduced-motion`：禁淡入，内容直呈
- 挂载后 `onSectionMounted` 增量注册 `[data-reveal]` 元素（`useHomeReveal`）——视口内区块直接到终态，绝不双重动画

#### 7.1.2 Hero 主题

`HeroSection.vue` 按主题分发：**HeroDark**（等距体素台 + HUD 读数，冷色）与 **HeroLight**（纸面排版 + 体素小屋微缩场景，暖白）。两者不共用布局与图形语言——「屏幕」对「纸」。文案均取自单一内容源 `src/config/home-content.ts`（`HERO_COPY`），构建期 SSR 壳也读同一处。

#### 7.1.3 团队成员共享数据

团队成员数据集中在 `src/config/team-members.ts`（字段：`name`、`avatar`、`roleKey` → `home.team.roles.<key>`、`githubHref`、`githubLabel`、`isOwner`，可选 `qq`/`email` 的 `extraLinks`），供所有团队组件统一导入：

```typescript
export const contributors: Contributor[] = [
    { name: 'MrHua269', roleKey: 'owner', isOwner: true },
    // ... 共 6 名成员
]
```

当前挂载的团队区块是单一的 `TeamSection.vue`（头像 hover 像素溶解）；遗留的 `TeamArtistic` / `TeamCinema` / `TeamBento` 组件与 `src/config/home-layout.ts` 中的 `CURRENT_TEAM_STYLE` 保留但**未挂载**。

---

### 7.2 GSAP 动画系统

项目深度集成 GSAP，以插件注册、响应式降级、惯性滚动与 Pin-Scrub 滚动叙事构建了完整的动画体系。

#### 7.2.1 插件注册

所有 GSAP 插件在 `src/gsap/plugin-setup.ts` 中集中注册：

```typescript
// src/gsap/plugin-setup.ts
export function registerGsapPlugins(): void {
  gsap.registerPlugin(
    ScrollTrigger, ScrollToPlugin, SplitText, Flip,
    CustomEase, DrawSVGPlugin, MotionPathPlugin, MorphSVGPlugin,
  )
}
```

经 `bootstrap.ts` 中的 `setupGsap()` 调用（`main.ts` 动态导入）。全局默认值（`src/gsap/defaults.ts`）：

```typescript
gsap.defaults({
  duration: 0.6,
  ease: 'power2.out',
  overwrite: 'auto',
})
```

#### 7.2.2 Lenis 惯性滚动

`bootstrap.ts` 以 `gsap.matchMedia()` 降级初始化全局（window 级）Lenis：

```typescript
// src/bootstrap.ts（简化）
lenisMm.add(
  {
    isDesktop: '(min-width: 769px) and (pointer: fine)',
    reduceMotion: '(prefers-reduced-motion: reduce)',
  },
  (context) => {
    const { isDesktop, reduceMotion } = context.conditions!
    if (!isDesktop || reduceMotion) return // 触屏或 reduceMotion 时跳过

    globalLenis = new Lenis({
      duration: 1.2,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1.2,
      touchMultiplier: 1.5,
      // 关键：全局 Lenis 永不处理可滚动容器内部的滚轮事件
      // ——它们保持原生滚动（或各自的 Lenis 实例）
      prevent: (node) => { /* 沿 DOM 向上查找 overflow:auto|scroll 容器 */ },
    })

    globalLenis.on('scroll', ScrollTrigger.update)
    lenisInstances.push(globalLenis)

    // 一个共享的 gsap.ticker 回调驱动所有 Lenis 实例
    // （全局实例 + v-lenis-scroll 创建的每容器实例）
    gsap.ticker.add((time) => {
      lenisInstances.forEach((instance) => instance.raf(time * 1000))
    })

    return () => { /* 移除 ticker，销毁全局与指令实例 */ }
  },
)
```

**配置：**

| 参数              | 值                                               | 说明                                             |
| ----------------- | ------------------------------------------------ | ------------------------------------------------ |
| `duration`        | `1.2`                                            | 滚动动画时长（秒）                               |
| `easing`          | `t => Math.min(1, 1.001 - Math.pow(2, -10 * t))` | 指数缓动，反向滚动更顺滑                         |
| `smoothWheel`     | `true`                                           | 启用鼠标滚轮平滑                                 |
| `wheelMultiplier` | `1.2`                                            | 滚轮速度倍率                                     |
| `touchMultiplier` | `1.5`                                            | 触摸速度倍率                                     |
| `prevent`         | 回调                                             | 内部可滚动容器脱离全局 Lenis                     |

`v-lenis-scroll` 指令为每个容器创建 Lenis 实例（如新闻网格），并注册到共享的 `lenisInstances` 注册表中，由单一 `gsap.ticker` 统一驱动。

#### 7.2.3 matchMedia 降级策略

两个断点并存——交互/Lenis 位于 **769px**，pin 类滚动动画位于 **1024px**——且每个分支都有 reduce-motion 回退：

```mermaid
flowchart TD
    A["gsap.matchMedia()"] --> B{条件判断}
    B -->|"min-width: 769px<br/>and pointer: fine"| C["桌面端交互<br/>+ Lenis 惯性滚动"]
    B -->|"min-width: 1024px<br/>and pointer: fine"| D["桌面端 pin 动画<br/>（TeamArtistic / TeamCinema）"]
    B -->|"低于断点<br/>或 pointer: coarse"| E["触屏/移动端<br/>仅入场动画（一次）"]
    B -->|"prefers-reduced-motion: reduce"| F["reduceMotion<br/>跳过所有非必要动画"]
    C --> C1["Lenis 平滑滚动<br/>悬停 / 入场 / stagger"]
    D --> D1["pin: true + scrub<br/>元素持续变换"]
    E --> E1["无 pin、无 Lenis<br/>进入视口时触发一次"]
    F --> F1["直接应用最终状态<br/>动画时长为 0"]
```

> Pin-Scrub 仅存在于 `TeamArtistic` 与 `TeamCinema`；features 区域没有 pin。

#### 7.2.4 Pin-Scrub 设计原则

- **持续的视觉反馈**：pin 期间元素持续变换（位移/旋转/淡入淡出），避免"卡住"感
- GSAP 旋转终值与 CSS 设计值一致，保证 pin 释放后布局不变；区域偏移使用 `margin`（绝不使用 `transform`，否则会与 pin 冲突），卡片偏移使用 `transform`

#### 7.2.5 微调点注释约定

代码中以 `微调点：` 注释标注可调数值——卡片旋转角度、Pin-Scrub 滚动距离（`end: '+=N%'`）、stagger 间隔等。搜索 `微调点：` 可快速定位所有可调参数。

---

### 7.3 国际化（i18n）

#### 7.3.1 配置

```typescript
// src/i18n/index.ts
const savedLocale = localStorage.getItem('locale')
const defaultLocale = savedLocale === 'en' ? 'en' : 'zh'

const i18n = createI18n({
  legacy: false,          // 使用 Composition API
  locale: defaultLocale,  // 默认中文
  fallbackLocale: 'en',   // 回退英文
  messages: { zh },       // en 经 ensureEnLocale() 按需加载
})
```

英文语言包**不在首包**里：首次需要时（存的 locale 是 en，或用户点语言切换）`ensureEnLocale()` 动态导入 `locales/en`——对绝大多数中文用户省下约 45KB 的 bootstrap 体积。

#### 7.3.2 语言文件结构

```
src/i18n/locales/
├── zh.ts    # 中文翻译
└── en.ts    # 英文翻译
```

两个语言文件暴露 **22 个顶级模块键**：

`birthday` · `auth` · `common` · `hero` · `status` · `features` · `servers` · `team` · `footer` · `colorScheme` · `notFound` · `language` · `rules` · `support` · `news` · `cookieConsent` · `home` · `settings` · `minecraft` · `notification` · `resume` · `admin`

组件经 `t('module.key')` 消费。

> **例外**：`SimpleRules.vue` **直接**导入语言对象（`import zh from '../i18n/locales/zh'`）而不经过 `t()`。新增规则内容必须同时加入*两个*语言文件，否则其中一种语言会静默缺失。

#### 7.3.3 持久化与切换

- 语言选择存储在 `localStorage`（键：`locale`）
- 切换逻辑位于 `TocToggles.vue`，但其按钮当前经 `display: none` 隐藏；i18n 机制保持完整接线

#### 7.3.4 新增 i18n 键示例

```typescript
// src/i18n/locales/zh.ts
home: {
  team: {
    roles: {
      owner: '服主',            // 新增
      survivalAdmin: '生存管理',
    },
  },
}

// src/i18n/locales/en.ts
home: {
  team: {
    roles: {
      owner: 'Owner',           // 对应英文
      survivalAdmin: 'Survival Admin',
    },
  },
}
```

---

### 7.4 主题系统

#### 7.4.1 主题颜色变量

主题相关 CSS 变量集中在 `src/styles/theme-colors.css`，构成**三层体系**：

| 层                           | 内容                                                                        |
| ---------------------------- | --------------------------------------------------------------------------- |
| `--vercel-*`                 | Vercel/Geist 中性色阶 + 强调色（在 `vercel-design-system.css` 中亦有重复定义） |
| `--bases-*` / `--bases-dark-*` | 项目浅色调色板（紫色主色 `#a78bfa`）及其深色对应值                        |
| 语义映射                     | `:root` 将浅色值映射到语义名（`--text-color`、`--background-color` 等）；`html[data-theme="dark"]` 将其重映射为 `--bases-dark-*` 值 |

```css
:root {
  --text-color: var(--bases-text-color);      /* 语义化浅色映射 */
  --background-color: var(--bases-bg);
}

html[data-theme='dark'] {
  --text-color: var(--bases-dark-text-color); /* 重映射到深色调色板 */
  --background-color: var(--bases-dark-bg);
}
```

> `data-vt` 属性**不是**深色模式载体——它仅在 View Transition 进行期间设置，用于在主题切换快照时冻结 CSS `transition`。深色模式载体是 `data-theme`。

#### 7.4.2 主题切换动画

切换开关（位于 `TocToggles.vue`）使用 **View Transitions API** 实现像素化圆形揭示：

1. 生成一个 **32×32 像素化 SVG 圆形**作为 `::view-transition-new(root)` 的 `mask-image`
2. GSAP 在 **0.8 秒**内将 `--reveal-size` 从 `0` 动画到 `maxDist × 2`（距视口最远角的距离），遮罩从点击点扩张
3. 动画进行中再次点击会反转补间而不是二次翻转；`prefers-reduced-motion` 时立即切换
4. **回退方案**：当 View Transitions API 不可用时，改用染上旧背景色的遮罩层淡出

选择持久化在 **`theme` Cookie 中 1 年**（`theme=light|dark; path=/; max-age=31536000`）。**默认深色**：`index.html` 的内联头脚本在任何 CSS/JS 运行前就设好 `data-theme`——只有显式 `theme=light` 才转浅色，首屏绝不闪浅色。

#### 7.4.3 不存在的功能

- **没有配色方案切换功能**：`ColorSchemeSwitcher.vue` 是无引用的遗留文件，且不存在任何 `data-color-scheme` CSS 规则
- 语言切换按钮已隐藏（`display: none`）——见 §7.3.3

---

### 7.5 路由与导航守卫

#### 7.5.1 路由表

| 路由                     | 名称             | 组件                               | Meta                                            | 说明                                                                              |
| ------------------------ | ---------------- | ---------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------- |
| `/`                      | Home             | `Home.vue`（**静态导入**）         | `og`                                            | 首页（Hero + Status 必保首帧，折叠线以下走 AsyncSection）；静态导入使其与 Navbar/Footer 同帧渲染，消除懒加载白屏闪烁 |
| `/SimpleRules`           | SimpleRules      | `SimpleRules.vue`                  | `og`                                            | 服务器规则                                                                        |
| `/Support`               | support          | `Support.vue`                      | `og`                                            | 支持页                                                                            |
| `/Luminol`               | luminol          | `LuminolChat.vue`                  | `title`、`description`、`og`                    | Luminol 社区助手（AI 对话）                                                       |
| `/news`                  | news             | `News.vue`                         | `og`                                            | 新闻列表（服务端分页/筛选/搜索）；别名 `/News`                                   |
| `/news/archive`          | news-archive     | `NewsArchive.vue`                  | `og`                                            | 按月分组的归档时间线（声明在 `/news/:slug` 之前）                                 |
| `/news/:slug`            | news-detail      | `NewsDetail.vue`                   | `og`                                            | 永久 slug 详情页                                                                  |
| `/NewsDetail`            | newsdetail       | `NewsDetail.vue`                   | `og`                                            | 遗留详情路由：`props` 取 `route.query.id`；别名 `/news-detail`、`/news-detail.html`、`/NewsDetail.html`；加载后 `replace()` 到 slug |
| `/notifications`         | Notifications    | `NotificationsView.vue`            | `requiresAuth`                                  | 收件箱式通知中心（列表 + 阅读面板）                                               |
| `/Archive`               | Archive          | `Archive.vue`                      | `og`                                            | 占位外壳（为监控预留）                                                            |
| `/login`                 | Login            | `Login.vue`                        | `hideChrome`, `guestOnly`                       | 邮箱 + GitHub 登录                                                                |
| `/register`              | Register         | `Register.vue`                     | `hideChrome`, `guestOnly`                       | 邮箱注册                                                                          |
| `/forgot-password`       | ForgotPassword   | `ForgotPassword.vue`               | `hideChrome`, `guestOnly`                       | 密码重置请求                                                                      |
| `/reset-password`        | ResetPassword    | `ResetPassword.vue`                | `hideChrome`, `guestOnly`                       | 密码重置落地                                                                      |
| `/verify-email`          | VerifyEmail      | `VerifyEmail.vue`                  | `hideChrome`                                    | 邮箱验证落地                                                                      |
| `/auth/link-error`       | AuthLinkError    | `auth/LinkAccountError.vue`        | `hideChrome`                                    | OAuth 关联失败落地（QQ/GitHub）                                                   |
| `/settings`              | —                | `settings/SettingsLayout.vue`      | `requiresAuth`                                  | 用户中心外壳；重定向到 `profile`                                                  |
| `/settings/profile`      | SettingsProfile  | `settings/ProfileView.vue`         | `requiresAuth`                                  | 资料编辑                                                                          |
| `/settings/minecraft`    | SettingsMinecraft| `settings/MinecraftView.vue`       | `requiresAuth`                                  | Minecraft 绑定                                                                    |
| `/settings/security`     | AccountSecurity  | `AccountSecurity.vue`              | `requiresAuth`                                  | 会话 / 账号关联 / 危险区                                                          |
| `/admin`                 | —                | `admin/AdminLayout.vue`            | `requiresAuth`, `requiresPermission('admin:access')`, `hideChrome` | 管理后台外壳；重定向到 `users`                                 |
| `/admin/users`           | AdminUsers       | `admin/UsersView.vue`              | 同父级                                          | 用户列表                                                                          |
| `/admin/users/:id`       | AdminUserDetail  | `admin/UserDetail.vue`             | 同父级                                          | 用户详情（含只读封禁列表）                                                       |
| `/admin/notifications`   | AdminNotifications | `admin/NotificationComposeView.vue` | 同父级                                        | 发布通知/警示（全员或指定用户）                                                   |
| `/admin/notifications/sent` | AdminSentNotifications | `admin/SentNotificationsView.vue` | 同父级                                        | 查看并删除已发布公告                                                              |
| `/admin/bans`            | AdminBans        | `admin/BansView.vue`               | 同父级                                          | 封禁管理（名称/UUID 搜索、抽屉式创建、证据重编码）                                |
| `/admin/audit`           | AdminAudit       | `admin/AuditView.vue`              | 同父级                                          | 审计日志                                                                          |
| `/admin/forbidden`       | AdminForbidden   | `admin/ForbiddenView.vue`          | `requiresAuth`, `hideChrome`                    | 403 视图——刻意**不加** `requiresPermission` 以避免守卫循环                        |
| `/lab/hero3d` · `/lab/hero` | HeroLab3D · HeroLab | `HeroLab3D.vue` · `HeroLab.vue` | `title`                                     | 临时头图对照页（不进导航）                                                        |
| `/:pathMatch(.*)*`       | NotFound         | `NotFound.vue`                     | `title`                                         | 404 兜底                                                                          |

除 `/` 外的所有页面均通过动态 `import()` 懒加载，以实现代码分割。

#### 7.5.2 守卫流程

登录状态的**唯一事实来源是服务器端 Better Auth 会话**（HttpOnly Cookie）；Pinia store 仅是 UI 缓存。

```mermaid
flowchart TD
    A["router.beforeEach"] --> B{"auth.initialized?"}
    B -->|"no + requiresAuth/guestOnly"| C["await auth.initialize()<br/>（阻塞——受保护页面与 guest 页面）"]
    B -->|"no + public route"| D["后台执行 auth.initialize()<br/>（永不阻塞导航）"]
    B -->|"yes"| E
    C --> E{"requiresAuth<br/>且未认证？"}
    D --> E
    E -->|"yes"| F["→ /login?redirect=fullPath"]
    E -->|"no"| G{"guestOnly<br/>且已认证？"}
    G -->|"yes"| H["→ /"]
    G -->|"no"| I{"requiresPermission?"}
    I -->|"yes"| J["确保权限数据已加载<br/>（网络失败时重试一次）"]
    J --> K{"hasPermission?"}
    K -->|"no"| L["→ /admin/forbidden?from=fullPath"]
    K -->|"yes"| M["放行导航"]
    I -->|"no"| M
```

- 公共路由永不等待认证初始化（慢网络不能导致页面白屏）；store 就绪后 Navbar 自动更新
- `guestOnly` 页面会等待初始化，因此已登录用户刷新 `/login` 时不会看到表单闪烁
- **开放重定向防护**：每个 `redirect` 查询参数都经 `resolveInternalPath()` 校验——仅允许单个前导 `/`、无协议、无 `//`、无反斜杠、无空白字符，长度 ≤ 256；其余一律回退为 `/`

#### 7.5.3 滚动行为

`scrollBehavior` 在存在 `savedPosition` 时恢复之，平滑滚动到 `to.hash` 锚点，否则以 `behavior: 'instant'` 跳回顶部（在 `setTimeout(0)` 内解析）。

#### 7.5.4 跨标签页同步

`App.vue` 监听 `nexus-auth-event` 键上的 `storage` 事件。当其他标签页登录/登出时，本标签页会重新校验服务器会话并纠正自身路由（guest 页 + 已认证 → `/`；受保护页 + 未认证 → `/login?redirect=…`）。

---

### 7.6 服务器状态监控

首页 Hero 下方的状态带（`StatusSection.vue`）通过 mcstatus.io 的 `/v2/status/java` API 为 `luminolcraft.com` 获取数据：

- **在线人数**：`online/max`，带 CountUp 动画（进入视口时播放）
- **服务器版本**：两个硬编码格（`"26.3"` 纯净生存、`"1.21.7/8"` 综合生存），写在 `StatusSection.vue`——版本变更时手动更新
- **运行状态**：绿色/红色状态点 + 标签（在线 / 服务器离线 / 检测中）

- 8 秒 `AbortSignal.timeout`；失败时显示离线/`N/A`
- 经 `setInterval` 每 **30 秒**轮询一次
- 首次请求**非阻塞**：Hero 渲染与动画初始化从不等待外部 API
- 无障碍：动态计数区**不带 `aria-live`**（CountUp 每帧改写 `textContent`，读屏会连播成噪音）；另设 `sr-only` 区域，仅在数值真正变化时播报一句完整的话

> `/Archive` 路由当前是**空占位外壳**（无图表）。Chart.js 仅被未挂载的遗留 `MarkdownRenderer.vue` 引用。

---

### 7.7 新闻系统

#### 7.7.1 新闻列表（`/news`）

- **URL 是唯一状态源**：分页、分类、标签、搜索与 `important` 全部写进 query——每个过滤视图都可分享，刷新/前进后退都能复现
- 服务端分页（6 条/页）、六个固定分类、标签过滤、全文搜索（`?q=`）；列表页「仅看重要」开关已移除（URL 中存在 `important` 参数时仍生效）
- **列表/网格布局切换**，持久化在 `localStorage`（`news_layout_mode`）；桌面端默认列表，移动端默认网格
- 排序（置顶 → 发布时间倒序）在 SQL 中完成，翻页永不重复/漏项
- 卡片展示分类胶囊、重要徽标、字数与阅读时长，有阅读数时一并展示
- 骨架屏、空态、错误态三者分明：空态提示清除筛选，错误态提供重试

#### 7.7.2 缓存策略（HTTP，无 IndexedDB）

原 IndexedDB 层（`news-manager.ts` / `news-cache.ts` / `news-sync.ts`）已移除。两个读接口都带 `ETag`，由浏览器完成再验证：

| 方面 | 行为 |
| --- | --- |
| 列表 | `public, max-age=0, must-revalidate` + 按 query 键控的 ETag——筛选未变时只花一次 304 |
| 详情 | `public, max-age=60, stale-while-revalidate=600` + 按 `id` / `updatedAt` 键控的 ETag |
| 阅读数 | `private, no-cache`；单独获取，读文章不会打掉文章缓存 |

#### 7.7.3 新闻详情（`/news/:slug`）

- 永久 slug URL；遗留 `/NewsDetail?id=N` 仍可用，加载后 `replace()` 到 slug
- 三种状态分明：加载中、**不存在**（`NEWS_NOT_FOUND`）、**加载失败**（可重试）
- Markdown 经 unified 管线渲染（§7.8）；`v-html` 目标**只接收净化后的输出**
- 侧边栏目录（最多 3 级）、阅读进度条、入场动画
- 展示字数/阅读时长，仅在文章确实修订过时显示「更新于」
- 标签 chip 链接到 `/news?tag=…`；最近浏览记录写入 `last_viewed_news` Cookie（30 天）

#### 7.7.4 归档（`/news/archive`）

按月分组的时间线，复用分类徽标与字数展示，数据来自 `GET /api/v1/news?limit=50`。

#### 7.7.5 数据源

- 全部内容来自 Nexus API：`GET /api/v1/news`（列表）、`/news/:slug`（详情）、`/news/tags`、`/news/categories`、`/news/archive`、`/news/read-counts`、`POST /news/:id/read`
- `src/utils/news/news-api.ts` 是唯一 HTTP 层（复用 `src/lib/api.ts`）；`news-query.ts` 负责 URL query ↔ 类型化 query 转换，可单测
- 草稿与定时发布（未来 `publishedAt`）在 SQL 中过滤——永远不会到达任何客户端
- RSS（`/api/v1/news/rss`）与新闻 sitemap（`/sitemap-news.xml`，由 Netlify 代理到 Worker）由同一查询生成

#### 7.7.6 通知铃铛中的公告

发布新闻即成为至多 **72 小时**的公告（重要新闻可配置更长的 `noticeExpiresAt`）。铃铛置顶至多 3 条重要公告（窄屏 2 条）；读过后移入普通列表直至过期。没有独立的 KV 列表或 webhook——铃铛直接读新闻表。

---

### 7.8 Markdown 渲染管线

新闻正文由 **unified + remark + rehype** 管线（`src/utils/markdown/renderer.ts`）渲染，取代了遗留的 `marked` + 正则方案：

```mermaid
flowchart LR
    A["Markdown 源文"] --> B["remark-parse"]
    B --> C["remark-gfm<br/>（表格 / 删除线 / 任务列表）"]
    C --> D["remark-math<br/>（公式节点）"]
    D --> E["remark-directive"]
    E --> F["remark-rehype<br/>allowDangerousHtml: false<br/>（原始 HTML 被丢弃）"]
    F --> G["rehype-slug<br/>（标题 id）"]
    G --> H["rehype-autolink-headings<br/>（# 锚点）"]
    H --> I["rehype-katex"]
    I --> J["rehype-highlight<br/>（lowlight）"]
    J --> K["rehype-external-links<br/>（自定义）"]
    K --> L["rehype-figure<br/>（自定义）"]
    L --> M["rehype-sanitize<br/>（Git schema + KaTeX MathML）"]
    M --> N["rehype-stringify"]
    N --> O["HTML 字符串"]
    M -.-> P["TOC 提取<br/>（h1–h6，管线末端）"]
```

关键行为：

- **`allowDangerousHtml: false`**——Markdown 中的原始 HTML 在 remark-rehype 边界被丢弃
- **净化**：`rehype-sanitize` 采用 GitHub schema，并为 KaTeX MathML 元素/属性、highlight.js 类名、标题锚点类名、外链 SVG 图标以及图片属性（`src`、`alt`、`title`、`loading`、`decoding`）做了扩展
- **外链**（仅限 `http(s)`、站外）会获得 `target="_blank"`、`rel="noopener noreferrer"`、`external-link` 类名以及注入的 SVG 图标
- **带有有效 alt 文本的图片**会被包裹为 `<figure>` + `<figcaption>`；形似 URL 的 alt 文本不生成标题
- **TOC 提取**在管线末端运行（slug/锚点已生成之后）；`toc.ts` 相对最浅标题将其压平为最多 **3 级**
- 详情页经 `v-html` 注入**净化后**的 HTML
- 处理器实例被缓存并在多次渲染间复用

---

### 7.9 SEO 优化

#### 7.9.1 Open Graph 标签

每个路由经 `meta.og` 配置独立的 Open Graph 标签，在 `bootstrap.ts` 的 `router.beforeEach` 中注入：

```typescript
router.beforeEach((to) => {
  const og = to.meta.og as any
  if (!og) return

  head.push({
    title: og.title,
    meta: [
      { name: 'description', content: og.description },
      { property: 'og:title', content: og.title },
      { property: 'og:description', content: og.description },
      { property: 'og:image', content: og.image.url },
      { property: 'og:image:width', content: og.image.width || 1200 },
      { property: 'og:image:height', content: og.image.height || 630 },
      { property: 'og:type', content: to.name === 'newsdetail' ? 'article' : 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
      // ... og:description、og:image:width/height、og:site_name、og:url、twitter:*
    ],
    link: [{ rel: 'canonical', href: currentUrl.split('?')[0] }],
  })
})
```

`App.vue` 还会经 `useHead` 推送兜底的 `title`/`description`（路由 `meta.title` 或 i18n hero 文案）。

#### 7.9.2 Sitemap 生成

构建后自动运行 `src/utils/generate-sitemap.ts`，为公开路由（`/`、`/Luminol`、`/Archive`、`/SimpleRules`、`/Support`、`/news`、`/news/archive`）生成 `dist/sitemap.xml`。随后 `src/utils/generate-meta-pages.ts` 为每个路由**以及每篇新闻**写入静态 `dist/<路径>/index.html`（真实标题/描述/OG，新闻数据拉自生产 API；API 失败时降级为仅生成静态路由页，构建绝不因此失败），爬虫与 IM 分享预览永远看不到 SPA 占位。

#### 7.9.3 Canonical URL

每个页面设置 Canonical URL（移除查询字符串）以避免重复内容。

---

## 8. API 约定（前端可见行为）

前端通过**两个独立的客户端层**与后端通信，二者都经 `src/lib/api-base.ts` 解析基础 URL。生产环境的基础地址是站点自身源——浏览器只与 `luminolcraft.com` 通信，`/api/*` 被反向代理到 API 服务（见 [§13](#13-构建与部署)）。已停用的域名 `craft.luminolsuki.moe` 只渲染静态换站通知（`src/legacy-notice.ts`），从不启动 SPA。本节有意不列出任何端点路径。

### 8.1 双客户端层

| 方面           | Better Auth 客户端（`src/lib/auth-client.ts`）             | Nexus axios 客户端（`src/lib/api.ts`）                          |
| -------------- | ----------------------------------------------------------- | --------------------------------------------------------------- |
| 范围           | 注册、登录/登出、邮箱验证、密码重置、OAuth、账号关联        | 业务数据：资料、Minecraft 账号、封禁、管理后台                  |
| 响应格式       | Better Auth 原生格式                                        | 统一信封 `{ success, data \| error, requestId }`                |
| 凭据           | `credentials: 'include'`                                    | `withCredentials: true`                                         |
| 超时           | —                                                           | 15 秒                                                           |
| 错误形态       | 经 `toAppError()` 归一化为 `AppError`                       | 拦截器解包统一信封 / 抛出结构化 `AppError`                      |

### 8.2 错误模型

两个层对外暴露相同的 `AppError` 形态，页面因此可在 `error.code` 上统一分支：

```typescript
interface AppError {
  code: string
  message?: string
  details?: unknown
  requestId?: string
}
```

- **Better Auth 错误归一化**（`toAppError`）：原生码映射为文档化的业务码——凭据无效 → `AUTH_INVALID_CREDENTIALS`；邮箱未验证 → `EMAIL_VERIFICATION_REQUIRED`；`USER_ALREADY_EXISTS` 原样透传（原生 422 "已存在" 响应体也映射到该码）
- **速率限制**：任一层返回 429 都会成为 `RATE_LIMITED`；Better Auth 原生 `resetAt`（epoch 毫秒）携带在 `details.resetAt` 中，可经 `errorToResetAt()` 读取，页面据此渲染重试时间
- **未认证检测**：401 族码（`AUTH_REQUIRED`、`UNAUTHORIZED`、`AUTH_SESSION_EXPIRED`、`AUTH_SESSION_REVOKED`）总是清除本地用户状态；其他错误（如网络错误）绝不抹除会话缓存
- 无 JSON 响应 / 网络失败回退为 `{ code: 'NETWORK_ERROR' }`

### 8.3 分页协议

- 请求：`page` + `limit` 查询参数（管理后台列表默认 `limit=20`）
- 响应：`{ items, total, page, limit }`；`normalizePaged()` 也容忍**裸数组**与常见别名（`list`、`rows`）
- `total` 缺失时，`hasMore` 回退为"满页即还有更多"

### 8.4 会话与权限边界

- 会话是 **HttpOnly Cookie**；前端从不读取、存储或传输 token
- auth store 的 `me`/权限**仅是内存缓存**——绝不持久化到 `localStorage`/`sessionStorage`
- `hasPermission()`（如 `admin:access`）只把关 UI 与路由；**后端对每个特权请求都会重新校验**

---

## 9. 本地存储与 Cookie

网站使用的全部客户端持久化：

| 键                               | 存储                                   | 生命周期             | 用途                                                                             |
| -------------------------------- | -------------------------------------- | -------------------- | -------------------------------------------------------------------------------- |
| `locale`                         | localStorage                           | 持久                 | UI 语言（`zh` 默认，`en` 回退）                                                  |
| `theme`                          | cookie                                 | 1 年                 | 浅色/深色主题（`light` / `dark`；**默认深色**——由 `index.html` 内联脚本在首绘前设置） |
| `cookie_consent`                 | localStorage（`accepted`）+ sessionStorage（`declined`） | 持久 / 会话 | Cookie 横幅决定；"拒绝"有意仅存活一个会话                                       |
| `nexus-auth-event`               | localStorage                           | 时间戳               | 跨标签页登录状态同步信号（登录/登出时写入；其他标签页重新校验）                  |
| `oauth-provider-label`           | sessionStorage                         | 会话                 | 最近一次 OAuth 提供方（QQ/GitHub）的标签，用于回调 UX                            |
| `qq-merge-hint-dismissed:<uid>`  | localStorage                           | 持久                 | QQ 合并指引横幅的关闭状态，按用户 id                                             |
| `mc-pending-bind`                | localStorage                           | 至到期/取消          | 待核验（pending）的 Minecraft 绑定指引（核验码 + 玩家名），跨标签页/刷新恢复      |
| `last_viewed_news`               | cookie                                 | 30 天                | 最近浏览新闻弹窗数据；仅在 Cookie 同意后写入                                     |
| `news_layout_mode`               | localStorage                           | 持久                 | 新闻列表/网格布局偏好                                                            |

> 认证会话、角色与权限**绝不**持久化——它们只存在于 Pinia 内存与 HttpOnly 会话 Cookie 中。

---

## 10. 配置参考

### 10.1 home-layout.ts（团队样式配置）

> **遗留 / 未挂载**：`CURRENT_TEAM_STYLE` 只喂给 `LayoutCSections.vue`，而首页已不再挂载它（见 [§7.1](#71-首页布局系统)）。作为未来可能重新启用的参考保留。

| 配置                 | 类型        | 可选值                                             | 默认        | 说明                                                     |
| -------------------- | ----------- | -------------------------------------------------- | ----------- | -------------------------------------------------------- |
| `CURRENT_TEAM_STYLE` | `TeamStyle` | `'artistic'` / `'cinema'` / `'bento'` / `'random'` | `'random'`  | team 区域样式；`random` 在每次整页刷新时重新随机         |

### 10.2 app-config.ts（应用配置）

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
  defaultMode: 'list',        // 桌面端默认
  mobileDefaultMode: 'grid',  // 移动端默认
  coverPosition: 'right',
  grid: { columnWidth: 320, coverFullWidth: false },
};
```

### 10.3 team-members.ts（团队成员数据）

```typescript
// src/config/team-members.ts
export interface Contributor {
  name: string
  avatar: string
  roleKey: string
  githubHref: string
  githubLabel: string
  isOwner: boolean
  extraLinks?: Array<{ type: 'qq' | 'email'; href: string }>
}
export const contributors: Contributor[] = [
  /* 6 名成员 */
]
```

### 10.4 vite.config.ts 关键配置

```typescript
// vite.config.ts（关键项）
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion), // Git 短哈希
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    minify: 'terser',
    rollupOptions: {
      output: {
        manualChunks: {
          'vue-vendor': ['vue', 'vue-router', 'vue-i18n', 'pinia'],
          'three': ['three'],
          'gsap': ['gsap'],
          'markdown': ['marked'],
          'highlight': ['highlight.js'],
        },
      },
    },
    cssCodeSplit: true,
    sourcemap: false,
  },
  server: {
    host: '127.0.0.1', // 显式 IPv4 回环
    port: 51640, // 开发服务器端口
    open: true, // 自动打开浏览器
  },
})
```

> `highlight` chunk 由 `rehype-highlight` 底层的 `lowlight` 依赖图填充（而非直接导入 `highlight.js`）。`markdown` chunk 打包 `marked`，现仅服务于遗留渲染路径。`three` / `gsap` 拆独立 chunk，与业务代码分离后发版不失效；构建期还会注入 bootstrap chunk 的 `modulepreload`（`preloadBootstrapChunk` 插件）。

### 10.5 环境变量

经 Vite `define` 注入的构建期全局量：

| 变量              | 来源                                                              | 说明                                                    |
| ----------------- | ----------------------------------------------------------------- | ------------------------------------------------------- |
| `__APP_VERSION__` | `COMMIT_REF` / `CF_PAGES_COMMIT_SHA` / `GIT_COMMIT` / git 命令    | Git 短哈希（由 `Footer.vue` 消费）                      |
| `__BUILD_TIME__`  | `new Date().toISOString()`                                        | 构建时间戳（**已定义但当前未被消费**）                  |

**`VITE_API_BASE_URL`**（可选，在从 `.env.example` 复制的 `.env.*` 或 Netlify 面板中配置）：未设置 → 开发环境回退到 `http://127.0.0.1:8787`（IPv4 回环而非 `localhost`，见 `src/lib/api-base.ts`）；生产构建使用**同源**（推荐，`netlify.toml` 即如此设置）。绝不将后端机密放入 env 文件。Netlify 还会设置 `NODE_VERSION=22` 与 `PNPM_VERSION=12.8.1`（见 `netlify.toml`）。

---

## 11. 开发规范

### 11.1 代码风格

项目使用 ESLint + Prettier 保持一致的代码风格：

```bash
# 检查并修复
pnpm lint

# 格式化
pnpm format
```

- **ESLint 配置**：`eslint.config.ts`，集成 `eslint-plugin-vue` 与 `@vue/eslint-config-typescript`
- **Prettier 配置**：`.prettierrc.json`
- **编辑器配置**：`.editorconfig`

### 11.2 命名规范

| 类型             | 规范                    | 示例                                   |
| ---------------- | ----------------------- | -------------------------------------- |
| 组件文件         | PascalCase.vue          | `Home.vue`、`Navbar.vue`               |
| 组合式函数       | camelCase，use 前缀     | `useGsap.ts`、`useNewsData.ts`         |
| 配置文件         | kebab-case.ts           | `home-layout.ts`、`app-config.ts`      |
| CSS 类名         | kebab-case              | `.hero-section`、`.status__cell`       |
| TypeScript 类型  | PascalCase              | `TeamStyle`、`Contributor`、`AppError` |
| 常量             | UPPER_SNAKE_CASE        | `CURRENT_TEAM_STYLE`、`ADMIN_ACCESS_PERMISSION` |
| 路由名称         | PascalCase 或 camelCase | `Home`、`newsdetail`                   |

### 11.3 提交规范

推荐 [Conventional Commits](https://www.conventionalcommits.org/) 格式：

```
<type>(<scope>): <subject>

<body>
```

| type       | 说明                                      |
| ---------- | ----------------------------------------- |
| `feat`     | 新功能                                    |
| `fix`      | Bug 修复                                  |
| `docs`     | 文档变更                                  |
| `style`    | 代码格式（无功能变化）                    |
| `refactor` | 重构（既非新功能也非修复）                |
| `perf`     | 性能优化                                  |
| `test`     | 测试相关                                  |
| `chore`    | 构建/工具变更                             |

**示例：**

```
feat(auth): add GitHub OAuth sign-in
fix(news): keep cached articles when manifest sync fails
docs(readme): rewrite README to match the auth-era architecture
```

### 11.4 GSAP 使用准则

1. **插件集中注册**：所有插件在 `plugin-setup.ts` 中注册；不要在组件内注册
2. **用 gsap.context() 隔离**：组件动画经 `useGsap` 包裹，在 `onUnmounted` 时调用 `revert()`
3. **matchMedia 降级**：滚动动画使用 `gsap.matchMedia()`；pin 类动画位于 `(min-width: 1024px) and (pointer: fine)`，交互/Lenis 位于 `(min-width: 769px) and (pointer: fine)`；务必添加 reduce-motion 分支
4. **Pin-Scrub 原则**：pin 期间保持持续的视觉变换；GSAP 旋转终值与 CSS 设计值一致；区域偏移使用 `margin`，卡片偏移/旋转使用 `transform`
5. **Lenis 配置固定**：`duration: 1.2` + 指数缓动 + `wheelMultiplier: 1.2`；每容器实例经 `v-lenis-scroll` 注册，由共享 ticker 统一驱动

### 11.5 微调点注释约定

可调数值以 `微调点：` 注释标注——示例见 [§7.2.5](#725-微调点注释约定)。搜索 `微调点：` 即可遍历所有可调参数。

### 11.6 目录组织原则

- **配置集中**在 `src/config/`；**客户端层分离**在 `src/lib/`（绝不混淆两种响应格式）；**可复用逻辑**在 `src/composables/`
- **样式分离**：桌面/移动样式在 `src/styles/desktop/` / `mobile/`；主题变量集中在 `theme-colors.css`；GSAP 配置/插件/默认值集中在 `src/gsap/`

---

## 12. 测试策略

> **现状**：仓库有 **22 个 `*.test.ts` 文件（约 215 个用例）**，与被测代码同置。`vitest.setup.ts` 为 jsdom 补 `window.matchMedia`（jsdom 没有，而 `src/gsap/match-media.ts` 在模块加载时就会建 `gsap.matchMedia()` 实例）。

### 12.1 单元测试

- **框架**：Vitest 4.0.14 + jsdom 27 环境
- **配置**：`vitest.config.ts`（合并 vite 配置，jsdom 环境，排除 `e2e/**`）
- **工具**：`@vue/test-utils`

```bash
# 运行测试
pnpm test:unit

# 监视模式
pnpm test:unit -- --watch
```

同置测试自动被识别：

```typescript
// src/utils/internalPath.test.ts
import { describe, expect, it } from 'vitest'
import { resolveInternalPath } from './internalPath'

describe('resolveInternalPath', () => {
  it('rejects open redirects', () => {
    expect(resolveInternalPath('//evil')).toBe('/')
  })
})
```

当前覆盖：纯工具函数（`internalPath`、`news-query`、`minecraft`、`username`、`audit`、`evidence-image`、`skin`、`ai-*`、`legacy-notice`）、store/组件（`UserAvatar`、`SegmentedControl`、`NewsPagination`、`PasswordField`、`ChangePassword`、`BirthdayGreeting`）与管理后台视图（`UsersView`、`UserDetail`、`BansView`、`NotificationComposeView`）。好的起步目标：`lib/auth-client.ts` 的错误归一化，以及使用 mock 客户端的 store 逻辑。

### 12.2 类型检查

使用 `vue-tsc` 进行 Vue + TypeScript 类型检查（`pnpm type-check`）。它是构建流程的一部分，目前充当主要的回归门禁。

### 12.3 构建验证

```bash
pnpm build   # 完整验证：类型检查 + 构建 + Sitemap + meta 页
```

构建失败时，依次检查：

1. TypeScript 类型错误 → 运行 `pnpm type-check` 查看详情
2. Vite 构建错误 → 检查导入路径与语法
3. Sitemap/meta 页生成失败 → 检查 `src/utils/generate-sitemap.ts` / `src/utils/generate-meta-pages.ts`

---

## 13. 构建与部署

### 13.1 构建流程

```bash
pnpm build
```

```mermaid
flowchart LR
    A["源码 src/"] --> P["prebuild<br/>拉取 ffmpeg 核心"]
    A --> B["type-check<br/>vue-tsc"]
    A --> C["build-only<br/>vite build + build:shell"]
    B --> D{并行完成？}
    C --> D
    D --> E["generate-sitemap<br/>+ generate-meta-pages (tsx)"]
    E --> F["dist/ 产物<br/>（已注入 SSR 壳）"]

    style B fill:#3178c6,color:#fff
    style C fill:#646cff,color:#fff
    style E fill:#f69220,color:#fff
    style F fill:#42b883,color:#fff
```

`build:shell` 执行 `vite build -c vite.shell.config.ts`（SSR → `.shell-ssr/shell.mjs`），再由 `scripts/inject-shell.mjs` 把预渲染的首屏 HTML/CSS 注入 `dist/index.html`——冷加载时 FCP 不再等 JS。`scripts/check-perf-budget.mjs`（`pnpm check:budget`）门禁首屏 JS 体积（entry + bootstrap + modulepreload 集合 + 英文语言包），防止回潮。

### 13.2 构建产物

```
dist/
├── index.html                 # HTML 入口（已注入 SSR 首屏壳）
├── sitemap.xml                # Sitemap
├── <route>/index.html         # 逐路由 meta 页（generate-meta-pages.ts）
├── assets/
│   ├── vue-vendor-[hash].js   # Vue 全家桶（vue/router/i18n/pinia）
│   ├── three-[hash].js · gsap-[hash].js   # 拆出的稳定大依赖
│   ├── markdown-[hash].js     # marked（遗留渲染路径）
│   ├── highlight-[hash].js    # highlight.js 全家桶（经 lowlight 依赖图）
│   ├── index-[hash].js        # 应用代码
│   └── *.css                  # 分包 CSS
├── images/ · favicon.ico      # 静态资源
```

**优化项：** `terser` 压缩 · `manualChunks` 分包（vue-vendor / three / gsap / markdown / highlight）· 构建期注入 bootstrap chunk `modulepreload` · 英文语言包按需加载 · `cssCodeSplit: true` · 生产环境 `sourcemap: false`。

### 13.3 部署平台

#### Netlify

配置文件：`netlify.toml`

```toml
[build]
  command = "pnpm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "22"
  # 空 API 基础地址 = 同源：浏览器只与本站点通信；
  # /api/* 由下方的反向代理转发到 API 服务（第一方 Cookie）
  VITE_API_BASE_URL = ""

# 缓存头：css/js → "public, max-age=0, must-revalidate"；
# index.html → "no-cache, no-store, must-revalidate"（+ Pragma/Expires）

# API 同源反向代理——必须声明在 SPA 回退之前
# （redirects 按顺序取首个匹配；force=true 优先于静态文件；
# status=200 代理请求/响应（含 Set-Cookie），因此所有 Cookie
# 在浏览器视角均保持第一方）
[[redirects]]
  from = "/api/*"
  to = "<同源 /api/* 代理到 API 服务>"
  status = 200
  force = true

# SPA 回退
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

要点：

- **Node 版本**：22；**API 基础地址** `VITE_API_BASE_URL=""` → 客户端使用站点自身源，`/api/*` 为指向 API 服务的同源代理（绝不是跨域 API 域名，从而保持会话 Cookie 为第一方）
- **重定向顺序很重要**：`/api/*` 必须先于 `/*` SPA 重写；**缓存**：带哈希的 `css`/`js` 每次请求重新验证，`index.html` 永不缓存

#### 其他平台

构建产物是标准静态文件，可部署到任何静态托管平台——**前提是存在等效的指向 API 服务的同源 `/api/*` 反向代理**（会话 Cookie 依赖它）：运行 `pnpm build`，上传 `dist/`，并在 SPA 回退之前配置 `/api/*` 代理。

### 13.4 本地预览构建

```bash
pnpm preview
```

---

## 14. 常见问题（FAQ）

### Q1: 开发服务器端口不是 3000？

开发服务器端口为 **51640**，绑定 **127.0.0.1**（在 `vite.config.ts` 的 `server.host` / `server.port` 中配置）。访问 `http://127.0.0.1:51640/`。

### Q2: `pnpm install` 因 Node 版本不兼容而失败？

项目要求 Node `^20.19.0` 或 `>=22.12.0`（见 `package.json` 的 `engines` 字段）。使用 `nvm` 或 `fnm` 切换 Node 版本：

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

- 导入路径错误（确认使用指向 `src/` 的 `@/` 别名）
- 缺少类型定义（检查 `tsconfig.app.json` 的 `include`）
- Vue SFC `<script setup lang="ts">` 语法错误

### Q4: GSAP 动画不生效？

检查清单：

1. 插件已注册（`src/gsap/plugin-setup.ts`），且 `bootstrap.ts` 中运行了 `setupGsap()`
2. `gsap.context()` 包裹了动画逻辑
3. **断点正确**：pin 类动画需要 `(min-width: 1024px) and (pointer: fine)`；交互/Lenis 需要 `(min-width: 769px) and (pointer: fine)`
4. 操作系统未开启"减少动态效果"
5. 元素选择器正确（检查 DOM 渲染）

### Q5: Lenis 惯性滚动不生效？

Lenis 仅在**桌面端**（`min-width: 769px` 且 `pointer: fine`）且**非 reduceMotion** 时激活。触屏设备与开启"减少动态效果"的系统会跳过 Lenis。内部可滚动容器经 `prevent` 回调有意保持原生滚动。

### Q6: 首页布局没有变化？

首页组合固定在 `Home.vue`：Hero + Status 为同步首帧，折叠线以下全部经 `AsyncSection` 挂载（见 [§7.1](#71-首页布局系统)）。旧的 `CURRENT_TEAM_STYLE` 开关只喂给未挂载的 `LayoutCSections`，已不影响页面。

### Q7: 折叠线以下区块出现晚或显示空壳？

这是 `AsyncSection` 的预期行为：壳首帧即渲染并预留高度，距视口 1600px 时预取，`window load` 后剩余区块按 DOM 顺序错峰补载。若壳上出现重试按钮，说明网络超过 10s——模块最终到达时仍会直接挂载。确认 `--lazy-min-h` 与区块终高一致以避免 CLS。

### Q8: 主题切换时元素闪烁？

已知问题：`will-change: transform` 与 `contain: layout style paint` 可能导致闪烁。解决方案：

- 移除 `will-change: transform`
- 使用 `contain: layout style`（不要用 `paint`，其效果类似 overflow:hidden 并会裁剪溢出内容）

### Q9: Pin-Scrub 滚动感觉"卡住"？

Pin-Scrub 要求 pin 期间存在**持续的视觉变换**。如果只 pin 而无变换，用户会感知"卡住"。确保时间线中包含元素的位移/旋转/淡入淡出。（Pin-Scrub 目前仅存在于遗留、未挂载的 `TeamArtistic` / `TeamCinema` / `ServersSection`。）

### Q10: 构建后未生成 Sitemap 或 meta 页？

两者都是构建后单独运行的 `tsx` 步骤。若未生成：

1. 确认 `pnpm build` 完整执行（包括最后几步）
2. 单独运行 `pnpm generate-sitemap` 检查错误
3. 检查 `dist/` 目录权限

### Q11: 移动端动画卡顿？

移动端已通过 `matchMedia` 降级，仅保留必要动画。若仍卡顿：

1. 检查是否加载了桌面样式（移动端 CSS 的媒体查询应为 `max-width: 768px`）
2. 减少同时进行动画的元素数量
3. 使用 `will-change` 提示浏览器（谨慎使用，可能引发闪烁）

### Q12: 公共路由页面短暂显示未登录 UI？

公共路由的认证初始化**有意非阻塞**（慢网络绝不能导致页面白屏）。会话检查完成后 Navbar 自动更新。受保护（`requiresAuth`）与 guest（`guestOnly`）路由**会**等待初始化。

### Q13: 请求失败返回 429 / RATE_LIMITED——UI 如何表现？

两个 API 层都将 429 响应归一化为 `RATE_LIMITED`，并在 `details` 中携带 `resetAt` 时间戳。受影响页面（登录重发、MC 绑定、管理后台操作）会显示由 `errorToResetAt()` 得出的重试时间，而非笼统错误。

### Q14: 有测试吗？

有——22 个与被测代码同置的 `*.test.ts`（约 215 个用例），用 `pnpm test:unit` 运行（Vitest + jsdom + `@vue/test-utils`）。`pnpm type-check` + `pnpm build` 仍是主要回归门禁；见 [§12](#12-测试策略)。

---

## 15. 维护注意事项

### 15.1 新增服务器

服务器相关内容分两处：

- **状态带版本格**：`src/components/home/sections/StatusSection.vue` 中的硬编码（服务器版本变更时手动更新）
- **服务器地址/文案**：`src/config/home-content.ts` 中的 `SERVER_ADDRESS` 与共享文案

旧的 `ServersSection.vue` CSS counter 网格（`server-panel` 节点）属于未挂载的 `LayoutCSections`，仅作参考保留。

### 15.2 新增团队成员

编辑 `src/config/team-members.ts`，向 `contributors` 数组添加新对象（字段：`name`、`avatar`、`roleKey` → `home.team.roles.<key>`、`githubHref`、`githubLabel`、`isOwner`，可选 `qq`/`email` 的 `extraLinks`）。若为新角色，还需在 `src/i18n/locales/zh.ts` 与 `en.ts` 中添加对应的 `roleKey` 翻译。

### 15.3 新增团队样式

> 该样式池当前**未挂载**（首页渲染单一的 `TeamSection.vue`）。若要重新启用：

1. 创建 `src/components/home/team/TeamX.vue`（参考 `TeamArtistic` / `TeamCinema` / `TeamBento`）
2. 在 `src/config/home-layout.ts` 的 `TeamStyle` 字面量与 `TEAM_STYLE_OPTIONS` 中加入新值：
   ```typescript
   export type TeamStyle = 'artistic' | 'cinema' | 'bento' | 'random' | 'newStyle'
   ```
3. 在 `LayoutCSections.vue` 的 `TEAM_STYLE_COMPONENT_MAP` 中加入组件映射——缺失键会导致 TypeScript 报错，直到补齐为止
4. 将 `CURRENT_TEAM_STYLE` 设为新值（或保持 `'random'`——新样式会自动进入随机池）
5. 从 `Home.vue` 重新挂载 `LayoutCSections`（或新样式）

### 15.4 新增 i18n 键

1. 在 `src/i18n/locales/zh.ts` 添加中文
2. 在 `src/i18n/locales/en.ts` 添加对应英文
3. 组件中经 `t('module.key')` 调用
4. **注意**：`SimpleRules.vue` 直接导入语言对象（不经 `t()`）；规则内容必须同步更新*两个*文件
5. 语言树当前有 22 个顶级模块（见 [§7.3.2](#732-语言文件结构)）——新增顶级模块需两文件同步

### 15.5 GSAP 微调点修改

可调数值以 `微调点：` 注释标注——见 [§7.2.5](#725-微调点注释约定)。在编辑器中全局搜索 `微调点：` 定位全部微调点；每处均注明用途。

### 15.6 依赖更新

```bash
pnpm outdated      # 检查过时依赖
pnpm update        # 更新（谨慎，注意破坏性变更）
pnpm update vue    # 更新单个包
```

**GSAP 升级注意**：查阅 [GSAP Changelog](https://gsap.com/docs/v3/AllPlugins/) 了解破坏性变更；确认插件注册（`plugin-setup.ts`）与 `matchMedia` API 兼容性；运行 `pnpm type-check` 与 `pnpm build` 验证。

**unified/remark/rehype 升级注意**：这些包联动发布（实装：unified 11 / remark-parse 11 / remark-rehype 11 / rehype-* 7–10）——应成组升级，并在升级后重新核验 sanitize schema（新的默认标签可能被丢弃或新增允许）。

### 15.7 Lenis 配置调整

Lenis 配置位于 `src/bootstrap.ts`；参数调整建议：

| 参数              | 当前值  | 调整建议                                                   |
| ----------------- | ------- | ---------------------------------------------------------- |
| `duration`        | `1.2`   | 增大更慢/更顺滑，减小更跟手                                |
| `wheelMultiplier` | `1.2`   | 增大滚动更快                                               |
| `touchMultiplier` | `1.5`   | 触摸滚动速度                                               |

---

## 16. 贡献指南

### 16.1 开发工作流

1. **Fork** 仓库到你的 GitHub 账号
2. **Clone** 到本地并 `cd craft.luminolsuki.moe`
3. **安装依赖**：`pnpm install`
4. **创建分支**：`git checkout -b feat/your-feature`
5. **开发**：启动开发服务器 `pnpm dev`
6. **测试**：`pnpm test:unit && pnpm type-check && pnpm build`
7. **提交**（遵循 Conventional Commits）：`git commit -m "feat(home): add new feature description"`
8. **推送**并发起 **Pull Request**

### 16.2 PR 指南

- PR 标题遵循 Conventional Commits
- 清晰描述变更与目的
- 确保 `pnpm type-check` 与 `pnpm build` 通过
- UI 变更附截图
- 绝不在前端代码或文档中引入后端机密、API 域名或端点路径

### 16.3 代码审查标准

- TypeScript 类型完整；遵循 ESLint + Prettier 规则
- 动画包含 matchMedia 降级（触屏/reduceMotion）
- 配置集中在 `src/config/`；可复用逻辑在 `src/composables/`
- 认证/会话状态只经 stores 管理；token 不落入 `localStorage`/`sessionStorage`
- 前端权限检查绝不替代后端强制鉴权

---

## 17. 许可证

本项目基于 [AGPL v3](https://www.gnu.org/licenses/agpl-3.0.html) 许可证开源。

```
LuminolCraft - Official website of the LuminolMC-affiliated Minecraft server
Copyright (C) LuminolCraft Team

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published
by the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
```

---

## 18. 致谢

- [Vue.js](https://vuejs.org/) · [Vite](https://vite.dev/) · [TypeScript](https://www.typescriptlang.org/) · [Vue Router](https://router.vuejs.org/) · [Pinia](https://pinia.vuejs.org/) · [vue-i18n](https://vue-i18n.intlify.dev/)
- [GSAP](https://gsap.com/) - 专业 Web 动画平台
- [Lenis](https://lenis.darkroom.engineering/) - 平滑滚动库
- [Better Auth](https://www.better-auth.com/) - 认证框架
- [unified / remark / rehype](https://unifiedjs.com/) - Markdown 渲染管线
- [KaTeX](https://katex.org/) · [highlight.js](https://highlightjs.org/) · [Umami](https://umami.is/) · [mc-heads.net](https://mc-heads.net/)
- [LuminolMC](https://github.com/LuminolMC) - 附属 Minecraft 服务器

---

## 19. 联系方式

- **仓库**：[craft.luminolsuki.moe](https://github.com/LuminolCraft/craft.luminolsuki.moe)
- **团队**：[LuminolCraft GitHub](https://github.com/LuminolCraft)
- **QQ 群**：[加入我们的冒险](https://qm.qq.com/q/M29Eyniu8S)
- **服主**：MrHua269 - [GitHub](https://github.com/MrHua269)

---

<div align="center">

**LuminolCraft** · 基于 Vue 3 + GSAP 构建 · AGPL v3

</div>

